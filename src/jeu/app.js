/* La page des joueurs : accueil, chargement, départ, partie. */
import { h, $, $$, icone, bouton, message, dialogue, demander, surveillerErreurs, differer, identifiant } from '../noyau/dom.js';
import { t, tn, dp, choisirLangue, langueActive, traduire } from '../noyau/langue.js';
import { local, effacer, photosDe, proteger, enMemoire } from '../noyau/stockage.js';
import { lireFragment, navigateurIntegre, estIphone, racine } from '../noyau/liens.js';
import { debloquer, jingle, estMuet, regler, surMuet, ambiance, arreterTous, taire, vibrer } from '../noyau/sons.js';
import { appliquerTheme, habiller } from '../noyau/theme.js';
import { logo, pince } from '../noyau/dessins.js';
import { distance } from '../noyau/position.js';
import { scanner, preparerLecteur } from '../noyau/qr.js';
import { decompacter } from '../noyau/paquet.js';
import { garderAllume } from '../noyau/ecran.js';
import { garderHorsLigne } from '../noyau/version.js';
import { quand, nbFr } from '../noyau/texte.js';
import { chargerEpreuve } from '../epreuves/catalogue.js';
import { chargerQuete } from '../quetes/catalogue.js';
import { charger, chercherMiseAJour, menage } from './chargement.js';
import { ecranDepart, emblemeDe } from './depart.js';
import { ecranEtape } from './etape.js';
import { ecranFin, ecranFinale } from './fin.js';
import { ongletPlan } from './plan.js';
import { ongletQuetes, ongletSac, ongletAide } from './onglets.js';
import { albumDe } from './photos.js';
import { gpsDe } from './gps.js';
import { aDesLieux, remplirCarte } from './ecran-carte.js';
import { guetter } from './surprises.js';
import { suiviDe, partage } from './suivi.js';
import { lancerSimulation, photoSansCamera } from './simulateur.js';
import * as M from './partie.js';
import config from '../../config.js';

const page = $('#app');
let jeu = null, nettoyerPage = null, frag = {};

/* ---------- Démarrage ---------- */
surveillerErreurs();
garderHorsLigne({ occupe: () => !!jeu?.partie && !jeu.partie.fin });
addEventListener('hashchange', () => demarrer());

async function demarrer() {
  const f = lireFragment();
  // Un QR d'étape lu avec l'appareil photo, pendant une partie déjà ouverte
  if (jeu?.partie && f.e && f.p === jeu.source.p) { nettoyerAdresse(f); return recevoirCode(f.e); }
  frag = f;
  jeu?.fermer?.();
  jeu = null;
  // Un essai sur place est en cours, et l'appareil photo vient d'ouvrir un vrai QR d'étape : on continue l'essai
  if (f.e && f.p && !f.v) {
    const x = local.lire(`partie.${f.p}.essai`);
    if (x?.partie && !x.partie.fin && x.source?.v && x.date > (local.lire(`partie.${f.p}`)?.date || 0)) { history.replaceState(null, '', `#${fragmentDe({ ...x.source, e: f.e })}`); return demarrer(); }
  }
  // Un QR d'étape seul, sans le rallye : il vise la dernière partie commencée
  if (f.e && !f.p && !f.g && !f.z) {
    const d = local.cles('partie.').map((c) => local.lire(c)).filter((x) => x?.partie && !x.partie.fin && (!x.source?.essai || x.source.v)).sort((a, b) => b.date - a.date)[0];
    if (d) { history.replaceState(null, '', `#${fragmentDe({ ...d.source, e: f.e })}`); return demarrer(); }
  }
  await choisirLangue(f.l || local.lire('langue') || (navigator.language || 'fr').slice(0, 2)).catch(() => {});
  if (f.p || f.g || f.z || f.essai || f.demo) return ouvrir(f);
  appliquerTheme('balise');
  accueil();
  if (f.e) message(t('Ce QR est celui d’une étape. Scannez d’abord le QR de départ.'), { duree: 6000 });
}
/* Le code de l'étape n'a plus rien à faire dans l'adresse une fois lu */
const nettoyerAdresse = (f) => { const { e, t: x, neuf, t0, ...r } = f; void e; void x; void neuf; void t0; history.replaceState(null, '', '#' + Object.entries(r).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')); };

function poser(...enfants) {
  nettoyerPage?.();
  nettoyerPage = null;
  page.className = '';
  // En répétition sur téléphone, le chemin du retour reste en haut de l'écran
  const retour = jeu?.essai && window.top === window && h('a', { class: 'retour-atelier', href: `atelier.html#id=${jeu.essai}` }, icone('chevron-left', 20), 'Retour à l’Atelier');
  page.replaceChildren(...[retour, ...enfants.flat()].filter(Boolean));
  scrollTo(0, 0);
}
const enTete = (droite) => h('header', { class: 'barre-accueil' }, h('a', { class: 'marque', href: racine() }, logo(36), config.nom), droite);

/* ---------- Accueil ---------- */
function accueil() {
  document.title = config.nom;
  const parties = local.cles('partie.').map((c) => ({ c, ...local.lire(c) })).filter((x) => x.partie && !x.source?.essai && !x.source?.v).sort((a, b) => b.date - a.date);
  const scan = bouton(t('Scanner un QR'), { icone: 'scan-qr-code', classe: 'grand', onclick: scannerDepart });
  poser(h('div', { class: 'accueil' },
    enTete(h('button', { type: 'button', class: 'btn discret petit', onclick: async () => { const l = langueActive() === 'en' ? 'fr' : 'en'; local.ecrire('langue', l); await choisirLangue(l); accueil(); } }, langueActive() === 'en' ? 'Français' : 'English')),
    h('section', { class: 'accroche' }, h('h1', t('Le jeu est dehors.')), h('p', t('Rallyes photo, chasses au trésor, parcours d’énigmes. Un QR à scanner, et c’est parti.')), scan, h('button', { type: 'button', class: 'lien', onclick: collerLien }, t('J’ai un lien'))),
    parties.length > 0 && h('section', h('h2', t('Vos parties')), h('ul', { class: 'liste-parties' }, parties.map((x) => h('li', h('a', { href: '#' + fragmentDe(x.source) }, h('span', h('b', x.titre || t('Rallye')), h('small', x.partie.fin ? t('Terminé') : t('Commencé {q}', { q: quand(x.partie.debut) }))), icone('chevron-right')))))),
    h('section', { class: 'portes' },
      h('a', { href: 'catalogue.html' }, icone('map', 28), h('b', t('Rallyes publics')), h('small', t('À jouer librement, à toute heure'))),
      h('a', { href: '#demo=1' }, icone('play', 28), h('b', t('Essayer sans sortir')), h('small', t('Un petit rallye de démonstration'))),
      h('a', { href: 'atelier.html' }, icone('pencil', 28), h('b', t('Créer un rallye')), h('small', t('L’Atelier, sur téléphone ou ordinateur')))),
    h('footer', { class: 'pied' }, `${config.nom} ${config.version} · ${config.auteur}`)));
  page.classList.add('page-accueil');
}
const fragmentDe = (s) => Object.entries(s || {}).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const suivreLien = (x) => { const f = lireFragment(x); if (!f.p && !f.g && !f.z) return false; location.hash = '#' + fragmentDe(f); return true; };
async function scannerDepart() {
  debloquer();
  const r = await scanner({ titre: t('Le QR de départ'), accepter: (x) => { const f = lireFragment(x); return !!(f.p || f.g || f.z) || t('Ce QR n’est pas celui d’un rallye.'); } });
  if (r) suivreLien(r);
}
async function collerLien() {
  const x = await demander(t('Collez le lien du rallye'), { titre: t('J’ai un lien'), max: 6000, ok: t('Ouvrir'), placeholder: 'https://…' });
  if (x && !suivreLien(x)) message(t('Ce lien ne mène à aucun rallye.'), { type: 'erreur' });
}

/* ---------- Ouvrir un rallye ---------- */
async function ouvrir(f) {
  const jauge = h('i'), info = h('p', { class: 'aide' }, t('Chargement du rallye…'));
  poser(h('div', { class: 'attente' }, logo(72), h('div', { class: 'jauge' }, jauge), info));
  let r;
  try {
    r = await charger(f, (n, total) => { jauge.style.width = `${total ? Math.min(100, (n / total) * 100) : Math.min(90, n / 40000)}%`; info.textContent = t('Chargement du rallye… {n} Mo', { n: nbFr(n / 1e6) }); });
  } catch (e) {
    console.warn(e);
    return poser(h('div', { class: 'attente' }, logo(72), h('h1', t('Ça ne s’ouvre pas')), h('p', e.code ? e.message : t('Un problème est survenu. Réessayez dans un instant.')), bouton(t('Réessayer'), { icone: 'refresh-cw', classe: 'grand', onclick: () => demarrer() }), h('a', { class: 'lien', href: '#' }, t('Retour à l’accueil'))));
  }
  if (f.v) r.source.v = 1;
  preparer(r);
  const prison = navigateurIntegre();
  if (prison && !local.lire('prison')) await conseillerNavigateur(prison);
  if (f.t) { try { jeu.partie = M.restaurer(jeu.P, await decompacter(f.t)); jeu.garder.vite(); jeu.sauver(); message(t('Partie reprise. Bonne suite !'), { type: 'succes' }); } catch { message(t('Ce QR de reprise est abîmé.'), { type: 'erreur' }); } }
  nettoyerAdresse(f);
  if (jeu.essai && f.apercu === 'fin') { apercuFin(); return; }
  if (jeu.partie) entrer(); else depart();
}
/* L'Atelier montre l'écran de fin comme si tout avait été réussi */
function apercuFin() {
  jeu.partie = M.nouvellePartie(jeu.P, { nom: jeu.P.options.equipes === 'aucune' ? '' : 'Les Éclaireurs', couleur: 1, maintenant: Date.now() - 55 * 60000 });
  jeu.partie.ordre.forEach((id) => { const s = M.etatEtape(jeu.partie, id), e = M.etapeDe(jeu.P, id); e.repondre.forEach((m) => { s.reponses[m.id] = { juste: true, part: 1, gagne: M.pointsDe(m) }; }); if (!e.enchainer && e.repondre.length > 1) s.reponses = { [e.repondre[0].id]: s.reponses[e.repondre[0].id] }; M.terminer(jeu.P, jeu.partie, id, 'faite'); });
  Object.assign(jeu.partie, { fin: Date.now(), finale: M.enigmeFinale(jeu.P) ? { points: M.pointsDe(jeu.P.fin.enigme), fait: true } : null });
  jeu.sauver = () => {}; // rien à garder
  entrer();
}
/* Les navigateurs enfermés dans une appli n'ont souvent ni GPS ni caméra */
function conseillerNavigateur(ou) {
  local.ecrire('prison', 1);
  return dialogue({ titre: t('Ouvrez-moi dans {n}', { n: estIphone() ? 'Safari' : 'Chrome' }), corps: [h('p', t('Vous êtes dans le navigateur de {a}. L’appareil photo et la position risquent d’y être bloqués, et la partie ne serait pas retrouvée ailleurs.', { a: ou })), h('p', t('Touchez le menu (⋯ ou la boussole), puis « Ouvrir dans le navigateur ».'))], boutons: [{ texte: t('Copier le lien'), valeur: 'copier', classe: 'secondaire' }, { texte: t('Continuer ici'), valeur: null }] }).then((v) => v === 'copier' && navigator.clipboard?.writeText(location.href).then(() => message(t('Lien copié.'), { type: 'succes' }), () => {}));
}

/* Le contexte partagé par tous les écrans */
function preparer({ P, medias, source }) {
  // essai : un brouillon de l'Atelier. source.v : on vérifie sur place, avec la vraie position. Dans les deux cas, rien n'est envoyé.
  const brut = P, essai = source.essai || null, discret = !!(essai || source.v), cleLocale = `partie.${P.id}${discret ? '.essai' : ''}`, garde = local.lire(cleLocale);
  const pub = source.p || source.g ? { id: source.p, cle: source.k, depot: source.d, drive: source.g } : null;
  jeu = {
    brut, P: traduire(brut, langueActive()), cle: cleLocale, gardeLe: garde?.date || 0, source, pub, essai, discret, demo: !!source.demo, medias, partie: garde?.partie && !(discret && frag.neuf) ? garde.partie : null, onglet: 'etape', quete: null, codeRecu: frag.e || null, direct: null, dernierePosition: null,
    media: (id) => (id && (medias[id] || null)) || null,
    etatEtape: (id) => M.etatEtape(jeu.partie, id), finie: (id) => M.estFinie(jeu.partie, id), rang: (id) => jeu.partie.ordre.indexOf(id) + 1, chercheur: M.estChercheur,
    ordrePlan: (l) => l.slice().sort((a, b) => ((jeu.partie.etapes[a.id]?.debut || 9e15) - (jeu.partie.etapes[b.id]?.debut || 9e15))), distanceA: (p) => distance(jeu.dernierePosition, p),
    sauver() {
      if (!jeu?.partie || !mene()) return;
      jeu.gardeLe = Date.now();
      local.ecrire(cleLocale, { partie: jeu.partie, titre: brut.titre, date: jeu.gardeLe, source: { ...source } }) || prevenirMemoire();
    },
    dessiner, entete, terminer, roles: rolesDuMoment, debloquer: arriverA, gagner, codeSecours, evenement, preuve, offrir, allerA, ajuster, quitter: () => { location.hash = ''; }, aller: (o) => { jeu.onglet = o; dessiner(); },
    changerLangue: async (l) => { local.ecrire('langue', l); await choisirLangue(l); jeu.P = traduire(jeu.brut, l); jeu.album && (jeu.album = albumDe(jeu)); jeu.partie ? cadre() : depart(); },
    revoir: () => { jeu.onglet = 'plan'; dessiner(); },
    recommencer: async () => {
      for (const x of (await photosDe(jeu.partie.id).catch(() => [])) || []) await effacer('photos', x.id).catch(() => {});
      jeu.fermer();
      local.ecrire(cleLocale, null);
      demarrer();
    },
    fermer() { nettoyerPage?.(); nettoyerPage = null; jeu.carte?.fermer(); jeu.finGuet?.(); jeu.suivi?.fermer(); jeu.gps?.fermer(); jeu.garder.vite(); seTaire(); jeu.lampe?.(); clearInterval(jeu.horloge); if (mene()) local.ecrire(`onglet.${cleLocale}`, null); },
  };
  jeu.garder = differer(() => jeu?.sauver(), 150);
  if (!document.hidden) mener();
  jeu.dehors = aDesLieux(jeu.P);
  if ((essai && !source.v) || source.demo) { jeu.simu = true; lancerSimulation(jeu); jeu.photoSimulee = photoSansCamera; }
  habiller(P, jeu.media);
  document.title = P.titre || config.nom;
  if (jeu.partie && jeu.partie.version !== (P.version_publiee || 0)) { M.mettreAJour(jeu.P, jeu.partie); jeu.sauver(); }
  // Ce qui servira hors réseau se charge maintenant
  new Set([...P.etapes.flatMap((e) => e.repondre.map((m) => m.type)), ...P.quetes.map((q) => q.type === 'epreuve' && q.epreuve?.type), P.fin.enigme?.epreuve?.type].filter(Boolean)).forEach((k) => chargerEpreuve(k).catch(() => {}));
  new Set(P.quetes.map((q) => q.type)).forEach((k) => chargerQuete(k).catch(() => {}));
  if (P.etapes.some((e) => e.deblocage.qr || e.repondre.some((m) => m.type === 'qr' || m.qr))) preparerLecteur();
}
let prevenu = false;
const prevenirMemoire = () => { if (!prevenu) { prevenu = true; message(t('Ce navigateur ne garde rien en mémoire : ne fermez pas la page pendant la partie.'), { type: 'erreur', duree: 8000 }); } };

function depart() {
  poser();
  page.classList.add('page-depart');
  ecranDepart(jeu, page, { frag, lancer });
}
function lancer(choix) {
  debloquer();
  mener();
  jeu.partie = M.nouvellePartie(jeu.P, choix);
  jeu.partie.membres = choix.membres;
  if (choix.suivi != null) jeu.partie.suivi = choix.suivi;
  const premiere = jeu.essai && frag.etape && M.etapeDe(jeu.P, frag.etape) ? frag.etape : null;
  if (premiere) M.ouvrir(jeu.P, jeu.partie, premiere); else M.commencer(jeu.P, jeu.partie);
  jeu.sauver();
  proteger();
  entrer();
  jingle('arrivee');
  evenement('depart');
}

/* ---------- Plusieurs onglets ---------- */
/* L'appareil photo du téléphone ouvre chaque QR dans un nouvel onglet. Celui qu'on regarde mène la partie ; les autres se taisent,
   et reprennent la partie où elle en est quand on revient sur eux. */
const ONGLET = identifiant(6);
const mene = () => [null, ONGLET].includes(local.lire(`onglet.${jeu.cle}`));
const mener = () => local.ecrire(`onglet.${jeu.cle}`, ONGLET);
const seTaire = () => { jeu.direct?.fermer(); jeu.direct = null; ambiance(null, []); arreterTous(); taire(); };
function reprendre() {
  if (!jeu || document.hidden) return;
  const garde = local.lire(jeu.cle);
  // La partie a commencé dans un autre onglet pendant que celui-ci montrait l'écran de départ
  if (!jeu.partie) return void (garde?.partie && !frag.neuf && demarrer());
  const menait = mene(), avance = garde?.partie && garde.date > jeu.gardeLe;
  mener();
  if (avance) {
    $$('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true })));
    Object.assign(jeu, { partie: garde.partie, gardeLe: garde.date, quete: null });
    jeu.album = albumDe(jeu);
  }
  if (avance || !menait) { dessiner(); brancherDirect(); }
}
document.addEventListener('visibilitychange', reprendre);
for (const x of ['focus', 'pageshow']) addEventListener(x, reprendre);
addEventListener('pointerdown', () => { if (jeu?.partie && !mene()) reprendre(); }, true); // deux fenêtres côte à côte
addEventListener('storage', (e) => { if (jeu?.partie && e.key === `rallye.onglet.${jeu.cle}` && !mene()) seTaire(); });

/* ---------- La partie ---------- */
function entrer() {
  jeu.album = albumDe(jeu);
  jeu.gps = gpsDe(jeu);
  jeu.suivi = suiviDe(jeu);
  jeu.suivi.veiller();
  guetterSurprises();
  jeu.gps.veiller();
  jeu.lampe = garderAllume();
  menage(local.cles('partie.').map((c) => local.lire(c)?.source?.p).filter(Boolean));
  if (jeu.partie.fin) jeu.onglet = 'etape';
  cadre();
  if (enMemoire) prevenirMemoire();
  if (jeu.codeRecu) { const c = jeu.codeRecu; const e = M.etapeDe(jeu.P, jeu.partie.courante); if (!e || e.code !== c) recevoirCode(c); }
  brancherDirect();
  verifierVersion();
  jeu.horloge = setInterval(() => { heureLimite(); rattraper(); jeu?.suivi?.battre(); }, 30000);
  setTimeout(() => jeu?.album?.vider(), 1500);
}
/* Une surprise trouvée : elle apparaît sur la carte et dans le sac */
function guetterSurprises() {
  jeu.finGuet?.();
  jeu.finGuet = guetter(jeu, () => { remplirCarte(jeu); if (jeu.onglet === 'sac') dessiner({ haut: false }); });
}
addEventListener('online', () => { rattraper(); verifierVersion(); });
let vueLe = Date.now();
document.addEventListener('visibilitychange', () => { if (document.hidden) { jeu?.garder?.vite(); vueLe = Date.now(); } else if (jeu?.partie && Date.now() - vueLe > 120000) { verifierVersion(); rattraper(); } });
addEventListener('pagehide', () => jeu?.garder?.vite());

const ONGLETS = [['etape', 'flag', 'Étape'], ['plan', 'map', 'Plan'], ['quetes', 'sparkles', 'Quêtes'], ['sac', 'backpack', 'Sac'], ['aide', 'circle-question-mark', 'Aide']];
function cadre() {
  poser(h('header', { class: 'entete' }), h('main', { class: 'scene', id: 'scene' }), h('nav', { class: 'onglets', 'aria-label': t('Navigation') }));
  page.classList.add('page-jeu');
  dessiner();
}
/* Un carton de 16 cases tient sur deux rangées de 8 */
const colonnes = (n) => Math.ceil(n / Math.ceil(n / 12));
function entete() {
  const el = $('.entete', page);
  if (!el) return;
  const { P, partie } = jeu, b = M.bilan(P, partie);
  el.replaceChildren(h('div', { class: 'entete-ligne' }, h('span', { class: 'entete-equipe', style: partie.equipe.nom ? { '--equipe': M.COULEURS_EQUIPE[partie.equipe.couleur]?.[0] } : null }, partie.equipe.nom ? h('i') : emblemeDe(jeu, 24), h('b', partie.equipe.nom || P.titre)), P.options.points ? h('span', { class: 'entete-points' }, h('b', b.total), tn(b.total, 'point', 'points')) : '',
    partage(jeu) && h('button', { type: 'button', class: 'entete-suivi', title: t('L’organisateur vous voit sur sa carte'), 'aria-label': t('L’organisateur vous voit sur sa carte'), onclick: () => jeu.aller('aide') }, icone('map-pin', 17)),
    h('button', { type: 'button', class: 'btn rond discret petit', 'aria-label': estMuet() ? t('Remettre le son') : t('Couper le son'), 'aria-pressed': String(estMuet()), onclick: () => { regler(!estMuet()); entete(); } }, icone(estMuet() ? 'volume-x' : 'volume-2', 22))),
  h('div', { class: ['carton', partie.ordre.length > 12 && 'serre'], style: { '--cols': colonnes(partie.ordre.length) }, role: 'img', 'aria-label': t('{n} étapes validées sur {total}', { n: b.faites, total: partie.ordre.length }) }, partie.ordre.map((id, i) => { const s = partie.etapes[id]?.etat; return h('span', { class: ['case-carton', s === 'faite' && 'fait', (s === 'passee' || s === 'impossible') && 'passe', partie.courante === id && !jeu.finie(id) && 'ici'] }, s === 'faite' ? pince(i, 22) : h('i', i + 1)); })));
}
function dessiner({ haut = true } = {}) {
  const scene = $('#scene');
  if (!scene || !jeu?.partie) return;
  nettoyerPage?.();
  nettoyerPage = null;
  arreterTous();
  taire();
  scene.className = 'scene';
  page.classList.remove('plein-carte');
  scene.replaceChildren();
  entete();
  const { P, partie, onglet } = jeu, nouvelles = M.quetesVisibles(P, partie).filter((q) => !partie.quetes[q.id]?.vue && partie.quetes[q.id]?.etat !== 'faite').length;
  $('.onglets', page).replaceChildren(...ONGLETS.filter(([o]) => o !== 'quetes' || P.quetes.length).map(([o, i, x]) => h('button', { type: 'button', class: onglet === o ? 'on' : '', 'aria-current': onglet === o ? 'page' : null, onclick: () => { jeu.quete = null; jeu.onglet = o; dessiner(); } }, icone(i, 24), h('span', t(o === 'etape' && partie.fin ? 'Bilan' : x)), o === 'quetes' && nouvelles > 0 && h('i', { class: 'puce' }, nouvelles))));
  if (onglet === 'quetes') M.quetesVisibles(P, partie).forEach((q) => { M.etatQuete(partie, q.id).vue = true; });
  let fin = null;
  if (onglet === 'plan') fin = ongletPlan(jeu, scene);
  else if (onglet === 'quetes') fin = ongletQuetes(jeu, scene);
  else if (onglet === 'sac') ongletSac(jeu, scene);
  else if (onglet === 'aide') ongletAide(jeu, scene);
  else if (partie.fin) fin = ecranFin(jeu, scene);
  else if (partie.finale && !partie.finale.fait) fin = ecranFinale(jeu, scene);
  else fin = ecranEtape(jeu, scene);
  nettoyerPage = typeof fin === 'function' ? fin : null;
  if (haut) scrollTo(0, 0);
  if (onglet === 'etape' && document.activeElement !== document.body) $('h1', scene)?.focus?.({ preventScroll: true });
  heureLimite();
  // La musique du moment
  const mus = (k) => (P.musiques[k] || []).map((id) => jeu.media(id)).filter(Boolean), e = M.etapeDe(P, partie.courante), s = e && partie.etapes[e.id]?.etat;
  const moment = partie.fin ? 'fin' : s === 'epreuve' ? 'enigme' : s === 'aller' ? 'marche' : 'bonne';
  ambiance(moment, mus(moment).length ? mus(moment) : moment === 'bonne' ? mus('marche') : []);
}

/* En répétition, le guide occupe tout l'écran : les flèches l'accompagnent */
addEventListener('rallye-guide', (e) => { if (!jeu?.carte) return; e.target.classList.add('simulee'); $('.plein-pied', e.target)?.prepend(jeu.carte.croix()); });

/* ---------- Ce qui arrive pendant la partie ---------- */
function arriverA(id, methode) {
  M.arriver(jeu.partie, id, methode);
  jingle('arrivee');
  vibrer([60, 40, 120]);
  jeu.onglet = 'etape';
  evenement('arrivee');
  dessiner();
}
function gagner(e, silencieux) {
  if (!silencieux) jeu.vientDeGagner = e.id;
  jeu.sauver();
  evenement('etape');
  dessiner();
}
function offrir(e) {
  const s = M.etatEtape(jeu.partie, e.id);
  s.erreurs = 0;
  s.indices = 0;
  for (const m of e.repondre) M.repondreJuste(jeu.P, jeu.partie, e.id, m.id, {});
  if (!jeu.finie(e.id)) M.terminer(jeu.P, jeu.partie, e.id, 'faite');
  jeu.onglet = 'etape';
  gagner(e);
}
function allerA(id) {
  jeu.partie.fin = null;
  if (jeu.finie(id)) { const s = jeu.partie.etapes[id]; Object.assign(s, { etat: 'nouvelle', reponses: {}, donnees: {}, points: 0 }); }
  M.ouvrir(jeu.P, jeu.partie, id);
  guetterSurprises();
  jeu.suivi.veiller();
  jeu.onglet = 'etape';
  jeu.sauver();
  evenement('etape');
  dessiner();
}
function ajuster(n, motif, direct) {
  jeu.partie.ajustements.push({ points: n, motif, t: Date.now(), ...(direct ? { d: 1 } : {}) });
  jeu.sauver();
  evenement('points');
  entete();
  message(t('{n} de l’organisateur', { n: `${n > 0 ? '+' : ''}${tn(n, '{n} point', '{n} points')}` }), { type: n > 0 ? 'succes' : 'info' });
}
function terminer(direct) {
  const { P, partie } = jeu;
  jeu.onglet = 'etape';
  if (!direct && M.enigmeFinale(P) && !partie.finale?.fait) { partie.finale ||= { erreurs: 0, donnees: {} }; jeu.sauver(); return dessiner(); }
  partie.fin = Date.now();
  jeu.vientDeFinir = true;
  jeu.suivi.finir();
  jeu.finGuet?.();
  jeu.gps.veiller();
  jeu.sauver();
  evenement('fin');
  dessiner();
}
async function codeSecours(e) {
  const c = await demander(t('Le code de l’étape, donné par l’organisateur'), { titre: t('Code de secours'), mode: 'numeric', max: 8, ok: t('Débloquer') });
  if (!c) return;
  if (c === e.secours || c === jeu.P.options.codeOrga) { jeu.onglet = 'etape'; arriverA(e.id, 'secours'); } else message(t('Ce n’est pas le bon code.'), { type: 'erreur' });
}
/* Un QR d'étape lu hors de l'écran prévu */
function recevoirCode(code) {
  const { P, partie } = jeu, courante = M.etapeDe(P, partie.courante);
  const e = P.etapes.find((x) => x.code === code || x.repondre.some((m) => m.type === 'qr' && m.code === code));
  jeu.codeRecu = null;
  if (!e || partie.fin) return dessiner();
  if (courante?.id === e.id || (P.options.ordre === 'libre' && !jeu.finie(e.id))) {
    if (courante?.id !== e.id) M.ouvrir(P, partie, e.id);
    jeu.codeRecu = code;
    jeu.onglet = 'etape';
    return dessiner();
  }
  dessiner();
  return message(jeu.finie(e.id) ? t('Cette étape est déjà faite.') : t('Ce QR est celui d’une autre étape. Continuez vers la vôtre.'), { duree: 5000 });
}

/* ---------- Direct : scores envoyés, commandes reçues ---------- */
async function brancherDirect() {
  const { P } = jeu, moi = jeu;
  jeu.direct?.fermer();
  jeu.direct = null;
  if (!jeu.pub || jeu.discret || !(P.options.direct || partage(jeu) || (P.options.photos === 'organisateur' && P.options.envoi !== 'drive')) || P.fiche.public) return;
  try {
    const m = await import('../services/direct.js');
    const d = await m.ouvrirDirect({ id: P.id, cle: jeu.pub.cle, depuis: Math.floor(Math.max(jeu.partie.debut, Date.now() - 6 * 3600000) / 1000), surMessage: (x) => jeu === moi && recevoirCommande(x) });
    if (jeu !== moi || !mene()) return d.fermer();
    jeu.direct = d;
    evenement('ici');
    jeu.suivi.battre();
    jeu.album.vider();
    renvoyerPreuves();
  } catch (e) { console.warn('Direct indisponible', e); }
}
let enAttente = null, dernierEnvoi = 0, presse = false;
/* Au plus un message toutes les 12 secondes : le dernier état remplace les précédents, sauf une alerte sur le point de partir */
function evenement(quoi) {
  jeu.garder();
  if (jeu.discret || !jeu.direct || !jeu.P.options.direct) return;
  const urgent = ['depart', 'fin', 'impossible'].includes(quoi), delai = urgent ? 0 : Math.max(800, 12000 - (Date.now() - dernierEnvoi));
  if (presse && !urgent) return; // l'alerte part à l'instant, avec l'état du moment
  clearTimeout(enAttente);
  presse = urgent;
  enAttente = setTimeout(() => { presse = false; direEtat(quoi); }, delai);
}
/* Sans réseau, le dernier état attend : il repartira au retour du signal */
let aRedire = null;
async function direEtat(quoi) {
  if (!jeu?.partie || !jeu.direct) return;
  dernierEnvoi = Date.now();
  aRedire = quoi;
  try {
    await jeu.direct.publier({ t: 'e', a: quoi, r: M.resultat(jeu.P, jeu.partie), x: jeu.P.etapes.findIndex((e) => e.id === jeu.partie.courante) });
    if (aRedire === quoi) aRedire = null;
  } catch { /* on réessaiera */ }
}
/* Tout ce qui n'a pas pu partir : photos, textes, dernier score */
function rattraper() {
  if (!jeu?.partie || !mene() || navigator.onLine === false) return;
  jeu.album?.vider();
  renvoyerPreuves();
  if (aRedire) direEtat(aRedire);
}
/* Une photo, un dessin ou un texte à garder pour l'organisateur */
function preuve(x) {
  const p = { id: `${x.ref}.${jeu.partie.preuves.length}`, ...x, date: Date.now(), envoyee: false };
  jeu.partie.preuves = jeu.partie.preuves.filter((y) => y.ref !== x.ref || y.o !== x.o || y.type !== x.type);
  jeu.partie.preuves.push(p);
  jeu.garder();
  if (x.photos.length) jeu.album.confirmer(x.photos, { legende: x.texte, validation: x.validation });
  renvoyerPreuves();
}
function renvoyerPreuves() {
  if (!jeu?.direct || jeu.P.options.photos !== 'organisateur' && !jeu.P.options.direct) return;
  for (const p of jeu.partie.preuves) {
    if (p.envoyee || (!p.texte && !p.photos.length)) continue;
    p.envoyee = true;
    jeu.direct.publier({ t: 'x', i: jeu.partie.id, n: jeu.partie.equipe.nom, c: jeu.partie.equipe.couleur, o: p.o, ref: p.ref, ty: p.type, v: p.validation, x: p.texte.slice(0, 500), ph: jeu.P.options.photos === 'organisateur' ? p.photos : [], q: p.nom, rb: p.rebus ? 1 : 0 }).then(() => jeu?.garder(), () => { p.envoyee = false; });
  }
}
const traitees = new Set();
function recevoirCommande(m) {
  const { P, partie } = jeu;
  if (m.t !== 'c' || String(m.o) !== P.options.codeOrga || (m.i !== '*' && m.i !== partie.id)) return;
  const cle = m.id || JSON.stringify(m);
  if (traitees.has(cle) || (partie.commandes ||= []).includes(cle)) return;
  traitees.add(cle);
  partie.commandes.push(cle);
  const e = M.etapeDe(P, partie.courante), enCours = e && !jeu.finie(e.id);
  if (m.a === 'message') { jingle('alerte'); vibrer([120, 80, 120]); dialogue({ titre: t('Message de l’organisateur'), corps: h('p', { class: 'grand-texte' }, String(m.x || '').slice(0, 400)), boutons: [{ texte: t('Compris'), valeur: null }] }); }
  else if (m.a === 'debloquer') { if (enCours && partie.etapes[e.id].etat === 'aller') arriverA(e.id, 'orga'); }
  else if (m.a === 'passer') { if (enCours) { M.terminer(P, partie, e.id, 'passee'); jeu.onglet = 'etape'; gagner(e, true); } }
  else if (m.a === 'aller') { if (M.etapeDe(P, m.e)) allerA(m.e); }
  else if (m.a === 'points') ajuster(Math.round(+m.p) || 0, String(m.m || 'organisateur'), true);
  else if (m.a === 'terminer') { if (!partie.fin) terminer(true); }
  else if (m.a === 'vote') voter(m);
  else if (m.a === 'finvote') $('dialog.vote')?.remove();
  jeu.garder();
}
/* Voter depuis le téléphone, sans pouvoir voter pour soi */
function voter(m) {
  if (jeu.partie.votes?.[m.v] || Date.now() - (+m.d || 0) > 30 * 60000) return;
  jingle('alerte');
  $('dialog.vote')?.remove();
  dialogue({ titre: String(m.x || t('Votez !')).slice(0, 80), classe: 'vote', boutons: [], corps: (fermer) => h('div', { class: 'choix-vote' }, h('p', { class: 'aide' }, t('Regardez l’écran, puis choisissez. Impossible de voter pour sa propre équipe.')), (m.l || []).slice(0, 12).map((c, i) => h('button', { type: 'button', class: 'btn secondaire', disabled: c.i === jeu.partie.id, onclick: () => { (jeu.partie.votes ||= {})[m.v] = i + 1; jeu.garder(); jeu.direct?.publier({ t: 'v', i: jeu.partie.id, v: m.v, c: i }).catch(() => {}); fermer(null); message(t('Vote enregistré.'), { type: 'succes' }); } }, h('b', String.fromCharCode(65 + i)), c.x && h('span', String(c.x).slice(0, 90))))) });
}

/* ---------- Mise à jour du parcours, heure limite ---------- */
let verif = 0;
async function verifierVersion() {
  if (!jeu?.partie || !mene() || jeu.partie.fin || !jeu.source.p || Date.now() - verif < 60000) return;
  verif = Date.now();
  const moi = jeu, r = await chercherMiseAJour(jeu.source, jeu.brut.version_publiee || 0).catch(() => null);
  if (!r || jeu !== moi) return;
  jeu.brut = r.P;
  jeu.P = traduire(r.P, langueActive());
  Object.assign(jeu.medias, r.medias);
  jeu.carte?.fermer();
  jeu.carte = null;
  jeu.dehors = aDesLieux(jeu.P);
  guetterSurprises();
  jeu.suivi.veiller();
  M.mettreAJour(jeu.P, jeu.partie);
  jeu.album = albumDe(jeu);
  if (!jeu.partie.courante) M.commencer(jeu.P, jeu.partie);
  jeu.sauver();
  dessiner({ haut: false });
  message(t('L’organisateur a corrigé le rallye. Votre progression est gardée.'), { type: 'succes', duree: 5000 });
}
let alerte = null;
function heureLimite() {
  const r = jeu?.partie && M.minutesRestantes(jeu.P, jeu.partie), rv = jeu?.P.options.rendezVous?.texte;
  $('.heure', page)?.remove();
  if (r == null || r > 15) return;
  $('.entete', page)?.append(h('div', { class: ['heure', r <= 0 && 'depassee'] }, icone('clock', 20), h('span', r > 0 ? t('Encore {n} min avant le retour{lieu}.', { n: r, lieu: rv ? ` (${rv})` : '' }) : t('C’est l’heure : rentrez au point de rendez-vous{lieu}.', { lieu: rv ? ` (${rv})` : '' }))));
  if (r <= 0 && alerte !== jeu.partie.id) { alerte = jeu.partie.id; jingle('alerte'); vibrer([200, 100, 200]); }
}
surMuet(() => entete());

/* Pour les essais automatiques et le dépannage, dans la console : __rallye */
Object.defineProperty(window, '__rallye', { get: () => jeu, configurable: true });

/* Le rôle de chacun, qui tourne à chaque étape */
function rolesDuMoment() {
  const n = jeu.partie.membres || 0, k = jeu.partie.ordre.indexOf(jeu.partie.courante);
  if (!jeu.P.options.roles || n < 2) return null;
  return h('details', { class: 'roles' }, h('summary', icone('users', 18), t('Les rôles pour cette étape')), h('ul', Array.from({ length: Math.min(n, M.ROLES.length) }, (_, j) => { const [r, x] = M.roleDe(j, k); return h('li', h('b', t('Joueur {n}', { n: j + 1 })), `${dp()}${t(r)}, ${t(x)}`); })));
}

demarrer(); // en dernier : tout ce qui précède doit être prêt
