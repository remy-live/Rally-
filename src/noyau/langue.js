/* Langue de l'interface des joueurs : le français est la clé, l'anglais est dans langue-en.js (chargé seulement si besoin). */
let langue = 'fr', EN = null;
export const langueActive = () => langue;
export async function choisirLangue(l) {
  if (l === 'en' && !EN) EN = (await import('./langue-en.js')).default;
  langue = l === 'en' ? 'en' : 'fr';
  document.documentElement.lang = langue;
}
/* t('Étape {n}', { n: 3 }) */
export function t(fr, valeurs) {
  let s = (langue === 'en' && EN?.[fr]) || fr;
  if (valeurs) s = s.replace(/\{(\w+)\}/g, (_, k) => valeurs[k] ?? '');
  return s;
}
/* Singulier ou pluriel : tn(3, '{n} étape', '{n} étapes') */
export const tn = (n, un, plusieurs, valeurs) => t((langue === 'en' ? n === 1 : Math.abs(n) < 2) ? un : plusieurs, { n, ...valeurs });
/* Le deux-points : une espace avant en français, collé en anglais */
export const dp = () => (langue === 'en' ? ': ' : ' : ');
/* Appliquer la traduction d'un parcours : rend une copie dont les textes traduits remplacent l'original */
export function traduire(P, l) {
  const T = P.traductions?.[l];
  if (!T || l === P.langue) return P;
  const V = structuredClone(P);
  for (const x of textes(V)) if (T[x.cle]) x.mettre(T[x.cle]);
  return V;
}

/* Tous les textes d'un parcours, avec une clé stable : { cle, nom, texte, mettre(v), long } */
const A_LIRE = /\p{L}/u, UNITE = /^(?:[cdkm]?m[²³]?|[cdm]?l|[km]?g|km\/h|min|h|s)$/i; // « 1887 » ou « 12 cm » se lisent dans toutes les langues
export function textes(P) {
  const r = [], alire = (x) => typeof x === 'string' && A_LIRE.test(x);
  const un = (o, k, cle, nom, long) => { if (alire(o?.[k])) r.push({ cle, nom, long, texte: o[k], mettre: (v) => { o[k] = v; } }); };
  const liste = (o, k, cle, nom) => { if (Array.isArray(o?.[k]) && o[k].some(alire)) r.push({ cle, nom, texte: o[k].join(' | '), mettre: (v) => { const n = v.split('|').map((x) => x.trim()); o[k] = o[k].map((x, i) => (typeof x === 'string' ? n[i] || x : x)); } }); };
  // Les réponses acceptées : celles de la traduction s'ajoutent aux originales (une inscription reste dans sa langue)
  const reponses = (o, k, cle, nom) => { if (Array.isArray(o?.[k]) && o[k].some(alire)) r.push({ cle, nom, texte: o[k].filter((x) => String(x).trim()).join(' | '), mettre: (v) => { o[k] = [...new Set([...v.split('|').map((x) => x.trim()).filter(Boolean), ...o[k]])]; } }); };
  const epreuve = (m, c, n) => { liste(m, 'propositions', `${c}.propositions`, `${n} · propositions`); reponses(m, 'bonnes', `${c}.bonnes`, `${n} · réponses acceptées`); liste(m, 'elements', `${c}.elements`, `${n} · éléments à ranger`); un(m, 'consigne', `${c}.consigne`, `${n} · consigne`, true); if (!UNITE.test(m.unite?.trim())) un(m, 'unite', `${c}.unite`, `${n} · unité`); };
  un(P, 'titre', 'titre', 'Titre'); un(P, 'sousTitre', 'sousTitre', 'Sous-titre'); un(P, 'intro', 'intro', 'Présentation', true);
  P.etapes.forEach((e, i) => {
    const c = `e.${e.id}`, n = `Étape ${i + 1}`;
    un(e, 'nom', `${c}.nom`, `${n} · nom`); un(e, 'lieu', `${c}.lieu`, `${n} · lieu`); un(e, 'aller', `${c}.aller`, `${n} · pour y aller`, true); un(e, 'question', `${c}.question`, `${n} · question`, true);
    e.repondre.forEach((m) => epreuve(m, `${c}.${m.id}`, n));
    e.indices.forEach((x, k) => un(x, 'texte', `${c}.indice${k}`, `${n} · indice ${k + 1}`, true));
    e.medias.forEach((x) => un(x, 'texte', `${c}.${x.id}.texte`, `${n} · texte du média`, true));
    un(e.recompense, 'indice', `${c}.gagne`, `${n} · indice gagné`, true); un(e, 'reussite', `${c}.reussite`, `${n} · réussite`, true); un(e, 'explication', `${c}.explication`, `${n} · explication`, true);
    if (e.scenario) un(e.scenario, 'replique', `${c}.replique`, `${n} · réplique`, true);
  });
  // Un objet garde le même nom partout, sinon l'étape qui le demande ne s'ouvrirait plus
  const objets = new Map();
  P.etapes.forEach((e, i) => { const o = e.recompense.objet?.nom?.trim(); if (o && !objets.has(o.toLowerCase())) objets.set(o.toLowerCase(), [e.id, i + 1, o]); });
  for (const [bas, [id, i, o]] of objets) r.push({ cle: `e.${id}.objet`, nom: `Étape ${i} · objet gagné`, texte: o, mettre: (v) => P.etapes.forEach((e) => { if (e.recompense.objet?.nom?.trim().toLowerCase() === bas) e.recompense.objet.nom = v; if (e.scenario?.objetRequis?.trim().toLowerCase() === bas) e.scenario.objetRequis = v; }) });
  P.personnages.forEach((x) => un(x, 'nom', `p.${x.id}.nom`, 'Personnage'));
  P.quetes.forEach((q, i) => { un(q, 'nom', `q.${q.id}.nom`, `Quête ${i + 1} · nom`); un(q, 'consigne', `q.${q.id}.consigne`, `Quête ${i + 1} · consigne`, true); liste(q, 'cases', `q.${q.id}.cases`, `Quête ${i + 1} · cases`); liste(q, 'mots', `q.${q.id}.mots`, `Quête ${i + 1} · mots imposés`); if (q.type === 'lettres') { un(q, 'mot', `q.${q.id}.mot`, `Quête ${i + 1} · mot à trouver, avec les mêmes lettres`); if (r.at(-1)?.cle === `q.${q.id}.mot`) r.at(-1).manuel = true; } if (q.epreuve) epreuve(q.epreuve, `q.${q.id}`, `Quête ${i + 1}`); });
  (P.surprises || []).forEach((s, i) => { un(s, 'nom', `s.${s.id}.nom`, `Surprise ${i + 1} · nom`); un(s, 'texte', `s.${s.id}.texte`, `Surprise ${i + 1} · texte`, true); });
  P.fin.blocs.forEach((b) => { un(b, 'titre', `f.${b.id}.titre`, 'Fin · titre'); un(b, 'texte', `f.${b.id}.texte`, 'Fin · texte', true); un(b, 'bouton', `f.${b.id}.bouton`, 'Fin · bouton'); });
  if (P.fin.enigme) { un(P.fin.enigme, 'titre', 'f.enigme.titre', 'Énigme finale · titre'); un(P.fin.enigme, 'question', 'f.enigme', 'Énigme finale', true); epreuve(P.fin.enigme.epreuve, 'f.enigme', 'Énigme finale'); }
  un(P.fiche, 'age', 'fiche.age', 'Âge conseillé'); if (P.fiche.public) un(P.fiche, 'resume', 'fiche.resume', 'Catalogue · en deux phrases', true); un(P.options.rendezVous, 'texte', 'rendezVous', 'Point de rendez-vous');
  return r;
}
