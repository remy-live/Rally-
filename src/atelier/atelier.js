/* L'Atelier : la liste des rallyes, puis l'éditeur (étapes, carte, quêtes, fin, réglages), sur téléphone comme sur ordinateur. */
import { h, $, icone, bouton, message, menu, dialogue, confirmer, surveillerErreurs, identifiant, attendre } from '../noyau/dom.js';
import { lireTout, lire, proteger, enMemoire, local } from '../noyau/stockage.js';
import { REGLAGES, nouvelleEtape, nouvelleSurprise, situerEtape } from '../noyau/format.js';
import { logo, repere } from '../noyau/dessins.js';
import { quand, poidsTexte } from '../noyau/texte.js';
import { estTelephone, estIphone, estInstallee, lireFragment, adressesParcours } from '../noyau/liens.js';
import { depaqueter } from '../noyau/paquet.js';
import { dernierePosition } from '../noyau/position.js';
import { garderHorsLigne } from '../noyau/version.js';
import { EPREUVES } from '../epreuves/catalogue.js';
import { retourGoogle } from '../services/drive.js';
import { situer, resume } from '../services/lieux.js';
import { telechargerDepuis } from '../jeu/chargement.js';
import { ouvrirProjet, creerProjet, supprimerProjet, dupliquerProjet, menageMedias } from './projet.js';
import { choixCreation, FACONS } from './nouveau.js';
import { proposerRallye } from './proposer.js';
import { ficheEtape } from './fiche.js';
import { rubriqueQuetes, rubriqueFin, rubriqueReglages } from './rubriques.js';
import { rubriqueStyle } from './style.js';
import { carteEditeur, choisirPoint } from './carte.js';
import { sansPlace } from './pose.js';
import { reconnaissance } from './reconnaissance.js';
import { modeTerrain, trier, garderTrace } from './terrain.js';
import { ouvrirBanque, rangerEtape } from './banque.js';
import { importerFichierRallye, adopter, placerQuiz, collerDansRallye, ouvrirQuizDansRallye } from './importer.js';
import { importerFichier, choisirFichiers, vignette } from './medias.js';
import { relire, publier, partager, exporterFichier, modifieDepuis, empreinte } from './publier.js';
import { chargerCompte, ouvrirComptes, etatSynchro, surSynchro, lancerSynchro, synchroBientot, compteGithub } from './comptes.js';
import { rangement } from './formulaire.js';
import config from '../../config.js';

const page = $('#app');
let A = null, finPage = null;

surveillerErreurs();
garderHorsLigne({ occupe: () => !!A?.projet, liste: 'atelier' });
addEventListener('hashchange', () => { const f = lireFragment(); if (f.c || f.id !== undefined || location.hash === '') demarrer(); });

async function demarrer() {
  const google = retourGoogle(), f = lireFragment();
  await A?.projet?.fermer();
  finPage?.();
  finPage = null;
  A = null;
  await chargerCompte();
  if (f.c && (f.p || f.g)) return recevoirCopie(f);
  if (f.id && (await lire('brouillons', f.id))) return ouvrirEditeur(f.id);
  await listeRallyes();
  menageMedias().catch(() => {});
  if (google) message('Google est connecté.', { type: 'succes' });
  rafraichir();
}
/* Ce qui a changé sur les autres appareils arrive à l'ouverture, et en revenant sur la page */
const rafraichir = () => lancerSynchro().then((b) => b && (b.recus || b.supprimes || b.conflits.length) && !A && listeRallyes());
let partiLe = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) partiLe = Date.now(); else if (Date.now() - partiLe > 30000) rafraichir(); });
const aller = (id) => { location.hash = id ? `#id=${id}` : ''; };

/* ---------- La liste des rallyes ---------- */
async function listeRallyes() {
  document.title = `Atelier · ${config.nom}`;
  const l = (await lireTout('brouillons')).sort((a, b) => b.maj - a.maj), s = etatSynchro();
  const compte = h('button', { type: 'button', class: 'btn secondaire petit', onclick: () => ouvrirComptes(() => listeRallyes()).then(() => listeRallyes()) }, icone({ aucun: 'cloud-off', expire: 'cloud-off', marche: 'refresh-cw', echec: 'triangle-alert' }[s.etat] || 'cloud-check', 18), h('span', s.etat === 'aucun' ? (compteGithub() ? 'Compte' : 'Se connecter') : s.etat === 'expire' ? 'Reconnecter' : 'Compte'));
  page.className = 'page-liste';
  page.replaceChildren(h('header', { class: 'barre' }, h('a', { class: 'marque', href: './' }, logo(34), 'Atelier'), compte),
    h('main', { class: 'liste' },
      h('div', { class: 'liste-tete' }, h('h1', l.length ? 'Mes rallyes' : 'Votre premier rallye')),
      !l.length && choixCreation({ creer, proposer }),
      h('div', { class: 'rang' }, l.length > 0 && bouton('Nouveau rallye', { icone: 'plus', onclick: nouveau }), bouton('Ouvrir un fichier', { icone: 'folder-open', classe: 'secondaire', onclick: () => importerFichierRallye(async (id, quiz) => { aller(id); if (quiz) { for (let i = 0; i < 60 && A?.projet?.id !== id; i++) await attendre(50); if (A?.projet?.id === id) placerQuiz(A, quiz); } }) })),
      l.length > 0 && h('ul', { class: 'rallyes' }, l.map(carteRallye)),
      s.etat === 'aucun' && l.length > 0 && h('p', { class: 'note' }, icone('cloud-off', 20), h('span', 'Vos rallyes ne sont que dans cet appareil. ', h('button', { type: 'button', class: 'lien', onclick: () => ouvrirComptes(() => listeRallyes()) }, 'Les retrouver partout'))),
      estIphone() && !estInstallee() && l.length > 0 && h('p', { class: 'note' }, icone('smartphone', 20), 'Sur iPhone, ajoutez l’Atelier à l’écran d’accueil (Partager, puis « Sur l’écran d’accueil ») : Safari peut effacer les données d’un site oublié pendant une semaine.'),
      enMemoire && h('p', { class: 'note' }, icone('triangle-alert', 20), 'Ce navigateur refuse de garder des données (navigation privée ?). Rien ne sera conservé.')));
}
function carteRallye(b) {
  const P = b.parcours, im = P.image || P.etapes.find((e) => e.photo)?.photo, img = h('img', { alt: '', loading: 'lazy' });
  if (im) lire('medias', im).then((m) => { if (m) img.src = URL.createObjectURL(new Blob([m.donnees], { type: m.mime })); });
  return h('li', h('a', { href: `#id=${b.id}`, class: 'rallye' }, h('div', { class: 'rallye-image' }, im ? img : logo(54)), h('div', { class: 'rallye-texte' }, h('b', P.titre || 'Sans titre'), h('small', `${P.etapes.length} étape${P.etapes.length > 1 ? 's' : ''} · ${REGLAGES[P.reglage]?.nom || ''} · ${quand(b.maj)}`), P.publication ? h('span', { class: `pastille ${modifieDepuis(P) ? '' : 'ok'}` }, icone('globe', 14), modifieDepuis(P) ? 'En ligne, modifié depuis' : 'En ligne') : h('span', { class: 'pastille' }, 'Brouillon'))),
    bouton('', { icone: 'ellipsis-vertical', classe: 'rond discret', titre: `Actions pour ${P.titre || 'ce rallye'}`, onclick: () => menu(P.titre || 'Sans titre', [
      { icone: 'pencil', texte: 'Ouvrir', faire: () => aller(b.id) },
      { icone: 'copy', texte: 'Dupliquer', faire: async () => { await dupliquerProjet(b.id); listeRallyes(); } },
      { icone: 'file-down', texte: 'Enregistrer en fichier', aide: 'Une copie de secours, à garder ou à envoyer', faire: async () => { const p = await ouvrirProjet(b.id); await exporterFichier({ projet: p }); } },
      { icone: 'trash-2', texte: 'Supprimer', danger: true, faire: async () => { if (await confirmer(P.publication ? 'Le brouillon sera supprimé de tous vos appareils. Le rallye publié restera en ligne : retirez-le d’abord du site si vous n’en voulez plus.' : 'Le brouillon et ses photos seront supprimés, sur tous vos appareils.', { titre: `Supprimer « ${P.titre || 'Sans titre'} » ?`, ok: 'Supprimer', danger: true })) { await supprimerProjet(b.id); listeRallyes(); lancerSynchro(); } } },
    ]) }));
}
/* Une promenade composée toute seule, autour d'un point */
async function proposer(pour) {
  const P = await proposerRallye({ publicVise: { fete: 'amis', classe: 'classe', balade: 'famille' }[pour] });
  if (!P) return;
  await creer(P);
  message('Voilà une base. Il reste à la faire à pied : chaque étape dit quoi vérifier.', { type: 'succes', duree: 6500 });
}
const nouveau = () => dialogue({ titre: 'Nouveau rallye', large: true, boutons: [], corps: (fermer) => choixCreation({ creer, proposer, avant: () => fermer() }) });
/* facon : ce qu'on fait dès l'ouverture (dessiner sur la carte, sortir marcher…) */
let debut = null;
async function creer(P, facon = '') { P.auteur = local.lire('auteur') || ''; const id = await creerProjet(P); proteger(); debut = { id, facon }; aller(id); }

/* Un lien « Copier » : on vérifie le code, puis tout devient un nouveau brouillon */
async function recevoirCopie(f) {
  page.className = 'page-liste';
  page.replaceChildren(h('div', { class: 'attente-copie' }, logo(70), h('div', { class: 'chargement' }), h('p', 'Copie du rallye…')));
  try {
    const r = await depaqueter(await telechargerDepuis(adressesParcours(f)), f.k);
    if (r.extra?.copie !== (await empreinte(f.c))) throw new Error('Ce lien ne permet pas de copier le rallye.');
    const id = await adopter(r, { titre: r.parcours.titre });
    history.replaceState(null, '', `#id=${id}`);
    await ouvrirEditeur(id);
    message('Copie prête : elle est à vous, l’original ne changera pas.', { type: 'succes', duree: 5000 });
  } catch (e) {
    history.replaceState(null, '', location.pathname);
    await listeRallyes();
    dialogue({ titre: 'La copie a échoué', corps: h('p', e.message === 'cle' ? 'Ce lien est incomplet : la fin a été coupée.' : e.message) });
  }
}

/* ---------- L'éditeur ---------- */
const RUBRIQUES = [['etapes', 'flag', 'Étapes'], ['carte', 'map', 'Carte'], ['quetes', 'sparkles', 'Quêtes'], ['fin', 'trophy', 'Fin'], ['style', 'palette', 'Style'], ['reglages', 'settings', 'Réglages']];
const large = matchMedia('(min-width: 1000px)');
async function ouvrirEditeur(id) {
  const projet = await ouvrirProjet(id);
  if (!projet) return aller('');
  await projet.precharger();
  let carte = null, carteEnCours = null;
  A = {
    projet, vue: { section: 'etapes', etape: large.matches ? projet.P.etapes[0]?.id || null : null, quete: null },
    dessiner, ouvrirEtape, enleverEtape, ajouterEtape, poserEtape, versEtapes, nomsDeRue: new Map(), cadrerCarte: () => carte?.cadrer(),
    surPose: (oui) => corps.classList.toggle('pose', oui), // sur ordinateur, la carte prend alors toute la place
    ajouterSurprise, ouvrirSurprise, tester, allerAuProbleme, accepterDepot,
    deplacerSurprise(sid, p) { projet.changer((P) => { const s = P.surprises.find((x) => x.id === sid); s.position = { ...p, rayon: s.position?.rayon || 30 }; }); dessiner(); message('Surprise déplacée.', { type: 'succes', duree: 1800 }); },
    banque: (e) => ouvrirBanque(A, e), rangerDansBanque: rangerEtape,
    deplacer(eid, p) { projet.changer(() => situerEtape(projet.etape(eid), p)); dessiner(); message('Étape déplacée.', { type: 'succes', duree: 1800 }); },
    placer: (depart, titre) => choisirPoint({ depart, titre, centre: projet.P.etapes.map((e) => e.position).filter(Boolean).pop() || projet.P.options.rendezVous?.position || dernierePosition(), autres: projet.P.etapes.map((e, i) => e.position && { ...e.position, n: i + 1 }).filter(Boolean) }),
    terrain: () => terrain(),
    async positionDePhoto() { /* la position d'une photo importée est posée par accepterDepot et depuisPhotos */ },
  };
  const moi = A, corps = h('div', { class: 'editeur' }), nav = h('nav', { class: 'rubriques', 'aria-label': 'Rubriques' }), liste = h('section', { class: 'volet volet-liste', 'aria-label': 'Étapes' }), fiche = h('section', { class: 'volet volet-fiche' }), zoneCarte = h('section', { class: 'volet volet-carte', 'aria-label': 'Carte' });
  const titre = h('input', { class: 'titre-champ', maxlength: 120, value: projet.P.titre, placeholder: 'Titre du rallye', 'aria-label': 'Titre du rallye', oninput: () => projet.changer((P) => { P.titre = titre.value; }, 'P.titre') });
  const etat = h('span', { class: 'etat', role: 'status' }), bAnnuler = bouton('', { icone: 'undo-2', classe: 'rond discret', titre: 'Annuler (Ctrl Z)', onclick: () => projet.annuler() }), bRetablir = bouton('', { icone: 'redo-2', classe: 'rond discret bureau', titre: 'Rétablir (Ctrl Maj Z)', onclick: () => projet.retablir() });
  const bPublier = bouton('', { icone: 'send', classe: 'publier', onclick: () => (projet.P.publication ? partager(A) : publier(A)) });
  page.className = 'page-editeur';
  page.replaceChildren(h('header', { class: 'barre' }, h('a', { class: 'btn rond discret', href: '#', 'aria-label': 'Retour à mes rallyes' }, icone('chevron-left', 24)), titre, etat, bAnnuler, bRetablir, bouton('Tester', { icone: 'play', classe: 'secondaire bureau', onclick: () => tester() }), bPublier, bouton('', { icone: 'ellipsis-vertical', classe: 'rond discret', titre: 'Plus', onclick: plus })), corps);
  corps.append(liste, fiche, zoneCarte, nav);

  function plus() {
    menu('Plus', [
      { icone: 'play', texte: 'Tester le rallye', aide: 'Position simulée, rien n’est envoyé', faire: () => tester() },
      !large.matches && { icone: 'footprints', texte: 'Essayer sur place', aide: 'Avec le vrai GPS et les vrais QR, rien n’est envoyé', faire: () => tester(null, 'place') },
      { icone: 'list-checks', texte: 'Relire', aide: 'Oublis, étapes trop proches, durée, poids', faire: () => relire(A) },
      { icone: 'redo-2', texte: 'Rétablir', inactif: !projet.peutRetablir(), faire: () => projet.retablir() },
      { icone: 'upload', texte: projet.P.publication ? 'Republier' : 'Publier', faire: () => publier(A) },
      projet.P.publication && { icone: 'share-2', texte: 'Partager les liens', faire: () => partager(A) },
      { icone: 'printer', texte: 'Imprimer', aide: 'QR, affiche, fiche organisateur, version papier', faire: async () => { await projet.sauver(); location.href = `imprimer.html#id=${projet.id}`; } },
      { icone: 'file-down', texte: 'Enregistrer en fichier', aide: poidsTexte(projet.poids()), faire: () => exporterFichier(A) },
      { icone: 'refresh-cw', texte: 'Compte et synchronisation', faire: () => ouvrirComptes(majEtat) },
    ].filter(Boolean));
  }

  /* État de l'enregistrement et de la synchro */
  function majEtat(quoi) {
    const s = etatSynchro();
    const [ico, t] = quoi === 'plein' ? ['triangle-alert', 'Mémoire pleine'] : quoi === 'echec' ? ['triangle-alert', 'Pas enregistré'] : projet.change ? ['circle-dot', 'Enregistrement…'] : s.etat === 'marche' ? ['refresh-cw', 'Synchronisation…'] : s.etat === 'aucun' ? ['check', 'Enregistré ici'] : s.etat === 'expire' ? ['cloud-off', 'Google à reconnecter'] : s.etat === 'echec' ? ['cloud-off', 'Synchro en attente'] : ['cloud-check', 'Enregistré'];
    etat.replaceChildren(icone(ico, 18), h('span', t));
    etat.title = t;
    bAnnuler.disabled = !projet.peutAnnuler();
    bRetablir.disabled = !projet.peutRetablir();
    const pub = projet.P.publication;
    bPublier.setAttribute('aria-label', pub ? 'Partager' : 'Publier');
    bPublier.replaceChildren(icone(pub ? 'share-2' : 'send', 20), h('span', pub ? 'Partager' : 'Publier'));
    bPublier.classList.toggle('a-republier', modifieDepuis(projet.P));
    if (quoi === 'plein') message('La mémoire de l’appareil est pleine : supprimez un vieux rallye, ou allégez les vidéos.', { type: 'erreur', duree: 7000 });
  }

  /* ---------- La liste des étapes ---------- */
  function dessinerListe() {
    const P = projet.P, ol = h('ol', { class: 'etapes' }, P.etapes.map((e, i) => {
      const alerte = sansPlace(e);
      return h('li', { class: [A.vue.etape === e.id && 'ouverte', e.secrete && 'secrete'], dataset: { id: e.id } }, h('span', { class: 'poignee', 'aria-hidden': 'true' }, icone('grip-vertical', 18)), h('button', { type: 'button', onclick: () => ouvrirEtape(e.id) }, repere(i + 1, 36), e.photo ? h('span', { class: 'mini' }, vignette(projet, e.photo)) : h('span', { class: 'mini' }, icone('image', 20)), h('span', { class: 'etape-nom' }, h('b', e.nom || 'Sans nom'), h('small', e.repondre.length ? e.repondre.map((m) => EPREUVES[m.type]?.nom).join(e.enchainer ? ' + ' : ' ou ') : 'Pas d’épreuve')), alerte ? icone('map-pin-off', 18, 'alerte') : e.averifier && icone('eye', 18, 'alerte voir')));
    }));
    const aVoir = P.etapes.filter((e) => e.averifier).length;
    rangement(ol, (de, vers) => { projet.changer((p) => p.etapes.splice(vers, 0, p.etapes.splice(de, 1)[0])); dessiner(); });
    liste.replaceChildren(h('div', { class: 'volet-tete' }, h('h2', `${P.etapes.length || 'Aucune'} étape${P.etapes.length > 1 ? 's' : ''}`), bouton('Ajouter', { icone: 'plus', classe: 'petit', onclick: menuAjouter })),
      estTelephone() && P.etapes.length && dehors() && !aVoir ? h('button', { type: 'button', class: 'terrain-bouton', onclick: terrain }, icone('footprints', 28), h('span', h('b', 'Sur le terrain'), h('small', 'Marchez, photographiez : chaque photo devient une étape'))) : '',
      aVoir ? h('button', { type: 'button', class: 'terrain-bouton reco-bouton', onclick: () => reconnaissance(A) }, icone('eye', 28), h('span', h('b', 'Faire la reconnaissance'), h('small', `${aVoir} étape${aVoir > 1 ? 's' : ''} que personne n’a encore vue${aVoir > 1 ? 's' : ''}. Allez-y une fois avant les joueurs.`))) : '',
      P.etapes.length ? ol : premieres(),
      P.etapes.length ? h('div', { class: 'rang sans-bureau' }, bouton('Tester', { icone: 'play', classe: 'secondaire', onclick: () => tester() }), bouton(P.publication ? 'Partager' : 'Publier', { icone: P.publication ? 'share-2' : 'send', onclick: () => bPublier.click() })) : '',
      P.corbeille.length ? h('button', { type: 'button', class: 'lien', onclick: corbeille }, `Corbeille (${P.corbeille.length})`) : '');
  }
  /* Le GPS sert-il dans ce rallye ? Sans lui, inutile d'envoyer vers la carte */
  const dehors = () => projet.P.options.deblocage.position || projet.P.etapes.some((e) => e.position);
  /* Un parcours vide : les façons de le remplir, en grand */
  function premieres() {
    const gros = (k, faire, premier) => h('button', { type: 'button', class: ['voie', premier && 'premiere'], dataset: { voie: k }, onclick: faire }, icone(FACONS[k].icone, 30), h('span', h('b', k === 'carte' ? 'Dessiner le parcours sur la carte' : 'Le créer en marchant'), h('small', FACONS[k].aide)), icone('chevron-right', 22));
    return h('div', { class: 'premieres' }, dehors()
      ? h('div', { class: 'voies' }, gros('carte', dessinerParcours, true), gros('terrain', terrain))
      : h('p', { class: 'aide' }, 'Ici, pas de carte : chaque étape s’ouvre avec un QR à cacher sur place. Créez vos étapes l’une après l’autre, l’Atelier imprimera les QR.'),
    h('div', { class: 'rang' }, bouton(dehors() ? 'Autrement' : 'Ajouter une étape', { icone: 'plus', classe: dehors() ? 'secondaire' : '', onclick: dehors() ? menuAjouter : () => ajouterEtape({}) }), !dehors() && bouton('Depuis la banque', { icone: 'library', classe: 'secondaire', onclick: () => ouvrirBanque(A) })),
    h('p', { class: 'aide' }, 'Vous avez déjà des photos ? ', h('button', { type: 'button', class: 'lien', onclick: async () => depuisPhotos(await choisirFichiers({ accept: 'image/*,.heic', multiple: true })) }, 'Choisissez-les'), ' : elles se placent toutes seules si elles contiennent leur position.'));
  }
  /* La carte, prête à recevoir les étapes l'une après l'autre */
  async function dessinerParcours() {
    A.vue.section = large.matches ? 'etapes' : 'carte';
    A.vue.etape = null;
    dessiner();
    if (!large.matches) scrollTo(0, 0);
    await dessinerCarte();
    if (A === moi) carte?.poser(true);
  }
  function versEtapes() { A.vue.section = 'etapes'; A.vue.etape = large.matches ? projet.P.etapes[0]?.id || null : null; dessiner(); scrollTo(0, 0); }
  function menuAjouter() {
    menu('Ajouter une étape', [
      { icone: 'map-pin-plus', texte: 'Sur la carte', aide: 'Touchez les endroits l’un après l’autre', faire: dessinerParcours },
      { icone: 'footprints', texte: 'En marchant', aide: 'Photo et position, l’une après l’autre', faire: terrain },
      { icone: 'images', texte: 'Depuis des photos', aide: 'Placées seules si elles contiennent leur position', faire: async () => depuisPhotos(await choisirFichiers({ accept: 'image/*,.heic', multiple: true })) },
      { icone: 'plus', texte: 'Une étape vide', aide: 'Sans lieu, à compléter', faire: () => ajouterEtape(projet.P.options.deblocage.position ? { deblocage: { position: false, qr: false, mot: false } } : {}) },
      { icone: 'library', texte: 'Depuis la banque d’énigmes', aide: 'Par type de lieu, ou à jouer partout', faire: () => ouvrirBanque(A) },
      { icone: 'table', texte: 'Coller une liste de questions', faire: () => collerDansRallye(A) },
      { icone: 'file-up', texte: 'Depuis un quiz', aide: 'Un quiz exporté, en .json ou .zip', faire: () => ouvrirQuizDansRallye(A) },
    ]);
  }
  async function terrain() { const { ids, points } = await modeTerrain(A); if (ids.length) { dessiner(); await trier(A, ids); } if (points.length) await garderTrace(A, points); dessiner(); }
  /* Chaque photo devient une étape, dans l'ordre où elles ont été prises */
  async function depuisPhotos(fichiers, { apres = null } = {}) {
    if (!fichiers.length) return;
    if (fichiers.length > 3) message(`${fichiers.length} photos à préparer…`);
    const r = [];
    for (const f of fichiers) { const x = await importerFichier(projet, f); if (x?.type === 'image') r.push(x); }
    if (!r.length) return;
    r.sort((a, b) => (a.date || 0) - (b.date || 0));
    const neuves = r.map((x) => nouvelleEtape(projet.P, { photo: x.id, position: x.position ? { ...x.position, rayon: 25, ...(x.precision ? { precision: Math.round(x.precision) } : {}) } : null }));
    projet.changer((P) => P.etapes.splice(apres == null ? P.etapes.length : apres, 0, ...neuves));
    ouvrirEtape(neuves[0].id);
    const n = r.filter((x) => x.position).length;
    message(n ? `${neuves.length} étape${neuves.length > 1 ? 's' : ''} créée${neuves.length > 1 ? 's' : ''}, dont ${n} déjà placée${n > 1 ? 's' : ''}.` : `${neuves.length} étape${neuves.length > 1 ? 's' : ''} créée${neuves.length > 1 ? 's' : ''}. Ces photos ne contiennent pas leur position : placez-les sur la carte.`, { type: 'succes', duree: 5000 });
  }
  function corbeille() {
    dialogue({ titre: 'Corbeille', large: true, boutons: [{ texte: 'Vider', valeur: 'vider', classe: 'secondaire' }, { texte: 'Fermer', valeur: null }], corps: (fermer) => h('ul', { class: 'corbeille' }, projet.P.corbeille.map((e) => h('li', e.photo ? h('span', { class: 'mini' }, vignette(projet, e.photo)) : h('span', { class: 'mini' }, icone('flag', 20)), h('b', e.nom || 'Sans nom'), bouton('Remettre', { icone: 'archive-restore', classe: 'secondaire petit', onclick: () => { projet.changer((P) => { P.corbeille = P.corbeille.filter((x) => x.id !== e.id); P.etapes.push(e); }); fermer(null); ouvrirEtape(e.id); } })))) }).then((v) => { if (v === 'vider') { projet.changer((P) => { P.corbeille = []; }); dessiner(); } });
  }

  /* ---------- Actions sur les étapes ---------- */
  function ouvrirEtape(eid, { epreuve = false } = {}) {
    A.vue.etape = eid;
    A.vue.section = 'etapes';
    dessiner();
    fiche.scrollTop = 0;
    if (!large.matches) scrollTo(0, 0);
    const e = projet.etape(eid);
    carte?.poser(false); // une fiche ouverte : on ne pose plus d'étapes à la suite
    if (e?.position) carte?.montrer(e.position);
    if (epreuve) setTimeout(() => fiche.querySelectorAll('.section')[1]?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80);
  }
  function ajouterEtape(champs, { wiki } = {}) {
    let e;
    projet.changer((P) => { e = nouvelleEtape(P, champs); const k = P.etapes.findIndex((x) => x.id === A.vue.etape); P.etapes.splice(champs.position && k >= 0 && !P.etapes[k].position ? k : P.etapes.length, 0, e); });
    ouvrirEtape(e.id);
    // Un nom de lieu, et l'anecdote de l'article, à relire
    nommer(e);
    if (wiki) resume(wiki).then((r) => { const x = projet.etape(e.id); if (r && x && !x.explication && A === moi) { projet.noter(() => { x.explication = r.texte; x.note = `${x.note ? x.note + '\n' : ''}Texte tiré de Wikipédia (${r.url}), à réécrire avec vos mots.`; }); dessiner(); message('L’explication vient de Wikipédia : réécrivez-la avec vos mots.', { duree: 5000 }); } }).catch(() => {});
    return e.id;
  }
  function nommer(e) {
    if (e.position && !e.nom) situer(e.position).then((s) => { const x = projet.etape(e.id); if (s && x && !x.nom && A === moi) { projet.noter(() => { x.nom = s.nom || s.rue || ''; x.lieu = s.ville; }); moi.nomsDeRue.set(e.id, x.nom); if (A.vue.etape === e.id && A.vue.section === 'etapes') dessiner(); else { dessinerListe(); carte?.actualiser(); } } }).catch(() => {});
  }
  /* Depuis la carte, à la suite des autres et sans la quitter */
  function poserEtape(p, champs = {}, eid = null) {
    let e;
    if (eid) projet.changer(() => { e = situerEtape(projet.etape(eid), p); });
    else projet.changer((P) => { e = nouvelleEtape(P, { ...champs, lieu: champs.nom || '', position: { lat: p.lat, lon: p.lon, rayon: 25 } }); e.deblocage = { ...e.deblocage, position: true }; P.etapes.push(e); });
    dessinerListe();
    carte?.actualiser();
    nommer(e);
  }
  function ajouterSurprise(champs) { const s = nouvelleSurprise(champs); projet.changer((P) => P.surprises.push(s)); ouvrirSurprise(s.id); }
  function ouvrirSurprise(sid) {
    Object.assign(A.vue, { section: 'quetes', surprise: sid });
    dessiner();
    setTimeout(() => fiche.querySelector(`[data-surprise="${sid}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80);
  }
  function enleverEtape(eid) {
    const k = projet.P.etapes.findIndex((e) => e.id === eid);
    projet.changer((P) => { const [e] = P.etapes.splice(k, 1); P.corbeille.unshift(e); });
    A.vue.etape = large.matches ? projet.P.etapes[Math.min(k, projet.P.etapes.length - 1)]?.id || null : null;
    dessiner();
    message('Étape mise à la corbeille.', { action: 'Annuler', surAction: () => projet.annuler() });
  }
  function allerAuProbleme(x) { if (x.etape) ouvrirEtape(x.etape); else { A.vue.section = x.quete || x.surprise ? 'quetes' : x.section === 'etapes' ? 'etapes' : x.section; if (x.quete) A.vue.quete = x.quete; if (x.surprise) return ouvrirSurprise(x.surprise); dessiner(); } return undefined; }

  /* ---------- Répéter : la vraie page des joueurs, avec une position simulée ---------- */
  async function tester(eid, quoi) {
    if (!projet.P.etapes.length) return message('Ajoutez d’abord une étape.');
    await projet.sauver();
    const u = `index.html#essai=${projet.id}&neuf=1${eid ? `&etape=${eid}` : ''}${{ fin: '&apercu=fin', place: '&v=1' }[quoi] || ''}`;
    if (!large.matches) { sessionStorage.setItem('rallye.retour', location.hash); location.href = u; return undefined; }
    return dialogue({ titre: 'Répétition', classe: 'repetition', large: true, boutons: [], corps: () => { const f = h('iframe', { src: `${u}&t0=${identifiant(4)}`, title: 'Répétition du rallye', allow: 'camera; geolocation; autoplay; clipboard-write' }); return h('div', { class: 'telephone' }, f); } });
  }

  /* ---------- Glisser des fichiers ---------- */
  function accepterDepot(el, surFichier) {
    el.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); e.stopPropagation(); el.classList.add('depot'); } });
    el.addEventListener('dragleave', () => el.classList.remove('depot'));
    el.addEventListener('drop', async (e) => { el.classList.remove('depot'); const f = [...(e.dataTransfer?.files || [])]; if (!f.length) return; e.preventDefault(); e.stopPropagation(); for (const x of f) await surFichier(x); });
  }
  liste.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); liste.classList.add('depot'); } });
  liste.addEventListener('dragleave', (e) => { if (!liste.contains(e.relatedTarget)) liste.classList.remove('depot'); });
  liste.addEventListener('drop', (e) => { liste.classList.remove('depot'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) { e.preventDefault(); depuisPhotos(f); } });

  /* ---------- Dessiner ---------- */
  function dessiner() {
    if (A !== moi) return;
    const v = A.vue, bureau = large.matches;
    if (v.etape && !projet.etape(v.etape)) v.etape = null;
    corps.dataset.section = v.section;
    corps.classList.toggle('fiche-ouverte', !!v.etape && v.section === 'etapes');
    if (document.activeElement !== titre) titre.value = projet.P.titre;
    nav.replaceChildren(...RUBRIQUES.filter(([k]) => k !== 'carte' || !bureau).map(([k, i, t]) => h('button', { type: 'button', class: v.section === k ? 'on' : '', 'aria-current': v.section === k ? 'page' : null, onclick: () => { if (v.section === k && k === 'etapes') v.etape = null; v.section = k; if (k !== 'etapes' || !bureau) scrollTo(0, 0); dessiner(); fiche.scrollTop = 0; } }, icone(i, 22), h('span', t))));
    dessinerListe();
    fiche.replaceChildren();
    if (v.section === 'quetes') fiche.append(rubriqueQuetes(A));
    else if (v.section === 'fin') fiche.append(rubriqueFin(A));
    else if (v.section === 'style') fiche.append(rubriqueStyle(A));
    else if (v.section === 'reglages') fiche.append(rubriqueReglages(A));
    else if (v.section === 'etapes' && v.etape) fiche.append(h('button', { type: 'button', class: 'lien retour-liste', onclick: () => { v.etape = null; dessiner(); scrollTo(0, 0); } }, icone('chevron-left', 18), 'Toutes les étapes'), ficheEtape(A, v.etape));
    else if (v.section === 'etapes') fiche.append(h('div', { class: 'vide' }, icone('flag', 44), h('h2', projet.P.etapes.length ? 'Choisissez une étape' : 'Par où commencer ?'), h('p', 'Touchez la carte à droite, cherchez un lieu, ou glissez des photos dans la liste de gauche.')));
    majEtat();
    dessinerCarte();
  }
  async function dessinerCarte() {
    const visible = large.matches || A.vue.section === 'carte';
    if (!visible) return;
    if (carte) { carte.actualiser(); requestAnimationFrame(() => carte?.redimensionner()); return; }
    carteEnCours ||= carteEditeur(A, zoneCarte).then((c) => { if (A !== moi) return c.fermer(); carte = c; }).catch((e) => { console.warn(e); zoneCarte.append(h('p', { class: 'vide' }, icone('map', 40), 'La carte ne peut pas s’afficher ici.')); });
    await carteEnCours;
  }

  projet.surChange((quoi) => {
    if (quoi === 'tout') dessiner();
    if (quoi === 'contenu') { clearTimeout(tListe); tListe = setTimeout(() => { if (A === moi) { dessinerListe(); carte?.actualiser(); } }, 250); local.ecrire('auteur', projet.P.auteur || null); }
    majEtat(quoi);
    if (quoi === 'deux') message('Ce rallye a aussi changé sur un autre appareil ou dans un autre onglet. L’autre version est à côté, dans votre liste.', { duree: 8000 });
    if (quoi === 'enregistre' || quoi === 'deux') synchroBientot();
  });
  /* Reçu d'un autre appareil. Une boîte ouverte travaille encore sur l'ancienne version : on attend qu'elle se ferme. */
  async function recevoir() {
    while (A === moi && document.querySelector('dialog[open]')) await attendre(500);
    if (A === moi && (await projet.recharger())) message('Mis à jour depuis votre autre appareil.', { type: 'succes' });
  }
  let tListe = null;
  const offSync = surSynchro((quoi, ids) => { if (quoi !== 'recu') majEtat(); else if (ids.includes(projet.id)) recevoir(); }), clavier = (e) => {
    if (!(e.ctrlKey || e.metaKey) || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); e.shiftKey ? projet.retablir() : projet.annuler(); } else if (k === 'y') { e.preventDefault(); projet.retablir(); } else if (k === 's') { e.preventDefault(); projet.sauver().then(() => { message('Enregistré.', { type: 'succes', duree: 1500 }); lancerSynchro(); }); }
  }, taille = () => { if (large.matches && !A.vue.etape && A.vue.section === 'carte') A.vue.section = 'etapes'; dessiner(); }, partir = () => { projet.sauver(); }, colle = (e) => {
    if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    const f = [...(e.clipboardData?.files || [])].filter((x) => /^image/.test(x.type));
    if (f.length) { e.preventDefault(); depuisPhotos(f); }
  };
  document.addEventListener('keydown', clavier);
  document.addEventListener('paste', colle);
  addEventListener('pagehide', partir);
  large.addEventListener('change', taille);
  finPage = () => { offSync(); document.removeEventListener('keydown', clavier); document.removeEventListener('paste', colle); removeEventListener('pagehide', partir); large.removeEventListener('change', taille); carte?.fermer(); synchroBientot.vite(); };
  document.title = `${projet.P.titre || 'Sans titre'} · Atelier`;
  dessiner();
  lancerSynchro();
  const facon = debut?.id === projet.id ? debut.facon : '';
  debut = null;
  if (facon === 'carte') dessinerParcours();
  else if (facon === 'terrain') terrain();
}

demarrer(); // en dernier : tout ce qui précède doit être prêt
