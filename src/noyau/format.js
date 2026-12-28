/* Le format d'un parcours : valeurs de départ, réglages « Fête / Classe / Balade », nettoyage de ce qui vient d'ailleurs. */
import { identifiant } from './dom.js';
import { motAuHasard, codeAuHasard } from './texte.js';
import { nettoyerTrace, traceJoueurs } from './trace.js';
import { POLICES } from '../../donnees/themes.js';

export const VERSION = 1;

/* ---------- Les trois réglages de départ ---------- */
export const REGLAGES = {
  fete: {
    nom: 'Fête', icone: 'party-popper', resume: 'Anniversaire, famille, amis. Équipes, défis photo, vote et podium.',
    options: { equipes: 'nom', nbEquipes: 6, roles: false, ordre: 'impose', points: true, photos: 'organisateur', direct: true, explications: 'apres', deblocage: { position: true, qr: true, mot: false } },
  },
  classe: {
    nom: 'Classe', icone: 'school', resume: 'Dans l’établissement, sur tablette, avec des QR et sans GPS. Départs décalés.',
    options: { equipes: 'numero', nbEquipes: 7, roles: true, ordre: 'rotation', points: true, photos: 'telephone', direct: false, explications: 'apres', deblocage: { position: false, qr: true, mot: true } },
  },
  balade: {
    nom: 'Balade', icone: 'trees', resume: 'Seul, en famille ou pour des visiteurs. Sans équipe ni chrono, à toute heure.',
    options: { equipes: 'aucune', nbEquipes: 1, roles: false, ordre: 'impose', points: true, photos: 'telephone', direct: false, explications: 'apres', deblocage: { position: true, qr: false, mot: false } },
  },
};

const OPTIONS = {
  equipes: 'nom', nbEquipes: 6, roles: false, ordre: 'impose', points: true, penaliteErreur: 2, plafondQuetes: 30, heureLimite: '',
  photos: 'organisateur', envoi: 'direct', urlEnvoi: '', cleEnvoi: '', direct: true, suivi: false, explications: 'apres', voix: false,
  telephone: '', organisateur: '', rendezVous: { texte: '', position: null }, codeOrga: '', contact: '', deblocage: { position: true, qr: true, mot: false },
};

export const MOMENTS = { arrivee: 'À l’arrivée', consigne: 'Dans la consigne', indice: 'Dans l’indice', reussite: 'À la réussite', explication: 'Dans l’explication', fin: 'Sur l’écran de fin' };
export const MUSIQUES = { depart: 'Au départ', marche: 'En chemin', enigme: 'Pendant l’épreuve', bonne: 'Bonne réponse', fin: 'À la fin' };
export const SECURITE = {
  route: 'Aucune route dangereuse à traverser, ou bien un adulte s’y trouve',
  eau: 'Pas de berge ni de bassin accessible aux petits sans surveillance',
  prive: 'Tout est sur la voie publique ou dans un lieu où on a le droit d’entrer',
  horaires: 'Les lieux sont ouverts à l’heure prévue, et il fera encore jour',
  acces: 'J’ai vérifié si une poussette ou un fauteuil peut passer',
};

/* ---------- L'habillage : les retouches de l'organisateur sur une ambiance ---------- */
const habillageVide = () => ({ accent: '', vif: '', police: '', fond: null, voile: 82, logo: null, symbole: '' });
function nettoyerHabillage(x) {
  const o = objet(x), couleur = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : ''), media = (m) => (/^[\w-]{1,40}$/.test(m || '') ? m : null);
  return { accent: couleur(o.accent), vif: couleur(o.vif), police: POLICES[o.police] ? o.police : '', fond: media(o.fond), voile: num(o.voile, 82, 55, 95), logo: media(o.logo), symbole: [...txt(o.symbole, 16)].slice(0, 8).join('') };
}

/* ---------- Valeurs de départ ---------- */
export function nouveauParcours(reglage = 'fete') {
  const r = REGLAGES[reglage] || REGLAGES.fete;
  return {
    format: 'rallye', version: VERSION, id: identifiant(10), titre: '', sousTitre: '', intro: '', auteur: '', image: null,
    reglage: REGLAGES[reglage] ? reglage : 'fete', theme: 'balise', habillage: habillageVide(), langue: 'fr', cree: Date.now(), modifie: Date.now(),
    options: { ...structuredClone(OPTIONS), ...structuredClone(r.options), codeOrga: codeAuHasard(4) },
    securite: {}, etapes: [], corbeille: [], quetes: [], surprises: [], personnages: [], musiques: {}, medias: {}, plan: null, trace: null, traductions: {},
    fin: { blocs: blocsFin(reglage), enigme: null },
    fiche: { public: false, lieu: '', duree: '', distance: '', difficulte: 'Facile', age: '', poussette: false, controle: '', resume: '' },
    publication: null,
  };
}
function blocsFin(reglage) {
  const b = [{ type: 'score' }, { type: 'texte', titre: 'Bravo !', texte: '' }];
  if (reglage === 'fete') b.push({ type: 'promenade' }, { type: 'souvenir' });
  if (reglage === 'balade') b.push({ type: 'promenade' }, { type: 'explications' }, { type: 'souvenir' }, { type: 'defi' });
  if (reglage === 'classe') b.push({ type: 'explications' });
  return b.map((x) => ({ id: identifiant(6), ...x }));
}

export function nouvelleEtape(P, champs = {}) {
  const mots = P ? P.etapes.map((e) => e.mot) : [];
  return {
    id: identifiant(6), nom: '', lieu: '', position: null, guidage: 'fleche', photo: null, recadrage: null, aller: '',
    deblocage: structuredClone(P?.options?.deblocage || OPTIONS.deblocage), genre: '', averifier: false, mot: motAuHasard(mots), code: identifiant(8), secours: codeAuHasard(4),
    medias: [], question: '', repondre: [], enchainer: false, indices: [], recompense: { indice: '', objet: null, morceau: '', lettre: '' },
    reussite: '', explication: '', passage: 5, scenario: null, secrete: false, note: '', noteVoix: null, ...champs,
  };
}
/* Donner son endroit à une étape. Si rien ne l'ouvrait encore, c'est d'être sur place qui l'ouvre. */
export function situerEtape(e, p, plus = {}) {
  if (!e.position && !e.deblocage.qr && !e.deblocage.mot) e.deblocage.position = true;
  e.position = { lat: p.lat, lon: p.lon, rayon: e.position?.rayon || 25, ...plus };
  return e;
}
/* Une anecdote, une photo ou un son qui s'ouvre quand on passe à côté : ni point, ni obligation */
export const nouvelleSurprise = (champs = {}) => ({ id: identifiant(6), nom: '', texte: '', position: null, image: null, son: null, lien: '', visible: false, ...champs });
export const nouveauMedia = (type, champs = {}) => ({ id: identifiant(6), type, media: null, moment: 'consigne', effet: 'aucun', debut: 0, fin: 0, texte: '', url: '', animation: 'coffre', auto: true, ...champs });

/* Nouveaux identifiants et codes (copie d'une étape, d'un modèle…) */
export function dupliquerEtape(P, e) {
  const n = structuredClone(e);
  return { ...n, id: identifiant(6), code: identifiant(8), secours: codeAuHasard(4), mot: motAuHasard(P.etapes.map((x) => x.mot)), nom: e.nom ? `${e.nom} (copie)` : '', repondre: n.repondre.map((r) => ({ ...r, id: identifiant(6), ...(r.code ? { code: identifiant(8) } : {}) })) };
}

/* ---------- Nettoyage : un fichier reçu ne doit jamais casser l'appli ---------- */
const txt = (v, max = 4000) => (v == null ? '' : String(v).slice(0, max));
const num = (v, d = 0, min = -Infinity, max = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const un = (v, liste, d) => (liste.includes(v) ? v : d);
const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const pos = (p) => (p && Number.isFinite(+p.lat) && Number.isFinite(+p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180
  ? { lat: +p.lat, lon: +p.lon, rayon: num(p.rayon, 25, 5, 500), ...(p.precision != null ? { precision: num(p.precision, 0, 0, 5000) } : {}) } : null);
const ident = (v, n = 6) => (/^[A-Za-z0-9_-]{1,40}$/.test(String(v || '')) ? String(v) : identifiant(n));

export function nettoyerEtape(e, P) {
  const d = nouvelleEtape(P);
  const x = objet(e);
  return {
    ...d, ...x,
    id: ident(x.id), nom: txt(x.nom, 120), lieu: txt(x.lieu, 160), position: pos(x.position), guidage: un(x.guidage, ['fleche', 'distance', 'aucun'], 'fleche'),
    photo: x.photo ? String(x.photo) : null, recadrage: x.recadrage ? { x: num(x.recadrage.x, 0, 0, 1), y: num(x.recadrage.y, 0, 0, 1), l: num(x.recadrage.l, 1, 0.02, 1), h: num(x.recadrage.h, 1, 0.02, 1) } : null,
    aller: txt(x.aller), deblocage: { position: !!objet(x.deblocage).position, qr: !!objet(x.deblocage).qr, mot: !!objet(x.deblocage).mot },
    mot: txt(x.mot, 40) || d.mot, code: ident(x.code, 8), secours: txt(x.secours, 8) || d.secours,
    medias: liste(x.medias).map((m) => ({ ...nouveauMedia('image'), ...m, id: ident(m.id), type: un(m.type, ['image', 'son', 'video', 'animation', 'lien', 'voix'], 'image'), moment: un(m.moment, Object.keys(MOMENTS), 'consigne'), debut: num(m.debut, 0, 0), fin: num(m.fin, 0, 0), texte: txt(m.texte), url: txt(m.url, 1000) })),
    question: txt(x.question), repondre: liste(x.repondre).filter((r) => typeof r.type === 'string').map((r) => ({ points: 10, ...r, id: ident(r.id) })), enchainer: !!x.enchainer,
    indices: liste(x.indices).map((i) => ({ texte: txt(i.texte), cout: num(i.cout, 2, 0, 100) })),
    recompense: { indice: txt(objet(x.recompense).indice), objet: objet(x.recompense).objet?.nom ? { emoji: txt(x.recompense.objet.emoji, 8) || '🎁', nom: txt(x.recompense.objet.nom, 40) } : null, morceau: txt(objet(x.recompense).morceau, 12), lettre: txt(objet(x.recompense).lettre, 2) },
    reussite: txt(x.reussite), explication: txt(x.explication), passage: num(x.passage, 5, 0, 1000), secrete: !!x.secrete, note: txt(x.note), genre: txt(x.genre, 20), averifier: !!x.averifier,
    scenario: x.scenario && typeof x.scenario === 'object' ? { personnage: txt(x.scenario.personnage, 40), replique: txt(x.scenario.replique), objetRequis: txt(x.scenario.objetRequis, 40), suiteReussie: txt(x.scenario.suiteReussie, 40), suiteRatee: txt(x.scenario.suiteRatee, 40), parChoix: objet(x.scenario.parChoix) } : null,
  };
}

export function nettoyer(brut) {
  const x = objet(brut);
  const d = nouveauParcours(x.reglage);
  const P = {
    ...d, ...x, format: 'rallye', version: VERSION, id: ident(x.id, 10), titre: txt(x.titre, 120), sousTitre: txt(x.sousTitre, 160), intro: txt(x.intro), auteur: txt(x.auteur, 80),
    reglage: REGLAGES[x.reglage] ? x.reglage : 'fete', theme: x.theme && typeof x.theme === 'object' ? x.theme : txt(x.theme, 40) || 'balise', habillage: nettoyerHabillage(x.habillage), langue: un(x.langue, ['fr', 'en'], 'fr'),
    cree: num(x.cree, Date.now()), modifie: num(x.modifie, Date.now()),
    options: { ...d.options, ...objet(x.options), deblocage: { ...d.options.deblocage, ...objet(objet(x.options).deblocage) } },
    securite: objet(x.securite), personnages: liste(x.personnages).map((p) => ({ id: ident(p.id), nom: txt(p.nom, 40), emoji: txt(p.emoji, 8) || '🧙', image: p.image || null })),
    musiques: objet(x.musiques), medias: objet(x.medias), traductions: objet(x.traductions), fiche: { ...d.fiche, ...objet(x.fiche) },
    plan: x.plan && x.plan.media && [x.plan.ouest, x.plan.est, x.plan.nord, x.plan.sud].every(Number.isFinite) ? x.plan : null,
    trace: nettoyerTrace(x.trace), publication: x.publication && typeof x.publication === 'object' ? x.publication : null,
  };
  P.etapes = liste(x.etapes).map((e) => nettoyerEtape(e, null));
  const vus = new Set();
  P.etapes.forEach((e) => { while (vus.has(e.id)) e.id = identifiant(6); vus.add(e.id); });
  P.corbeille = liste(x.corbeille).map((e) => nettoyerEtape(e, null));
  P.quetes = liste(x.quetes).filter((q) => typeof q.type === 'string').map((q) => ({ ...q, id: ident(q.id), nom: txt(q.nom, 80), consigne: txt(q.consigne), bonus: num(q.bonus, 5, 0, 200), apres: q.apres ? String(q.apres) : null }));
  P.surprises = liste(x.surprises).slice(0, 60).map((s) => ({ id: ident(s.id), nom: txt(s.nom, 80), texte: txt(s.texte), position: pos(s.position), image: s.image ? String(s.image) : null, son: s.son ? String(s.son) : null, lien: txt(s.lien, 1000), visible: !!s.visible }));
  const f = objet(x.fin);
  P.fin = { blocs: Array.isArray(f.blocs) ? liste(f.blocs).filter((b) => typeof b.type === 'string').map((b) => ({ ...b, id: ident(b.id) })) : d.fin.blocs, enigme: f.enigme && typeof f.enigme === 'object' ? f.enigme : null };
  const rv = P.options.rendezVous;
  P.options.rendezVous = typeof rv === 'string' ? { texte: txt(rv, 200), position: null } : { texte: txt(objet(rv).texte, 200), position: pos(objet(rv).position) };
  P.options.nbEquipes = num(P.options.nbEquipes, 6, 1, 30);
  P.options.penaliteErreur = num(P.options.penaliteErreur, 2, 0, 50);
  P.options.plafondQuetes = num(P.options.plafondQuetes, 30, 0, 1000);
  P.options.suivi = !!P.options.suivi && !P.fiche.public; // jamais dans un rallye ouvert à tous
  if (!/^\d{4}$/.test(P.options.codeOrga)) P.options.codeOrga = codeAuHasard(4);
  return P;
}

/* ---------- Médias utilisés par un parcours ---------- */
export function mediasUtiles(P) {
  const s = new Set();
  const voir = (o) => {
    if (typeof o === 'string') { if (P.medias[o]) s.add(o); } else if (Array.isArray(o)) o.forEach(voir);
    else if (o && typeof o === 'object') Object.values(o).forEach(voir);
  };
  voir([P.image, P.etapes, P.quetes, P.surprises, P.fin, P.personnages, P.musiques, P.plan, P.habillage]);
  return [...s];
}

/* Ce que reçoivent les joueurs : sans la corbeille, les notes et les réglages du créateur */
export function versionJoueurs(P) {
  const V = structuredClone(P);
  delete V.corbeille;
  delete V.publication;
  delete V.retire;
  delete V.securite;
  V.etapes.forEach((e) => { delete e.note; delete e.noteVoix; delete e.genre; delete e.averifier; });
  V.surprises = V.surprises.filter((s) => s.position && (s.texte.trim() || s.image || s.son));
  V.trace = traceJoueurs(V.trace);
  const utiles = new Set(mediasUtiles(V));
  V.medias = Object.fromEntries(Object.entries(V.medias).filter(([id]) => utiles.has(id)));
  return V;
}
