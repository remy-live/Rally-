/* Vérifier, publier, partager : du brouillon au QR de départ. */
import { h, icone, bouton, message, dialogue, confirmer, copier, partagerLien, donnerFichiers, nomFichier, identifiant } from '../noyau/dom.js';
import { SECURITE, versionJoueurs, mediasUtiles } from '../noyau/format.js';
import { empaqueter, cleNouvelle, compacter } from '../noyau/paquet.js';
import { lienJouer, lienCopier, lienOrganisateur, lienPlein, adressesParcours } from '../noyau/liens.js';
import { qrSvg, qrPng, qrTropLong } from '../noyau/qr.js';
import { poidsTexte, quand } from '../noyau/texte.js';
import { dureePrevue } from '../noyau/trace.js';
import { recadrer } from '../noyau/images.js';
import { github } from '../services/github.js';
import { driveConfigure, driveOuvert, connecterDrive, publierSurDrive } from '../services/drive.js';
import { verifierParcours, mesures } from './verifier.js';
import { photographierPlan, planAJour } from './carte.js';
import { compteGithub, connecterGithub } from './comptes.js';
import { nettoyerMedias } from './projet.js';
import config from '../../config.js';

export const pubDe = (P) => (P.publication ? { ...P.publication, id: P.id, codeOrga: P.options.codeOrga } : null);
export const modifieDepuis = (P) => !!P.publication && P.modifie > P.publication.date + 5000;
export const empreinte = async (t) => { const h2 = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`copie/${t}`))); return [...h2.subarray(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(''); };

/* ---------- La relecture ---------- */
export async function relire(A, { titre = 'Relecture', suite = null } = {}) {
  const l = await verifierParcours(A.projet.P), M = mesures(A.projet.P), bloque = l.some((x) => x.niveau === 'bloque');
  const ICO = { bloque: ['circle-x', 'À corriger'], attention: ['triangle-alert', 'À vérifier'], conseil: ['lightbulb', 'Conseils'] };
  return dialogue({
    titre, large: true, boutons: suite ? [{ texte: 'Plus tard', valeur: null, classe: 'secondaire' }, ...(bloque ? [] : [{ texte: suite, valeur: 'suite' }])] : [{ texte: 'Fermer', valeur: null }],
    corps: (fermer) => [h('ul', { class: 'infos relecture-infos' }, h('li', icone('flag', 18), `${A.projet.P.etapes.length} étape${A.projet.P.etapes.length > 1 ? 's' : ''}`), M.distance > 50 && h('li', icone('footprints', 18), `${(M.distance / 1000).toFixed(1).replace('.', ',')} km à pied`), h('li', icone('clock', 18), `environ ${M.minutes < 60 ? `${M.minutes} min` : `${Math.floor(M.minutes / 60)} h ${String(M.minutes % 60).padStart(2, '0')}`}`), h('li', icone('download', 18), poidsTexte(M.poids))),
      l.length ? ['bloque', 'attention', 'conseil'].map((n) => { const s = l.filter((x) => x.niveau === n); return s.length > 0 && h('section', { class: `relecture ${n}` }, h('h3', icone(ICO[n][0], 20), `${ICO[n][1]} (${s.length})`), h('ul', s.map((x) => h('li', x.etape || x.quete || (x.section && x.section !== 'publier') ? h('button', { type: 'button', onclick: () => { fermer(null); A.allerAuProbleme(x); } }, x.texte, icone('chevron-right', 16)) : x.texte)))); }) : h('p', { class: 'note' }, icone('circle-check', 20), 'Rien à signaler. Beau travail !')],
  });
}
function securite(A) {
  const { projet } = A;
  if (!projet.P.etapes.some((e) => e.position)) return Promise.resolve(true);
  return dialogue({ titre: 'Avant de lâcher des joueurs dehors', boutons: [{ texte: 'Plus tard', valeur: null, classe: 'secondaire' }, { texte: 'Continuer', valeur: true }], corps: h('div', Object.entries(SECURITE).map(([k, x]) => h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: !!projet.P.securite[k], onchange: (e) => projet.changer((P) => { P.securite[k] = e.target.checked; }) }), h('span', x)))) });
}

/* ---------- Fabriquer le fichier des joueurs ---------- */
async function preparerPlan(A, dire) {
  const { projet } = A;
  if (!(projet.P.etapes.some((e) => e.position) || projet.P.trace?.montrer) || planAJour(projet.P)) return;
  dire('Photo du plan…');
  try {
    const p = await photographierPlan(projet);
    if (!p) return;
    const { octets, ...cadre } = p, id = await projet.ajouterMedia({ octets, type: 'image', mime: 'image/jpeg', nom: 'plan.jpg', l: p.l, h: p.h });
    projet.noter((P) => { P.plan = { media: id, ...cadre }; });
  } catch (e) { console.warn('Plan', e); message('Le fond du plan n’a pas pu être photographié : les joueurs auront un plan simplifié.', { duree: 5000 }); projet.noter((P) => { P.plan = null; }); }
}
async function rassembler(projet, V) {
  const l = [];
  for (const id of mediasUtiles(V)) { const m = await projet.lireMedia(id); if (m) l.push({ id, type: m.type, mime: m.mime, nom: '', donnees: m.donnees }); else console.warn('média manquant', id); }
  return l;
}
/* Le fichier .rallye complet et modifiable, à garder ou à envoyer */
export async function exporterFichier(A) {
  const { projet } = A, P = structuredClone(projet.P);
  P.publication = null;
  const medias = [];
  for (const id of Object.keys(P.medias)) { const m = await projet.lireMedia(id); if (m) medias.push({ id, type: m.type, mime: m.mime, nom: m.nom, donnees: m.donnees }); }
  const o = await empaqueter({ parcours: P, medias }, null);
  return donnerFichiers([new File([o], `${nomFichier(P.titre)}.rallye`, { type: 'application/octet-stream' })], P.titre);
}

/* ---------- Publier ---------- */
export async function publier(A) {
  const { projet } = A;
  await projet.sauver();
  if ((await relire(A, { titre: projet.P.publication ? 'Republier' : 'Publier', suite: 'Continuer' })) !== 'suite') return;
  if (!(await securite(A))) return;
  const P = projet.P;
  let ou = P.publication?.drive ? 'drive' : 'github';
  if (!P.publication && !compteGithub()) {
    const petit = !mediasUtiles(versionJoueurs(P)).length;
    ou = await dialogue({ titre: 'Où mettre ce rallye en ligne ?', corps: h('p', 'Les joueurs n’auront besoin que du lien ou du QR. C’est vous qui choisissez l’hébergement, une fois pour toutes.'), boutons: [petit && { texte: 'Tout dans le lien', valeur: 'lien', classe: 'secondaire' }, driveConfigure() && config.googleCleApi && { texte: 'Mon Google Drive', valeur: 'drive', classe: 'secondaire' }, { texte: 'GitHub', valeur: 'github', icone: 'link' }].filter(Boolean) });
    if (!ou) return;
    if (ou === 'lien') return void toutDansLeLien(A);
  }
  if (ou === 'github' && !compteGithub() && !(await connecterGithub())) return;
  if (ou === 'drive' && !driveOuvert()) try { await connecterDrive(); } catch (e) { return void message(e.message, { type: 'erreur' }); }

  const etat = h('p', { class: 'aide centre' }, 'Préparation…'), attente = h('dialog', { class: 'boite attente-pub', 'aria-label': 'Publication' }, h('div', { class: 'boite-corps' }, h('div', { class: 'chargement' }), h('h2', { class: 'centre' }, 'Publication'), etat));
  attente.addEventListener('cancel', (e) => e.preventDefault());
  document.body.append(attente);
  attente.showModal();
  const dire = (x) => { etat.textContent = x; };
  try {
    projet.noter((p) => nettoyerMedias(p));
    await preparerPlan(A, dire);
    dire('Chiffrement…');
    const avant = P.publication, cle = avant?.cle || cleNouvelle(), codeCopie = avant?.codeCopie || identifiant(10), version = (avant?.version || P.retire || 0) + 1, V = versionJoueurs(projet.P);
    if (V.fiche.public) Object.assign(V.options, { telephone: '', photos: 'telephone', direct: false });
    const medias = await rassembler(projet, V), octets = await empaqueter({ parcours: V, medias, extra: { version, date: Date.now(), copie: await empreinte(codeCopie) } }, cle);
    let pub;
    if (ou === 'drive') {
      dire(`Envoi vers Google Drive (${poidsTexte(octets.length)})…`);
      pub = { version, date: Date.now(), cle, codeCopie, drive: await publierSurDrive({ id: avant?.drive, nom: `${nomFichier(V.titre)}.rallye`, octets }) };
    } else {
      const c = compteGithub(), g = github({ jeton: c.jeton, depot: c.depot });
      dire(`Envoi vers GitHub (${poidsTexte(octets.length)})…`);
      const fichiers = [{ chemin: `parcours/${P.id}.rallye`, octets }, { chemin: `parcours/${P.id}.json`, octets: new TextEncoder().encode(JSON.stringify({ v: version })) }];
      const cat = await majCatalogue(A, g, { V, cle, version, depot: c.depot, fichiers });
      if (cat) fichiers.push(cat);
      await g.deposer(fichiers, { message: avant ? 'Rallye corrigé' : 'Nouveau rallye', surProgres: (i, n) => dire(i < n ? `Envoi ${i + 1} sur ${n}…` : 'Mise en ligne…') });
      pub = { version, date: Date.now(), cle, codeCopie, depot: c.depot, ...(V.fiche.public ? { catalogue: true } : {}) };
      dire('Vérification du lien…');
      await enLigne(P.id, c.depot, version);
    }
    projet.noter((p) => Object.assign(p, { publication: pub, retire: 0 }));
    await projet.sauver();
    attente.close();
    attente.remove();
    A.dessiner();
    await partager(A, { neuf: true });
  } catch (e) {
    console.error(e);
    attente.close();
    attente.remove();
    dialogue({ titre: 'La publication a échoué', corps: [h('p', e.message || 'Un problème est survenu.'), h('p', { class: 'aide' }, 'Rien n’est perdu : votre rallye est dans cet appareil. Vous pouvez aussi l’envoyer en fichier.')], boutons: [{ texte: 'Fermer', valeur: null }] });
  }
}
/* GitHub met parfois quelques secondes à servir un fichier neuf */
async function enLigne(id, depot, version) {
  for (let i = 0; i < 8; i++) {
    for (const u of adressesParcours({ p: id, d: depot })) {
      const j = await fetch(u.replace('.rallye?', '.json?'), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (+j?.v >= version) return true;
    }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  message('Le rallye est envoyé. GitHub peut mettre une minute à le rendre visible.', { duree: 6000 });
  return false;
}
/* Le catalogue public : ajouter, corriger ou retirer la fiche de ce rallye */
async function majCatalogue(A, g, { V, cle, version, depot, fichiers }) {
  const { projet } = A, P = projet.P, etait = P.publication?.catalogue, veut = V.fiche.public;
  if (!etait && !veut) return null;
  const brut = await g.lireFichier('parcours/catalogue.json').catch(() => null);
  let l = [];
  try { l = brut ? JSON.parse(new TextDecoder().decode(brut)).rallyes || [] : []; } catch { l = []; }
  l = l.filter((x) => x.id !== P.id);
  if (veut) {
    const im = P.image || P.etapes.find((e) => e.photo)?.photo, d = V.options.rendezVous?.position || V.etapes.find((e) => e.position)?.position, M = mesures(V);
    if (im) { try { const b = await recadrer(await projet.adresse(im), { x: 0, y: 0, l: 1, h: 1 }, 640, 0.75); fichiers.push({ chemin: `parcours/${P.id}.jpg`, octets: new Uint8Array(await b.arrayBuffer()) }); } catch { /* sans image */ } }
    l.unshift({ id: P.id, k: cle, ...(depot !== config.depotParcours ? { d: depot } : {}), titre: V.titre, resume: V.fiche.resume || V.sousTitre, lieu: V.fiche.lieu, ...(d ? { lat: +d.lat.toFixed(4), lon: +d.lon.toFixed(4) } : {}), etapes: V.etapes.length, duree: V.fiche.duree || dureePrevue(V), distance: V.fiche.distance || (M.distance > 100 ? `${(M.distance / 1000).toFixed(1).replace('.', ',')} km` : ''), difficulte: V.fiche.difficulte, age: V.fiche.age, poussette: !!V.fiche.poussette, controle: V.fiche.controle, langues: [V.langue || 'fr', ...Object.keys(V.traductions || {}).filter((k) => Object.values(V.traductions[k]).some(Boolean))], ...(V.traductions?.en ? { en: { titre: V.traductions.en.titre || V.titre, resume: V.traductions.en['fiche.resume'] || V.traductions.en.sousTitre || '', age: V.traductions.en['fiche.age'] || V.fiche.age } } : {}), auteur: V.auteur, image: !!im, v: version });
  }
  return { chemin: 'parcours/catalogue.json', octets: new TextEncoder().encode(JSON.stringify({ rallyes: l }, null, 1)) };
}

/* Un petit rallye sans image tient en entier dans son lien */
async function toutDansLeLien(A) {
  const lien = lienPlein(await compacter(versionJoueurs(A.projet.P)));
  if (lien.length > 14000) return message('Ce rallye est trop long pour tenir dans un lien. Publiez-le, ou envoyez le fichier.', { type: 'erreur', duree: 6000 });
  return dialogue({ titre: 'Le lien du rallye', corps: [h('p', 'Tout le rallye est dans ce lien, rien n’est mis en ligne. Une correction donnera un autre lien.'), qrTropLong(lien) ? h('p', { class: 'note' }, icone('info', 20), 'Il est trop long pour un QR : envoyez-le par message.') : h('div', { class: 'qr-cadre' }, await qrSvg(lien, { correction: 'L' }))], boutons: [{ texte: 'Partager', valeur: 'partager', classe: 'secondaire' }, { texte: 'Copier le lien', valeur: 'copier' }] }).then((v) => (v === 'copier' ? copier(lien) : v === 'partager' ? partagerLien(lien, { titre: A.projet.P.titre }) : null));
}

/* ---------- Partager ---------- */
export async function partager(A, { neuf = false } = {}) {
  const { projet } = A, P = projet.P, pub = pubDe(P);
  if (!pub) return publier(A);
  const jouer = lienJouer(pub), change = modifieDepuis(P);
  const ligne = (ico, titre, aide, lien) => h('div', { class: 'lien-partage' }, icone(ico, 22), h('div', h('b', titre), h('small', aide)), bouton('', { icone: 'qr-code', classe: 'rond petit secondaire', titre: `QR : ${titre}`, onclick: async () => dialogue({ titre, corps: h('div', { class: 'qr-cadre' }, await qrSvg(lien)), boutons: [{ texte: 'Fermer', valeur: null }] }) }), bouton('', { icone: 'copy', classe: 'rond petit secondaire', titre: `Copier : ${titre}`, onclick: () => copier(lien) }), bouton('', { icone: 'share-2', classe: 'rond petit secondaire', titre: `Partager : ${titre}`, onclick: () => partagerLien(lien, { titre: P.titre }) }));
  const v = await dialogue({
    titre: neuf ? 'C’est en ligne !' : 'Partager', large: true, boutons: [], classe: 'partage',
    corps: (fermer) => {
      const qr = h('div', { class: 'qr-cadre' });
      qrSvg(jouer).then((q) => qr.append(q));
      return [change && h('p', { class: 'note' }, icone('triangle-alert', 20), h('span', 'Vous avez modifié le rallye depuis la dernière publication. ', h('button', { type: 'button', class: 'lien', onclick: () => fermer('publier') }, 'Republier'))),
        h('div', { class: 'partage-haut' }, qr, h('div', { class: 'pile' }, h('h3', 'Le lien pour jouer'), h('p', { class: 'lien-texte' }, jouer), h('div', { class: 'rang' }, bouton('Partager', { icone: 'share-2', onclick: () => partagerLien(jouer, { titre: P.titre, texte: `Un rallye vous attend : ${P.titre}` }) }), bouton('Copier', { icone: 'copy', classe: 'secondaire', onclick: () => copier(jouer) }), bouton('Image du QR', { icone: 'download', classe: 'secondaire', onclick: async () => donnerFichiers([new File([await qrPng(jouer)], `qr-${nomFichier(P.titre)}.png`, { type: 'image/png' })], P.titre) })), h('p', { class: 'aide' }, `Version ${pub.version}, ${quand(pub.date)}. Corrigez et republiez quand vous voulez : le lien et les QR restent les mêmes, même en pleine partie.`))),
        h('a', { class: 'btn vif grand', href: `imprimer.html#id=${P.id}` }, icone('printer', 22), h('span', 'Imprimer les QR, l’affiche et la fiche organisateur')),
        !P.fiche.public && ligne('presentation', 'Tableau de bord', 'Pour vous : équipes, photos, commandes, podium', lienOrganisateur(pub)), ligne('footprints', 'Lien d’essai', 'Pour vérifier sur place : rien n’arrive au tableau de bord', lienJouer(pub, { v: 1 })), ligne('copy', 'Copie modifiable', 'Pour un collègue : tout y est, réponses comprises', lienCopier(pub)),
        P.fiche.public && h('a', { class: 'btn secondaire', href: 'catalogue.html', target: '_blank' }, icone('map', 20), h('span', 'Voir le catalogue')),
        h('div', { class: 'rang' }, bouton('Republier', { icone: 'upload', classe: change ? '' : 'secondaire', onclick: () => fermer('publier') }), bouton('Envoyer le fichier', { icone: 'file-down', classe: 'secondaire', onclick: () => exporterFichier(A) }), bouton('Retirer du site', { icone: 'eye-off', classe: 'discret', onclick: () => fermer('retirer') }))];
    },
  });
  if (v === 'publier') return publier(A);
  if (v === 'retirer') return depublier(A);
  return undefined;
}
async function depublier(A) {
  const { projet } = A, P = projet.P, pub = P.publication;
  if (!(await confirmer('Le lien et les QR ne marcheront plus. Les équipes qui ont déjà chargé le rallye pourront finir. Votre brouillon reste ici.', { titre: 'Retirer du site', ok: 'Retirer', danger: true }))) return;
  if (pub.drive) return void message('Supprimez le fichier dans votre Drive, dossier « Rallye / Parcours publiés ».', { duree: 7000 });
  try {
    const c = compteGithub() || (await connecterGithub(), compteGithub());
    if (!c) return;
    const g = github({ jeton: c.jeton, depot: pub.depot }), f = [{ chemin: `parcours/${P.id}.rallye`, octets: null }, { chemin: `parcours/${P.id}.json`, octets: null }];
    if (pub.catalogue || P.fiche.public) { f.push({ chemin: `parcours/${P.id}.jpg`, octets: null }); const brut = await g.lireFichier('parcours/catalogue.json').catch(() => null); if (brut) { const j = JSON.parse(new TextDecoder().decode(brut)); f.push({ chemin: 'parcours/catalogue.json', octets: new TextEncoder().encode(JSON.stringify({ rallyes: (j.rallyes || []).filter((x) => x.id !== P.id) }, null, 1)) }); } }
    await g.deposer(f, { message: 'Rallye retiré' });
    projet.noter((p) => Object.assign(p, { publication: null, retire: pub.version }));
    A.dessiner();
    message('Le rallye n’est plus en ligne.', { type: 'succes' });
  } catch (e) { message(e.message, { type: 'erreur', duree: 6000 }); }
}
