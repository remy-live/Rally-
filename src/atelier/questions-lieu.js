/* Des questions sur ce lieu-ci, et pas sur son genre : l'inscription qu'on y lit, celui qu'on y voit, l'année, l'artiste, la hauteur, le siècle.
   Tout vient d'OpenStreetMap et de Wikipédia. Aucune interface ici. */
import { GENRES } from '../../donnees/lieux.js';
import { normaliser } from '../noyau/texte.js';

/* ---------- Ce qu'on garde des étiquettes d'OpenStreetMap ---------- */
const net = (x, max = 260) => String(x || '').replace(/\s*\|\s*/g, ', ').replace(/\s+/g, ' ').trim().slice(0, max);
const SUJET = /^(?:statue|buste|monument|stèle|médaillon)(?: équestre| en pied)?(?: dédiée?)? (?:de la |de l[’']|de |d[’']|du |à la |à l[’']|à |au )(.+)$/i;
export function detailsDe(t, nom = '') {
  const an = /^(\d{4})(?:-\d\d)?(?:-\d\d)?$/.exec(t.start_date || t.year_of_construction || '')?.[1], s = +(/^C(\d{1,2})$/.exec(t.start_date || '')?.[1] || 0), h = parseFloat(String(t.height || '').replace(',', '.')), d = {};
  const inscription = net(t['inscription:fr'] || t.inscription);
  if (inscription.length >= 14) d.inscription = inscription;
  if (an && +an >= 900 && +an <= 2030) d.annee = +an;
  if (s >= 9 && s <= 20) d.siecle = s; // « C16 » : le XVIe siècle, dans l'écriture d'OpenStreetMap
  const artiste = net(t.artist_name || t['artist:name'], 60).split(/\s*[;,/]\s*/)[0];
  if (artiste) d.artiste = artiste;
  // Une statue qui s'appelle « Jacques Daviel » le représente
  const seul = /^(statue|bust)$/.test(t.artwork_type || t.memorial || '') && /^\p{Lu}/u.test(nom) && !/\d|sans titre|^(la |le |les |statue|buste|monument)/i.test(nom) && nom.split(' ').length <= 5 && nom;
  const sujet = net(t.subject || SUJET.exec(nom)?.[1] || seul, 60);
  if (sujet) d.sujet = sujet;
  if (h >= 6 && h < 400) d.hauteur = h;
  return Object.keys(d).length ? d : null;
}

/* « une église » → « cette église » ; « la mairie » reste « la mairie » */
export const ce = (un) => un.replace(/^une /, 'cette ').replace(/^un (?=[aeiouyhéèêâîôœ])/i, 'cet ').replace(/^un /, 'ce ').replace(/^des /, 'ces ');
const ROMAIN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

/* Devant un mémorial, on ne retire qu'un nom propre : jamais « abattu » ni « déportée ». Ailleurs, un mot long, ordinaire, qu'on ne devine pas sans aller lire */
const COURANTS = new Set('cette place maison ville commune france dans avec pour leurs notre votre celui celle ainsi depuis entre après avant jusqu personne mémoire souvenir'.split(' '));
export function trou(inscription, nom = '', grave = false) {
  const mots = inscription.split(' '), dehors = new Set(normaliser(nom).split(' '));
  const notes = mots.map((m, i) => { const nu = m.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''), n = normaliser(nu); return /^\p{L}{5,}$/u.test(nu) && !dehors.has(n) && !COURANTS.has(n) && (!grave || (i > 0 && /^\p{Lu}/u.test(nu))) ? { i, nu, note: Math.min(9, nu.length) + (i > 1 ? 1 : 0) + (i < 16 ? 1.5 : 0) } : null; }).filter(Boolean).sort((a, b) => b.note - a.note || a.i - b.i);
  const x = notes[0];
  if (!x || mots.length < 4) return null;
  const de = Math.max(0, x.i - 8), a = Math.min(mots.length, x.i + 7);
  const extrait = mots.slice(de, a).map((m, k) => (k + de === x.i ? m.replace(x.nu, '……') : m)).join(' ');
  return { mot: x.nu, extrait: `${de ? '… ' : ''}${extrait}${a < mots.length ? ' …' : ''}` };
}

/* « construit au XIIe siècle », « inauguré en 1887 » : la première date de naissance que donne l'article, si la phrase ne parle ni de ruine ni de travaux */
const NAISSANCE = /(?<!\p{L})(?:construite?s?|bâtie?s?|édifiée?s?|érigée?s?|élevée?s?|inaugurée?s?|achevée?s?|fondée?s?|datant|date|datée?s?)(?!\p{L})[^.;:]{0,60}?(?<!\p{L})(?:(?:en|de) (?:l[’']an )?(\d{4})(?!\d)|(?:au|du|aux|des) (?:[a-zé]+ (?:du |de |moitié du )*)?([XVI]{1,5})\s?(?:e|ᵉ|è|ème|er)(?=[\s,.)]|$)(?! arrondissement))/u;
export function naissance(texte) {
  const phrases = String(texte || '').replace(/[\u00a0\u202f]/g, ' ').split(/(?<=[.!?])\s+/).slice(0, 4);
  for (const p of phrases) {
    if (/détrui|démoli|disparu|reconstrui|restaur|remplac|rénov|incendi/i.test(p)) continue;
    const m = NAISSANCE.exec(p);
    if (!m) continue;
    if (m[1] && +m[1] >= 900 && +m[1] <= 2030) return { annee: +m[1] };
    const s = ROMAIN.indexOf(m[2]);
    if (s >= 9) return { siecle: s };
  }
  return null;
}
const siecleTexte = (n) => `Le ${ROMAIN[n]}e siècle`;
/* La bonne année parmi trois autres, assez loin pour ne pas chipoter, jamais dans l'avenir */
const annees = (a, alea) => {
  const pas = a > 1950 ? 9 : a > 1800 ? 24 : 70, d = (k) => a + Math.round(k * pas * (0.8 + alea() * 0.5)), l = alea() < 0.5 ? [d(-2), d(-1), d(1)] : [d(-1), d(1), d(2.1)];
  return [a, ...l.map((x, i) => (x >= 2026 ? a - Math.round(pas * (3.2 + i)) : x))];
};
const siecles = (s) => { const l = [s]; for (const d of [-1, 1, -3, 2, -2, 3]) if (l.length < 4 && s + d >= 9 && s + d <= 20) l.push(s + d); return l; };

/* lieu : { genre, nom, details, texte (début de l'article) }. Rend des énigmes au format de la banque, la meilleure d'abord. */
export function questionsDuLieu(x, { alea = Math.random, petits = false } = {}) {
  const G = GENRES[x.genre], d = x.details || {}, l = [], ici = ce(G.un), base = { cat: 'Sur ce lieu', role: 'jouer', lieu: x.genre, propre: 1 };
  const pose = (source, o) => l.push({ ...base, source, ...o });
  if (d.inscription) {
    const t = trou(d.inscription, x.nom, G.grave);
    if (t) pose('inscription', { n: 2, t: 'libre', q: `Trouvez l’inscription, puis complétez-la : « ${t.extrait} »`, b: [t.mot], x: `« ${d.inscription} »` });
  }
  if (d.sujet && x.genre === 'statue') { const nom = d.sujet.split(' ').pop(); pose('sujet', { n: 2, t: 'libre', cache: 1, q: 'Qui est représenté ici ?', b: [...new Set([d.sujet, ...(nom.length > 3 ? [nom] : [])])], i: ['Cherchez son nom sur le socle, ou sur une plaque.'] }); }
  if (d.artiste && !G.grave) { const nom = d.artiste.split(' ').pop(); pose('artiste', { n: 2, t: 'libre', q: `Qui a créé ${ici} ? Cherchez la signature, ou la plaque.`, b: [...new Set([d.artiste, ...(nom.length > 2 ? [nom] : [])])] }); }
  const n = d.annee ? { annee: d.annee } : d.siecle ? { siecle: d.siecle } : naissance(x.texte);
  if (n?.annee) { const p = annees(n.annee, alea); pose('date', { n: 2, t: 'choix', q: `De quelle année date ${ici} ?`, p: p.map(String), b: [0], i: ['Une date est peut-être gravée sur la pierre.'] }); }
  if (n?.siecle) pose('date', { n: 2, t: 'choix', q: `De quel siècle date ${ici} ?`, p: siecles(n.siecle).map(siecleTexte), b: [0] });
  if (d.hauteur && !G.grave) pose('hauteur', { n: 2, t: 'estimation', m: 1, q: `À votre avis, quelle est la hauteur de ${ici} ?`.replace(/de le /, 'du '), r: Math.round(d.hauteur), u: 'm', marge: 12 });
  return petits ? l.filter((e) => e.source === 'inscription') : l;
}
export const SOURCES = { inscription: 'l’inscription relevée sur OpenStreetMap', sujet: 'le nom donné sur OpenStreetMap', artiste: 'l’artiste indiqué sur OpenStreetMap', date: 'la date d’OpenStreetMap ou de Wikipédia', hauteur: 'la hauteur indiquée sur OpenStreetMap' };
