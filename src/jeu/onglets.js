/* Les onglets Quêtes, Sac et Aide */
import { h, icone, bouton, texteRiche, message, confirmer, dialogue, demander, menu } from '../noyau/dom.js';
import { t, tn, dp, langueActive } from '../noyau/langue.js';
import { jingle, vibrer, estMuet, regler } from '../noyau/sons.js';
import { confettis } from '../noyau/animations.js';
import { QUETES, chargerQuete } from '../quetes/catalogue.js';
import { agrandir } from '../noyau/zoom.js';
import { photoLibre, voirPhoto } from './ecran-carte.js';
import { carteSurprises } from './surprises.js';
import { suiviPrevu } from './suivi.js';
import { qrSvg } from '../noyau/qr.js';
import { compacter } from '../noyau/paquet.js';
import { lienJouer } from '../noyau/liens.js';
import { guider } from './guide.js';
import { boutonLire } from './medias.js';
import { quand } from '../noyau/texte.js';
import * as M from './partie.js';

/* ---------- Quêtes ---------- */
export function ongletQuetes(jeu, zone) {
  const { P, partie } = jeu, l = M.quetesVisibles(P, partie), cachees = P.quetes.length - l.length;
  if (jeu.quete) { const q = l.find((x) => x.id === jeu.quete); if (q) return uneQuete(jeu, zone, q); jeu.quete = null; }
  const pts = M.pointsQuetes(P, partie);
  zone.append(h('header', { class: 'titre-onglet' }, h('h1', t('Quêtes annexes')), h('p', { class: 'aide' }, P.options.points ? t('Facultatives, quand vous voulez. Bonus : {n} points sur {max} au plus.', { n: pts.points, max: Math.min(P.options.plafondQuetes, P.quetes.reduce((s, q) => s + (+q.bonus || 0), 0)) }) : t('Facultatives, quand vous voulez.'))));
  if (!l.length) zone.append(h('div', { class: 'vide' }, icone('sparkles', 40), h('p', cachees ? t('Rien pour l’instant… mais ouvrez l’œil.') : t('Pas de quête dans ce rallye.'))));
  zone.append(h('ul', { class: 'liste-quetes' }, l.map((q) => {
    const s = partie.quetes[q.id], fait = s?.etat === 'faite';
    return h('li', h('button', { type: 'button', class: fait ? 'fait' : '', onclick: () => { jeu.quete = q.id; jeu.dessiner(); } }, h('span', { class: 'quete-ico' }, icone(fait ? 'check' : QUETES[q.type]?.icone || 'star', 24)), h('span', h('b', q.nom || t(QUETES[q.type]?.nom || 'Quête')), h('small', fait ? t('Réussie') : s?.part ? t('Commencée') : t(QUETES[q.type]?.nom || ''))), P.options.points && h('span', { class: 'pastille' }, `+${s?.points || q.bonus}`)));
  })));
  if (cachees && l.length) zone.append(h('p', { class: 'aide centre' }, t('D’autres quêtes apparaîtront en route…')));
}
function uneQuete(jeu, zone, q) {
  const { P, partie } = jeu, s = M.etatQuete(partie, q.id), corps = h('div', { class: `ep quete-${q.type}` }), retour = h('p', { class: 'retour', role: 'status', hidden: true });
  let nettoyer = null, fini = false;
  zone.append(h('button', { type: 'button', class: 'lien retour-lien', onclick: () => { jeu.quete = null; jeu.dessiner(); } }, icone('chevron-left', 18), t('Toutes les quêtes')),
    h('header', { class: 'titre-onglet' }, h('h1', { tabindex: '-1' }, q.nom || t(QUETES[q.type]?.nom || 'Quête')), P.options.points && h('span', { class: 'pastille vif' }, t('jusqu’à {n} points', { n: q.bonus }))));
  if (q.consigne) zone.append(h('div', { class: 'consigne' }, boutonLire(q.consigne), texteRiche(q.consigne)));
  if (s.etat === 'faite') {
    zone.append(h('div', { class: 'bravo petit' }, h('div', { class: 'poincon' }, icone('check', 60)), h('div', h('p', { class: 'bravo-mot' }, t('Quête réussie')), P.options.points && h('p', { class: 'bravo-points' }, `+${s.points}`))), ...[s.texte && h('blockquote', { class: 'quete-texte' }, s.texte), s.bilan && h('p', { class: 'aide' }, s.bilan)].filter(Boolean));
    const g = h('div', { class: 'album' });
    (s.preuves || []).forEach(async (id) => {
      const x = await jeu.album.lire(id), u = x && (await jeu.album.adresse(id));
      if (!u) return;
      const vue = h('button', { type: 'button', 'aria-label': t('Agrandir la photo'), onclick: () => agrandir(u, x.legende) }, h('img', { src: u, alt: x.legende || '' }));
      // Une image fabriquée par l'équipe se voit entière, et son texte y est déjà
      if (x.type === 'affiche') { zone.querySelector('.quete-texte')?.remove(); g.before(h('div', { class: 'oeuvre' }, vue)); } else g.append(vue);
    });
    zone.append(g);
    if (!partie.fin && ['calembour', 'rebus', 'acrostiche', 'phrase'].includes(q.type)) zone.append(bouton(t('Modifier'), { icone: 'pencil', classe: 'secondaire', onclick: () => { s.etat = 'commencee'; jeu.garder(); jeu.dessiner(); } }));
    return undefined;
  }
  if (partie.fin) { zone.append(h('p', { class: 'note' }, icone('flag'), t('Le rallye est terminé.'))); return undefined; }
  zone.append(corps, retour);
  const dire = (x, type = '') => { retour.hidden = !x; retour.className = `retour ${type}`; retour.textContent = x || ''; };
  const ctx = {
    P, etape: { photo: null, position: null, recompense: {} }, etat: s.donnees, titre: q.nom, garder: jeu.garder, media: jeu.media, agrandir, fini: () => fini, dire, photoEtape: () => null,
    photo: (o) => jeu.album.prendre(o, { o: 'q', ref: q.id }), adressePhoto: (id) => jeu.album.adresse(id), jeter: (id) => jeu.album.jeter(id), ajouterPreuve: (x) => jeu.album.ranger(x, { o: 'q', ref: q.id }).then((r) => r.id),
    lettres: () => M.sac(P, partie).lettres, lettresTotal: () => M.lettresTotal(P),
    refuser: (x) => { jingle('faux'); vibrer(40); dire(x, 'non'); },
    avancer: (part, r) => {
      const avant = s.part;
      M.avancerQuete(P, partie, q.id, part, r);
      jeu.garder();
      jeu.entete();
      if (part > avant) jingle(part >= 1 ? 'recompense' : 'juste');
      if (part >= 1) { jeu.preuve({ o: 'q', ref: q.id, type: q.type, validation: q.validation || 'honneur', texte: r.texte || '', photos: r.preuves || [], nom: q.nom }); confettis(); jeu.evenement('quete'); setTimeout(() => jeu.dessiner(), 900); fini = true; }
    },
    valider: ({ part = 1, texte = '', preuves = [], rebus = false, bilan = '' } = {}) => {
      if (fini) return;
      fini = true;
      M.avancerQuete(P, partie, q.id, part, { fini: true, texte, preuves, rebus });
      s.bilan = bilan;
      const v = q.type === 'epreuve' ? q.epreuve?.validation : q.validation;
      if (preuves.length || (texte && v)) jeu.preuve({ o: 'q', ref: q.id, type: q.type === 'epreuve' ? q.epreuve.type : q.type, validation: v || 'honneur', texte, photos: preuves, nom: q.nom, rebus });
      jingle('recompense');
      vibrer([40, 50, 90]);
      confettis();
      jeu.evenement('quete');
      jeu.garder();
      jeu.dessiner();
    },
  };
  chargerQuete(q.type).then((m) => corps.isConnected && m.jouer(corps, q, ctx)).then((f) => { if (typeof f === 'function') { if (corps.isConnected) nettoyer = f; else f(); } }).catch((x) => { console.error(x); corps.append(h('p', { class: 'note' }, icone('triangle-alert'), t('Cette quête ne peut pas s’afficher.'))); });
  return () => nettoyer?.();
}

/* ---------- Sac ---------- */
export function ongletSac(jeu, zone) {
  const { P, partie } = jeu, s = M.sac(P, partie), vide = !s.objets.length && !s.morceaux.length && !s.lettres.length && !s.indices.length;
  zone.append(h('header', { class: 'titre-onglet' }, h('h1', t('Le sac'))));
  if (s.objets.length) zone.append(h('ul', { class: 'objets' }, s.objets.map((o) => h('li', h('span', { 'aria-hidden': 'true' }, o.emoji || '🎁'), h('b', o.nom)))));
  if (s.morceaux.length) zone.append(h('section', { class: 'carte' }, h('h3', t('Morceaux du code')), h('div', { class: 'tuiles' }, s.morceaux.map((m) => h('span', { class: 'tuile', title: m.etape.nom }, m.texte)))));
  if (s.lettres.length) zone.append(h('section', { class: 'carte' }, h('h3', t('Lettres')), h('div', { class: 'tuiles' }, s.lettres.map((l) => h('span', { class: 'tuile' }, l)))));
  if (s.indices.length) zone.append(h('section', { class: 'carte' }, h('h3', t('Indices gagnés')), h('ul', { class: 'indices-gagnes' }, s.indices.map((i) => h('li', i.texte)))));
  const trouvailles = carteSurprises(jeu);
  if (trouvailles) zone.append(trouvailles);
  const g = h('div', { class: 'album' }), titre = h('h3', t('Vos photos')), boite = h('section', { class: 'carte', hidden: true }, titre, g);
  zone.append(boite);
  const rien = h('div', { class: 'vide' }, icone('backpack', 40), h('p', t('Vide pour l’instant. Objets, indices et photos arriveront ici.'))), prendre = !partie.fin && bouton(t('Prendre une photo'), { icone: 'camera', classe: 'secondaire', onclick: () => photoLibre(jeu) });
  jeu.album.toutes().then(async (l) => {
    const u = l.filter((x) => x.prete);
    if (vide && !trouvailles && !u.length) return zone.append(rien, prendre || '');
    if (!u.length) return zone.append(prendre || '');
    boite.hidden = false;
    for (const x of u) { const a = await jeu.album.adresse(x.id); if (a) g.append(h('button', { type: 'button', onclick: () => voirPhoto(jeu, x.id) }, h('img', { src: a, alt: '', loading: 'lazy' }))); }
    boite.append(h('div', { class: 'rang' }, prendre, bouton(t('Partager mes photos'), { icone: 'share-2', classe: 'secondaire', onclick: () => jeu.album.partager() })));
  });
}

/* ---------- Aide ---------- */
export function ongletAide(jeu, zone) {
  const { P, partie } = jeu, o = P.options, rv = o.rendezVous || {}, e = M.etapeDe(P, partie.courante), enCours = e && !jeu.finie(e.id), seul = o.equipes === 'aucune';
  const ligne = (ico, titre, aide, faire, plus = {}) => h('button', { type: 'button', class: 'menu-item', onclick: faire, ...plus }, icone(ico, 24), h('span', h('b', titre), aide && h('small', aide)));
  zone.append(h('header', { class: 'titre-onglet' }, h('h1', t('Besoin d’aide ?'))));
  const l = h('div', { class: 'menu-liste aide-liste' });
  if (o.telephone) l.append(h('a', { class: 'menu-item appel', href: `tel:${o.telephone.replace(/[^+\d]/g, '')}` }, icone('phone', 24), h('span', h('b', t('Appeler l’organisateur')), h('small', [o.organisateur, o.telephone].filter(Boolean).join(' · ')))));
  if (rv.texte || rv.position) l.append(ligne('house', t('Revenir au point de rendez-vous'), rv.texte, () => (rv.position ? guider({ cible: { ...rv.position, rayon: rv.position.rayon || 20 }, titre: t('Point de rendez-vous') }) : dialogue({ titre: t('Point de rendez-vous'), corps: texteRiche(rv.texte) }))));
  if (enCours) {
    if (partie.etapes[e.id]?.etat === 'aller') l.append(ligne('key-round', t('Code de secours'), t('Pour débloquer l’étape sans GPS ni QR'), () => jeu.codeSecours(e)));
    l.append(ligne('map-pin-off', t('Cette étape est impossible'), seul ? t('Lieu fermé, QR arraché, travaux… Vous gardez la moitié des points.') : t('Lieu fermé, QR arraché, travaux…'), async () => {
      if (!(await confirmer(seul ? t('Vous passez à la suite avec la moitié des points.') : o.direct && !jeu.discret ? t('L’organisateur est prévenu et vous passez à la suite, sans points pour cette étape. S’il est d’accord, il vous en rendra.') : t('Vous passez à la suite, sans points pour cette étape. Dites-le à l’organisateur : il peut vous en rendre.'), { titre: t('Étape impossible'), ok: seul ? t('Passer') : t('Signaler et passer'), non: t('Annuler') }))) return;
      M.terminer(P, partie, e.id, 'impossible');
      jeu.evenement('impossible');
      jeu.onglet = 'etape';
      jeu.gagner(e, true);
    }));
  }
  if (o.contact) l.append(h('a', { class: 'menu-item', href: /^https?:/.test(o.contact) ? o.contact : `mailto:${o.contact}?subject=${encodeURIComponent(`${P.titre}${dp()}${t('un problème')}`)}&body=${encodeURIComponent(e ? `${t('Étape')}${dp()}${e.nom}\n\n` : '')}`, target: '_blank', rel: 'noopener' }, icone('triangle-alert', 24), h('span', h('b', t('Signaler un problème')), h('small', t('Au créateur de ce rallye')))));
  l.append(ligne('images', t('Envoyer mes photos'), t('Par message ou AirDrop, si l’envoi automatique échoue'), async () => { if (!(await jeu.album.partager())) message(t('Aucune photo pour l’instant.')); }));
  if (jeu.pub) l.append(ligne('smartphone', t('Continuer sur un autre téléphone'), t('Batterie à plat ? Scannez ce QR avec l’autre téléphone.'), () => transfert(jeu)));
  if (suiviPrevu(jeu) && !partie.fin) { const oui = partie.suivi === true; l.append(ligne('map-pin', oui ? t('Ne plus être vus sur la carte') : t('Être vus sur la carte de l’organisateur'), oui ? t('L’organisateur voit où est votre équipe') : t('Pour qu’il puisse vous retrouver. Jusqu’à la fin du rallye.'), () => { jeu.suivi.regler(!oui); message(oui ? t('Votre point est effacé de la carte.') : t('L’organisateur vous voit sur sa carte.'), { type: 'succes' }); jeu.dessiner(); jeu.entete(); })); }
  const son = ligne(estMuet() ? 'volume-x' : 'volume-2', estMuet() ? t('Remettre le son') : t('Couper le son'), '', () => { regler(!estMuet()); jeu.dessiner(); jeu.entete(); });
  l.append(son);
  if (jeu.brut.traductions?.en || jeu.brut.langue === 'en') l.append(ligne('languages', langueActive() === 'en' ? 'Français' : 'English', langueActive() === 'en' ? 'Jouer en français' : 'Play in English', () => jeu.changerLangue(langueActive() === 'en' ? 'fr' : 'en')));
  l.append(ligne('settings', t('Espace organisateur'), t('Débloquer, sauter, changer les points'), () => organisateur(jeu)));
  l.append(ligne('rotate-ccw', t('Quitter ou recommencer'), t('Partie commencée {q}', { q: quand(partie.debut) }), () => quitter(jeu)));
  zone.append(l);
  jeu.album.aEnvoyer().then((x) => { if (x.length) zone.append(h('p', { class: 'note' }, icone('cloud-off', 20), tn(x.length, '{n} photo partira dès que le réseau reviendra.', '{n} photos partiront dès que le réseau reviendra.'))); });
}
export async function transfert(jeu) {
  const lien = lienJouer(jeu.pub, { t: await compacter(M.resumer(jeu.P, jeu.partie)) });
  dialogue({ titre: t('Continuer sur un autre téléphone'), corps: [h('p', t('Avec l’autre téléphone, scannez ce QR. La partie reprend à la même étape, avec vos points. Les photos déjà prises restent ici.')), h('div', { class: 'qr-cadre' }, await qrSvg(lien, { correction: 'L' }))], boutons: [{ texte: t('Fermer'), valeur: null }] });
}
async function quitter(jeu) {
  const r = await dialogue({ titre: t('Quitter ou recommencer'), corps: h('p', t('Vous pouvez fermer la page quand vous voulez : la partie reprendra au même endroit.')), boutons: [{ texte: t('Effacer et recommencer'), valeur: 'tout', classe: 'danger' }, { texte: t('Accueil'), valeur: 'accueil', classe: 'secondaire' }] });
  if (r === 'accueil') jeu.quitter();
  if (r === 'tout' && (await confirmer(t('Les points, les réponses et les photos de cette partie seront perdus.'), { titre: t('Tout effacer ?'), ok: t('Effacer'), non: t('Annuler'), danger: true }))) jeu.recommencer();
}

/* ---------- Espace organisateur, sur le téléphone de l'équipe ---------- */
export async function organisateur(jeu) {
  const { P, partie } = jeu;
  const c = await demander(t('Code à 4 chiffres'), { titre: t('Espace organisateur'), mode: 'numeric', max: 4, ok: t('Entrer') });
  if (c == null) return;
  if (c !== P.options.codeOrga) return message(t('Ce n’est pas le bon code.'), { type: 'erreur' });
  const e = M.etapeDe(P, partie.courante), enCours = e && !jeu.finie(e.id), b = M.bilan(P, partie);
  menu(t('Organisateur'), [
    enCours && partie.etapes[e.id].etat === 'aller' && { icone: 'lock-open', texte: t('Débloquer cette étape'), aide: e.nom, faire: () => { jeu.onglet = 'etape'; jeu.debloquer(e.id, 'orga'); } },
    enCours && { icone: 'skip-forward', texte: t('Passer cette étape'), aide: t('Sans point'), faire: () => { M.terminer(P, partie, e.id, 'passee'); jeu.onglet = 'etape'; jeu.gagner(e, true); } },
    enCours && { icone: 'badge-check', texte: t('Compter l’étape comme réussie'), aide: t('Avec tous les points'), faire: () => jeu.offrir(e) },
    { icone: 'route', texte: t('Aller à une étape…'), faire: () => menu(t('Aller à une étape'), P.etapes.map((x, i) => ({ texte: `${i + 1}. ${x.nom || t('Étape {n}', { n: i + 1 })}`, aide: jeu.finie(x.id) ? t('Déjà faite') : '', faire: () => jeu.allerA(x.id) }))) },
    { icone: 'star', texte: t('Ajouter ou retirer des points'), aide: t('Total : {n}', { n: b.total }), faire: async () => { const v = parseInt(await demander(t('Points à ajouter (ou −5 pour en retirer)'), { titre: t('Points'), max: 5 }), 10); if (v) jeu.ajuster(v, 'organisateur'); } },
    { icone: 'smartphone', texte: t('Reprendre sur un autre téléphone'), inactif: !jeu.pub, faire: () => transfert(jeu) },
    { icone: 'flag', texte: t('Terminer la partie'), faire: () => jeu.terminer(true) },
  ].filter(Boolean));
}
