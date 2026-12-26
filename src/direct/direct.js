/* Le tableau de bord de l'organisateur : équipes, commandes, photos, vote, podium. */
import { h, $, icone, bouton, message, menu, dialogue, confirmer, demander, surveillerErreurs, differer, donnerFichiers, nomFichier, identifiant } from '../noyau/dom.js';
import { lire, ecrire, effacer, photosDe, adresseDe } from '../noyau/stockage.js';
import { lireFragment, lienJouer, racine } from '../noyau/liens.js';
import { logo, pince } from '../noyau/dessins.js';
import { quand, dureeTexte } from '../noyau/texte.js';
import { decompacter } from '../noyau/paquet.js';
import { scanner, qrSvg } from '../noyau/qr.js';
import { creerZip } from '../noyau/zip.js';
import { agrandir } from '../noyau/zoom.js';
import { garderAllume } from '../noyau/ecran.js';
import { tn } from '../noyau/langue.js';
import { garderHorsLigne } from '../noyau/version.js';
import { charger, chercherMiseAJour } from '../jeu/chargement.js';
import { COULEURS_EQUIPE, moitie } from '../jeu/partie.js';
import { nomDe } from '../jeu/photos.js';
import { ouvrirDirect } from '../services/direct.js';
import { listerDuScript, lireDuScript, adresseScriptOk, motLecture, retenirLecture } from '../services/reception.js';
import { QUETES } from '../quetes/catalogue.js';
import { ecranBilan } from './bilan.js';
import { carteEquipes } from './carte.js';
import { spectaclePodium, spectacleDiaporama, spectacleVote } from './spectacle.js';

const page = $('#app');
let T = null;
surveillerErreurs();
garderHorsLigne({ occupe: () => !!T, liste: 'atelier' });
addEventListener('hashchange', () => demarrer());

async function demarrer() {
  const f = lireFragment();
  if (T && f.r && f.p === T.f.p) { recevoirResultat(f.r); return; }
  T?.fermer();
  T = null;
  if (!f.p && !f.g) return accueil();
  page.replaceChildren(h('div', { class: 'attente' }, logo(70), h('div', { class: 'chargement' }), h('p', 'Ouverture du tableau de bord…')));
  let r;
  try {
    r = await charger(f);
    const neuf = await chercherMiseAJour(f, r.P.version_publiee || 0).catch(() => null);
    if (neuf) r = neuf;
  } catch (e) { return void page.replaceChildren(h('div', { class: 'attente' }, logo(70), h('h1', 'Ça ne s’ouvre pas'), h('p', e.message), bouton('Réessayer', { icone: 'refresh-cw', onclick: demarrer }))); }
  const cleCode = `orga.${r.P.id}`, garde = (await lire('reglages', cleCode))?.valeur;
  if ((f.o || garde) !== r.P.options.codeOrga) {
    const c = await demander('Code organisateur (4 chiffres)', { titre: r.P.titre || 'Tableau de bord', mode: 'numeric', max: 4, ok: 'Entrer' });
    if (c !== r.P.options.codeOrga) { message('Ce n’est pas le bon code.', { type: 'erreur' }); return accueil(); }
  }
  await ecrire('reglages', { cle: cleCode, valeur: r.P.options.codeOrga });
  await ouvrir(f, r);
  if (f.r) recevoirResultat(f.r);
}
function accueil() {
  page.replaceChildren(h('div', { class: 'attente' }, logo(80), h('h1', 'Tableau de bord'), h('p', 'Ouvrez-le avec le lien « Tableau de bord » de votre rallye, depuis l’Atelier : Partager.'), h('a', { class: 'btn', href: 'atelier.html' }, icone('pencil', 20), h('span', 'Aller à l’Atelier'))));
}

async function ouvrir(f, { P, medias }) {
  const garde = (await lire('tableaux', P.id)) || {}, moi = { lampe: garderAllume() };
  T = Object.assign(moi, {
    f, P, medias, pub: { id: f.p, cle: f.k, depot: f.d, drive: f.g }, onglet: 'equipes', direct: null, etat: 'attente',
    D: { id: P.id, equipes: {}, preuves: {}, photos: {}, envoyes: {}, votes: {}, ...garde },
    media: (id) => medias[id] || null, adresse, tri, total, equipe: (i) => T.D.equipes[i], commander, preuvesDe, dessiner, garder: null, donnerPoints,
    fermer() { T.carte?.fermer(); T.garder.vite(); T.direct?.fermer(); clearInterval(T.horloge); T.lampe(); },
  });
  if (P.options.suivi) T.carte = carteEquipes(T, { toucher: (i) => (T.D.equipes[i] ? actionsEquipe(i) : null) });
  T.garder = differer(() => ecrire('tableaux', { ...T.D, date: Date.now() }).catch(() => {}), 400);
  document.title = `Tableau de bord · ${P.titre}`;
  for (const x of (await photosDe(`orga.${P.id}`).catch(() => [])) || []) T.D.photos[x.id] && adresseDe(x.id, x.mime, x.donnees);
  cadre();
  T.direct = await ouvrirDirect({ id: P.id, cle: f.k, surMessage: recevoir, surEtat: (e) => { T.etat = e; entete(); } }).catch(() => null);
  if (P.options.envoi === 'drive' && adresseScriptOk(P.options.urlEnvoi)) relever();
  T.horloge = setInterval(() => { if (T?.onglet === 'equipes') dessinerEquipes(); else if (T?.onglet === 'carte') dessinerCarte(); if (P.options.envoi === 'drive') relever(); rattraper(); }, 30000);
  rattraper();
}

/* ---------- Ce que disent les téléphones ---------- */
async function recevoir(m, { t, fichier }) {
  const D = T.D;
  if (m.t === 'e' && m.r?.i) {
    const e = D.equipes[m.r.i] || {};
    if ((e.t || 0) > t) return;
    if (e.retiree && m.a !== 'depart') return;
    const neuve = !D.equipes[m.r.i], fini = m.r.z && !e.r?.z;
    D.equipes[m.r.i] = { ...e, retiree: false, r: m.r, x: m.x, a: m.a, t, vue: t };
    if (neuve && Date.now() - t < 60000) message(m.r.n ? `C’est parti pour « ${m.r.n} ».` : 'Une équipe est partie.');
    if (fini && Date.now() - t < 60000) message(`${m.r.n || 'Une équipe'} a terminé !`, { type: 'succes' });
    if (m.a === 'impossible' && Date.now() - t < 600000) { const x = aRendre(m.r.i)[0]; message(`${m.r.n || 'Une équipe'} signale une étape impossible${x ? ` : ${x.nom}` : ''}.`, { type: 'erreur', duree: 15000, ...(x ? { action: `Rendre ${moitie(x)} points`, surAction: () => rendre(m.r.i, x) } : {}) }); }
  } else if (m.t === 'x') D.preuves[`${m.i}.${m.o}.${m.ref}`] = { ...m, t };
  else if (m.t === 'p' && m.id) { if (!D.photos[m.id]) { D.photos[m.id] = { ...m, t, url: fichier, etat: 'attente' }; telecharger(m.id); } }
  else if (m.t === 'g') { if (!T.carte || !m.i) return; T.carte.recevoir(m, t); if (T.onglet === 'carte') rafraichir(); return; } // jamais enregistré
  else if (m.t === 'v') { const v = D.votes[m.v]; if (v?.ouvert) { v.voix[m.i] = m.c; T.surVoix?.(v); } }
  else return;
  T.garder();
  rafraichir();
}
const rafraichir = differer(() => T && dessiner(), 250);
function recevoirResultat(texte) {
  decompacter(texte).then((r) => {
    if (!r?.i || !Array.isArray(r.r)) throw new Error('resultat');
    const e = T.D.equipes[r.i];
    T.D.equipes[r.i] = { ...e, retiree: false, r, x: -1, a: 'fin', t: Date.now(), vue: Date.now(), qr: true };
    T.garder();
    T.onglet = 'equipes';
    dessiner();
    message(`${r.n || 'Équipe'} : ${r.p} points enregistrés.`, { type: 'succes' });
  }).catch(() => message('Ce QR de résultat est illisible.', { type: 'erreur' }));
}

/* ---------- Photos ---------- */
let file = Promise.resolve();
function telecharger(id) {
  file = file.then(async () => {
    const p = T?.D.photos[id];
    if (!p || p.etat === 'ici' || !p.url) return;
    try {
      const o = await T.direct.lireFichier(p.url);
      await rangerPhoto(id, o, 'image/jpeg');
    } catch (e) { p.etat = Date.now() - p.t > 3 * 3600000 ? 'perdue' : 'attente'; console.warn('Photo', e); }
    T.garder();
    rafraichir();
  });
}
async function rangerPhoto(id, o, mime) {
  await ecrire('photos', { id, partie: `orga.${T.P.id}`, mime, donnees: o, date: T.D.photos[id].t }).catch(() => {});
  adresseDe(id, mime, o);
  T.D.photos[id].etat = 'ici';
}
const rattraper = () => Object.entries(T?.D.photos || {}).forEach(([id, p]) => { if (p.etat === 'attente' && p.url) telecharger(id); });
/* Photos rangées dans le Drive par le script : on relève celles qu'on n'a pas */
async function relever() {
  if (T.releve) return;
  T.releve = true;
  try {
    const mot = await motLecture(T.P.options.urlEnvoi);
    if (!mot) { T.sansMot = 'vide'; return; }
    const l = await listerDuScript(T.P, mot);
    T.sansMot = null;
    for (const x of l) {
      if (!x.id || T.D.photos[x.id]?.etat === 'ici') continue;
      T.D.photos[x.id] = { t: x.date || Date.now(), id: x.id, i: x.partie, n: x.equipe, c: T.D.equipes[x.partie]?.r.c ?? 0, o: x.o, ref: x.ref, ty: x.type, g: x.legende, etat: 'attente' };
      const r = await lireDuScript(T.P, mot, x.id);
      await rangerPhoto(x.id, r.octets, r.mime || 'image/jpeg');
      rafraichir();
    }
    T.garder();
  } catch (e) { console.warn('Script', e); if (e.code === 'lecture' && T) T.sansMot = 'faux'; } finally { if (T) T.releve = false; }
}
async function adresse(id) { const x = await lire('photos', id); return x ? adresseDe(id, x.mime, x.donnees) : null; }

/* ---------- Classement et commandes ---------- */
/* Les points envoyés que le téléphone n'a pas encore comptés s'ajoutent ici */
function total(i) { const e = T.D.equipes[i], env = (T.D.envoyes[i] || []).reduce((s, x) => s + x.p, 0); return Math.max(0, e.r.p + env - (e.r.a || 0)); }
function tri() { return Object.keys(T.D.equipes).filter((i) => !T.D.equipes[i].retiree).sort((a, b) => total(b) - total(a) || (T.D.equipes[a].r.e - T.D.equipes[b].r.e) || T.D.equipes[a].r.d - T.D.equipes[b].r.d); }
async function commander(i, a, plus = {}) {
  const m = { t: 'c', id: identifiant(8), o: T.P.options.codeOrga, i, a, ...plus };
  try { await T.direct.publier(m); return true; } catch { message('L’ordre n’est pas parti. Vérifiez la connexion.', { type: 'erreur' }); return false; }
}
function donnerPoints(i, p, motif, e) { (T.D.envoyes[i] ||= []).push({ p, motif, t: Date.now(), ...(e ? { e } : {}) }); T.garder(); if (!T.D.equipes[i]?.qr) commander(i, 'points', { p, m: motif }); rafraichir(); }

/* Les étapes qu'une équipe a dites impossibles, et pour lesquelles on ne lui a encore rien rendu */
const aRendre = (i) => (T.P.options.points && T.P.options.equipes !== 'aucune' ? T.P.etapes.filter((e, k) => T.D.equipes[i]?.r.r[k]?.[0] === 'i' && !(T.D.envoyes[i] || []).some((x) => x.e === e.id)) : []);
const rendre = (i, e) => { donnerPoints(i, moitie(e), 'étape impossible', e.id); message(`${moitie(e)} points rendus à ${T.D.equipes[i].r.n || 'l’équipe'}.`, { type: 'succes' }); };

function actionsEquipe(i) {
  const e = T.D.equipes[i], P = T.P, enJeu = !e.qr && !e.r.z, etape = P.etapes[e.x], direct = !e.qr;
  menu(e.r.n || 'Équipe', [
    ...aRendre(i).map((x) => ({ icone: 'map-pin-off', texte: `Rendre ${moitie(x)} points`, aide: `« ${x.nom || 'Sans nom'} » était impossible`, faire: () => rendre(i, x) })),
    enJeu && etape && { icone: 'lock-open', texte: 'Débloquer son étape', aide: etape.nom, faire: () => commander(i, 'debloquer').then((ok) => ok && message('Étape débloquée.', { type: 'succes' })) },
    enJeu && etape && { icone: 'skip-forward', texte: 'Lui faire passer l’étape', aide: 'Sans point', faire: () => commander(i, 'passer') },
    enJeu && { icone: 'route', texte: 'L’envoyer à une étape…', faire: () => menu('Quelle étape ?', P.etapes.map((x, k) => ({ texte: `${k + 1}. ${x.nom || 'Sans nom'}`, faire: () => commander(i, 'aller', { e: x.id }) }))) },
    { icone: 'star', texte: 'Donner ou retirer des points', aide: `Total : ${total(i)}`, faire: async () => { const v = parseInt(await demander('Nombre de points (−5 pour en retirer)', { titre: e.r.n, max: 5 }), 10); if (v) donnerPoints(i, v, 'organisateur'); } },
    direct && { icone: 'message-circle', texte: 'Lui envoyer un message', faire: () => ecrireMessage(i) },
    { icone: 'info', texte: 'Voir le détail', faire: () => detail(i) },
    enJeu && { icone: 'flag', texte: 'Terminer sa partie', faire: async () => { if (await confirmer(`La partie de ${e.r.n} s’arrête maintenant.`, { ok: 'Terminer' })) commander(i, 'terminer'); } },
    { icone: 'trash-2', texte: 'Retirer du classement', danger: true, faire: () => { e.retiree = true; T.garder(); dessiner(); } },
  ].filter(Boolean));
}
async function ecrireMessage(i) {
  const x = await demander('Le message s’affiche en grand sur le téléphone', { titre: i === '*' ? 'Message à toutes les équipes' : `Message à ${T.D.equipes[i].r.n}`, max: 300, ok: 'Envoyer', placeholder: 'Rendez-vous à la mairie dans dix minutes' });
  if (x && (await commander(i, 'message', { x }))) message('Message envoyé.', { type: 'succes' });
}
function detail(i) {
  const r = T.D.equipes[i].r, M = { n: 'pas vue', a: 'en route', e: 'en cours', f: 'réussie', p: 'passée', i: 'impossible' };
  dialogue({ titre: r.n || 'Équipe', corps: [h('ul', { class: 'detail-equipe' }, T.P.etapes.map((e, k) => { const s = r.r[k]; return h('li', { class: s ? s[0] : 'n' }, h('b', k + 1), h('span', e.nom || 'Sans nom'), h('small', s ? `${M[s[0]]}${s[2] ? `, ${s[2]} erreur${s[2] > 1 ? 's' : ''}` : ''}` : ''), h('i', s ? `+${s[1]}` : '')); })), h('p', { class: 'aide' }, `${r.q} quête${r.q > 1 ? 's' : ''} · ${r.h} indice${r.h > 1 ? 's' : ''} · ${dureeTexte(r.d * 1000)}${(T.D.envoyes[i] || []).length ? ` · bonus ${T.D.envoyes[i].map((x) => `${x.p > 0 ? '+' : ''}${x.p}`).join(', ')}` : ''}`)] });
}

/* ---------- Écrans ---------- */
const ONGLETS = [['equipes', 'users', 'Équipes'], ['carte', 'map', 'Carte'], ['photos', 'images', 'Photos'], ['spectacle', 'presentation', 'Spectacle'], ['bilan', 'chart-column', 'Bilan']];
function cadre() { page.replaceChildren(h('header', { class: 'barre' }), h('main', { class: 'tableau' }), h('nav', { class: 'rubriques' })); dessiner(); }
function entete() {
  const s = { ouvert: ['radio', 'En direct', 'ok'], attente: ['radio', 'Connexion…', ''], coupe: ['wifi-off', 'Reconnexion…', 'ko'] }[T.etat] || ['radio', '', ''];
  $('.barre', page)?.replaceChildren(h('a', { class: 'marque', href: racine() }, logo(32)), h('h1', T.P.titre || 'Rallye'), h('span', { class: `pastille ${s[2]}` }, icone(s[0], 15), s[1]), bouton('', { icone: 'ellipsis-vertical', classe: 'rond discret', titre: 'Plus', onclick: plus }));
}
function plus() {
  menu('Tableau de bord', [
    { icone: 'qr-code', texte: 'Montrer le QR de départ', faire: async () => dialogue({ titre: 'Pour jouer', corps: h('div', { class: 'qr-cadre' }, await qrSvg(lienJouer(T.pub))) }) },
    { icone: 'message-circle', texte: 'Message à toutes les équipes', faire: () => ecrireMessage('*') },
    { icone: 'flag', texte: 'Terminer toutes les parties', faire: async () => { if (await confirmer('Toutes les équipes verront leur écran de fin.', { titre: 'Fin du rallye', ok: 'Terminer' })) commander('*', 'terminer'); } },
    { icone: 'table', texte: 'Exporter le classement', aide: 'Un fichier .csv pour Excel', faire: exporter },
    { icone: 'rotate-ccw', texte: 'Vider le tableau', aide: 'Avant une nouvelle partie', danger: true, faire: async () => { if (!(await confirmer('Les scores et les photos reçus seront effacés de cet appareil.', { titre: 'Vider le tableau', ok: 'Vider', danger: true }))) return; for (const x of (await photosDe(`orga.${T.P.id}`)) || []) await effacer('photos', x.id); Object.assign(T.D, { equipes: Object.fromEntries(Object.entries(T.D.equipes).map(([k, e]) => [k, { ...e, retiree: true }])), preuves: {}, photos: Object.fromEntries(Object.keys(T.D.photos).map((k) => [k, { etat: 'effacee' }])), envoyes: {}, votes: {} }); T.carte?.oublier(); T.garder(); dessiner(); } },
  ]);
}
function exporter() {
  const l = [['Rang', 'Équipe', 'Points', 'Étapes', 'Erreurs', 'Indices', 'Quêtes', 'Durée (min)', ...T.P.etapes.map((e, i) => `${i + 1}. ${e.nom}`), ...T.P.etapes.map((e, i) => `${i + 1}. minutes`)], ...tri().map((i, k) => { const r = T.D.equipes[i].r; return [k + 1, r.n, total(i), r.f, r.e, r.h, r.q, Math.round(r.d / 60), ...T.P.etapes.map((_, j) => r.r[j]?.[1] ?? ''), ...T.P.etapes.map((_, j) => { const s = r.r[j]; return s && (s[4] || s[5]) ? String(Math.round(((s[4] || 0) + (s[5] || 0)) / 6) / 10).replace('.', ',') : ''; })]; })];
  const csv = '\ufeff' + l.map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  donnerFichiers([new File([csv], `classement-${nomFichier(T.P.titre)}.csv`, { type: 'text/csv' })], T.P.titre);
}
function dessiner() {
  if (!T || $('dialog.spectacle')) return;
  entete();
  $('.rubriques', page).replaceChildren(...ONGLETS.filter(([k]) => k !== 'carte' || T.carte).map(([k, i, t]) => h('button', { type: 'button', class: T.onglet === k ? 'on' : '', onclick: () => { T.onglet = k; dessiner(); scrollTo(0, 0); } }, icone(i, 23), h('span', t), k === 'photos' && Object.values(T.D.photos).some((p) => p.etat === 'ici' && !p.vue) && h('i', { class: 'puce' }))));
  $('.tableau', page).classList.toggle('large', T.onglet === 'carte');
  ({ equipes: dessinerEquipes, carte: dessinerCarte, photos: dessinerPhotos, spectacle: dessinerSpectacle, bilan: dessinerBilan })[T.onglet]();
}
const dessinerCarte = () => T.carte.dessiner($('.tableau', page));
/* Pour la prochaine fois : ce qui a bloqué, étape par étape */
function dessinerBilan() { $('.tableau', page).replaceChildren(ecranBilan(T.P, tri().map((i) => T.D.equipes[i].r))); }
function dessinerEquipes() {
  const z = $('.tableau', page), l = tri(), P = T.P, max = Math.max(1, ...l.map(total));
  if (!z) return;
  if (!l.length) {
    const q = h('div', { class: 'qr-cadre' });
    qrSvg(lienJouer(T.pub)).then((x) => q.append(x));
    z.replaceChildren(h('div', { class: 'attente-equipes' }, q, h('div', h('h2', 'En attente des équipes'), h('p', P.options.direct ? 'Dès qu’une équipe lance le rallye, elle apparaît ici.' : 'Le direct est coupé dans ce rallye : à la fin, scannez le QR affiché par chaque équipe.'), bouton('Scanner un résultat', { icone: 'scan-qr-code', classe: 'secondaire', onclick: scannerResultat }))));
    return;
  }
  z.replaceChildren(h('ol', { class: 'classement' }, l.map((i, k) => {
    const e = T.D.equipes[i], r = e.r, muet = !r.z && !e.qr && Date.now() - e.vue > 15 * 60000;
    return h('li', { style: { '--equipe': COULEURS_EQUIPE[r.c]?.[0] || '#526268', '--part': `${(total(i) / max) * 100}%` } }, h('button', { type: 'button', onclick: () => actionsEquipe(i) }, h('b', { class: 'rang-n' }, k + 1), h('span', { class: 'equipe-nom' }, h('b', r.n || `Équipe ${r.k}`), h('small', r.z ? `Terminé en ${dureeTexte(r.d * 1000)}` : e.x >= 0 ? `Étape ${e.x + 1}${P.etapes[e.x]?.nom ? ` · ${P.etapes[e.x].nom}` : ''}` : 'Entre deux étapes', muet && ` · silence depuis ${quand(e.vue).replace('il y a ', '')}`)),
      h('span', { class: 'mini-carton', 'aria-label': `${r.f} étapes réussies` }, r.r.map((s, j) => h('i', { class: s ? s[0] : '' }, s && s[0] === 'f' ? pince(j, 14) : ''))), h('b', { class: 'points' }, total(i))));
  })), h('div', { class: 'rang centre' }, bouton('Scanner un résultat', { icone: 'scan-qr-code', classe: 'secondaire', onclick: scannerResultat }), P.options.direct && bouton('Message à tous', { icone: 'message-circle', classe: 'secondaire', onclick: () => ecrireMessage('*') }) || ''));
}
async function scannerResultat() {
  const lireR = (x) => (x.startsWith('RALLYE-R:') ? x.slice(9) : lireFragment(x).r), r = await scanner({ titre: 'Le résultat d’une équipe', accepter: (x) => { const f = lireFragment(x); return lireR(x) ? !f.p || f.p === T.f.p || 'Ce résultat vient d’un autre rallye.' : 'Ce QR n’est pas un résultat.'; } });
  if (r) recevoirResultat(lireR(r));
}

/* Les preuves groupées par épreuve : { o, ref, titre, vote, l: [{ i, texte, photos: [id], points… }] } */
export function nomRef(P, o, ref) { if (o === 'l') return 'Photos libres'; if (o === 'q') { const q = P.quetes.find((x) => x.id === ref); return q ? q.nom || QUETES[q.type]?.nom : 'Énigme finale'; } const k = P.etapes.findIndex((x) => x.id === ref); return k >= 0 ? `${k + 1}. ${P.etapes[k].nom || 'Étape'}` : 'Étape supprimée'; }
function preuvesDe() {
  const g = new Map(), ajouter = (o, ref) => { const k = `${o}.${ref}`; if (!g.has(k)) g.set(k, { cle: k, o, ref, titre: nomRef(T.P, o, ref), l: new Map() }); return g.get(k); };
  for (const x of Object.values(T.D.preuves)) { const G = ajouter(x.o, x.ref); G.validation = x.v; G.type = x.ty; G.l.set(x.i, { i: x.i, n: x.n, c: x.c, texte: x.x, rebus: !!x.rb, attendues: x.ph || [], photos: [] }); }
  for (const [id, p] of Object.entries(T.D.photos)) {
    if (p.etat !== 'ici') continue;
    const G = ajouter(p.o, p.ref), y = G.l.get(p.i) || { i: p.i, n: p.n, c: p.c, texte: p.g || '', attendues: [], photos: [] };
    // Une photo refaite remplace la première : on garde celles que l'équipe a finalement validées
    if (!y.attendues.length || y.attendues.includes(id)) y.photos.push(id);
    G.l.set(p.i, y);
  }
  const ordre = (x) => (x.o === 'l' ? 1000 : x.o === 'e' ? T.P.etapes.findIndex((e) => e.id === x.ref) : 100 + T.P.quetes.findIndex((q) => q.id === x.ref));
  return [...g.values()].map((x) => ({ ...x, l: [...x.l.values()].filter((y) => !T.D.equipes[y.i]?.retiree) })).filter((x) => x.l.length).sort((a, b) => ordre(a) - ordre(b));
}
/* Les photos sont dans le Drive, mais il faut le mot de passe de lecture pour les voir ici */
function demanderLecture() {
  if (T.P.options.envoi !== 'drive' || !T.sansMot) return '';
  return h('div', { class: 'note' }, icone('key-round', 20), h('span', T.sansMot === 'faux' ? 'Le mot de passe de lecture n’est pas le bon.' : 'Les photos arrivent dans votre Drive. Pour les voir aussi ici, il faut le mot de passe de lecture du script.'), bouton('Entrer le mot de passe', { classe: 'secondaire petit', onclick: async () => { const v = await demander('Celui qui est écrit en haut du script, sur la ligne MOT_LECTURE. Il reste dans cet appareil.', { titre: 'Mot de passe de lecture', max: 80 }); if (v?.trim()) { await retenirLecture(T.P.options.urlEnvoi, v.trim()); T.sansMot = null; await relever(); dessiner(); } } }));
}
function dessinerPhotos() {
  const z = $('.tableau', page), G = preuvesDe(), P = T.P, perdues = Object.values(T.D.photos).filter((p) => p.etat === 'perdue').length, attente = Object.values(T.D.photos).filter((p) => p.etat === 'attente').length;
  Object.values(T.D.photos).forEach((p) => { p.vue = true; });
  if (!G.length) return void z.replaceChildren(demanderLecture(), h('div', { class: 'vide' }, icone('images', 44), h('h2', 'Pas encore de photo'), h('p', P.options.photos === 'organisateur' ? 'Elles arrivent ici au fil du rallye. Gardez cette page ouverte.' : 'Dans ce rallye, les photos restent dans les téléphones des joueurs.')));
  z.replaceChildren(demanderLecture(), h('div', { class: 'rang bout' }, h('p', { class: 'aide' }, [tn(Object.values(T.D.photos).filter((p) => p.etat === 'ici').length, '{n} photo', '{n} photos'), attente && `${attente} en route`, perdues && tn(perdues, '{n} perdue (reçue trop tard)', '{n} perdues (reçues trop tard)')].filter(Boolean).join(' · ')), h('div', { class: 'rang' }, bouton('Album (PDF)', { icone: 'book-open', classe: 'petit', titre: 'Les photos de toutes les équipes, à garder ou à imprimer', onclick: () => import('./album.js').then((m) => m.albumDeTous(T)) }), bouton('Tout télécharger', { icone: 'download', classe: 'secondaire petit', onclick: toutTelecharger }))),
    ...G.map((g) => h('section', { class: 'groupe' }, h('h2', g.titre, g.validation === 'organisateur' && h('span', { class: 'pastille accent' }, 'à vérifier'), g.validation === 'vote' && h('span', { class: 'pastille vif' }, 'vote')), h('div', { class: 'preuves' }, g.l.map((y) => preuve(g, y))))));
}
function preuve(g, y) {
  const k = `${g.cle}.${y.i}`, cachee = (T.D.cachees ||= {})[k], juge = (T.D.juges ||= {})[k], z = h('div', { class: 'preuve-photos' });
  y.photos.forEach((id) => { const im = h('img', { alt: '', loading: 'lazy' }); adresse(id).then((u) => { if (u) im.src = u; }); z.append(h('button', { type: 'button', onclick: async () => agrandir(await adresse(id), `${y.n} · ${g.titre}`) }, im)); });
  const valeur = () => { const e = T.D.equipes[y.i]?.r, n = g.o === 'e' ? T.P.etapes.findIndex((x) => x.id === g.ref) : -1; return n >= 0 ? e?.r[n]?.[1] || 0 : +T.P.quetes.find((q) => q.id === g.ref)?.bonus || 0; };
  return h('article', { class: ['preuve', cachee && 'cachee'], style: { '--equipe': COULEURS_EQUIPE[y.c]?.[0] || '#526268' } }, z.children.length ? z : '', h('div', { class: 'preuve-bas' }, h('b', y.n || 'Équipe'), y.texte && h('p', y.texte),
    h('div', { class: 'rang serre' }, g.validation === 'organisateur' && [bouton('', { icone: 'check', classe: `rond petit ${juge === 1 ? 'juge-ok' : 'secondaire'}`, titre: 'C’est bon', onclick: () => { if (juge === -1) donnerPoints(y.i, valeur(), `${g.titre} accepté`); T.D.juges[k] = 1; T.garder(); dessiner(); } }), bouton('', { icone: 'x', classe: `rond petit ${juge === -1 ? 'juge-ko' : 'secondaire'}`, titre: 'Refuser et retirer les points', onclick: async () => { if (juge === -1) return; const v = valeur(); if (!(await confirmer(`${y.n} perd ${v} points.`, { titre: 'Refuser', ok: 'Refuser' }))) return; donnerPoints(y.i, -v, `${g.titre} refusé`); T.D.juges[k] = -1; T.garder(); dessiner(); } })],
      bouton('', { icone: cachee ? 'eye-off' : 'eye', classe: 'rond petit secondaire', titre: cachee ? 'Remettre dans le diaporama' : 'Ne pas montrer au diaporama', onclick: () => { cachee ? delete T.D.cachees[k] : (T.D.cachees[k] = 1); T.garder(); dessiner(); } }))));
}
async function toutTelecharger() {
  const l = [];
  for (const [id, p] of Object.entries(T.D.photos)) { if (p.etat !== 'ici') continue; const x = await lire('photos', id); if (x) l.push({ nom: `${nomFichier(p.n, 'equipe')}/${nomDe(T.P, { id, o: p.o, ref: p.ref, mime: x.mime })}`, donnees: x.donnees, date: new Date(p.t) }); }
  if (!l.length) return message('Aucune photo à télécharger.');
  const textes = Object.values(T.D.preuves).filter((x) => x.x).map((x) => `${nomRef(T.P, x.o, x.ref)} · ${x.n} : ${x.x}`);
  if (textes.length) l.push({ nom: 'textes.txt', donnees: new TextEncoder().encode(textes.join('\r\n')), date: new Date() });
  return donnerFichiers([new File([creerZip(l)], `photos-${nomFichier(T.P.titre)}.zip`, { type: 'application/zip' })], T.P.titre);
}
function dessinerSpectacle() {
  const z = $('.tableau', page), G = preuvesDe(), votes = G.filter((g) => g.l.length > 1), rebus = G.some((g) => g.l.some((y) => y.rebus));
  z.replaceChildren(h('p', { class: 'aide' }, 'À projeter : branchez un ordinateur au vidéoprojecteur et ouvrez ce tableau de bord dessus. Flèches ou espace pour avancer, Échap pour quitter.'),
    h('div', { class: 'spectacles' },
      h('button', { type: 'button', disabled: !G.length, onclick: () => spectacleDiaporama(T) }, icone('images', 34), h('b', 'Diaporama'), h('small', rebus ? 'Photos, textes et rébus à deviner' : 'Photos et textes de toutes les équipes')),
      h('button', { type: 'button', disabled: !tri().length, onclick: () => spectaclePodium(T) }, icone('trophy', 34), h('b', 'Podium'), h('small', 'Les trois premières équipes, avec suspense'))),
    h('h2', 'Votes'), votes.length ? h('ul', { class: 'liste-votes' }, votes.map((g) => { const v = T.D.votes[g.cle]; return h('li', h('span', h('b', g.titre), h('small', v?.fini ? `Vote terminé : ${v.gagnants.join(', ')}` : `${g.l.length} candidats`)), bouton(v?.fini ? 'Revoter' : 'Lancer le vote', { icone: 'vote', classe: g.validation === 'vote' && !v?.fini ? 'petit' : 'secondaire petit', onclick: () => spectacleVote(T, g) })); })) : h('p', { class: 'aide' }, 'Il faut au moins deux équipes sur une même épreuve photo, dessin ou texte.'));
}

demarrer(); // en dernier : tout ce qui précède doit être prêt
