/* Comparer une réponse écrite à la main aux réponses attendues : accents, majuscules, pluriel, petite faute de frappe, nombres et dates. */

import { langueActive } from './langue.js';

export const normaliser = (t) => String(t ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const ARTICLES = /^(?:l|le|la|les|un|une|des|du|de|d|au|aux|c est|ce|cette|the|a|an) (?=.)/;
export function cle(t) {
  let s = normaliser(t);
  for (let i = 0; i < 2; i++) s = s.replace(ARTICLES, '');
  return s.split(' ').map((m) => (m.length > 3 ? m.replace(/(?:s|x)$/, '') : m)).join('');
}

/* Nombre de fautes entre deux mots (une inversion de deux lettres compte pour une) */
export function fautes(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const UNITES = 'zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize'.split(' '), DIZAINES = { 20: 'vingt', 30: 'trente', 40: 'quarante', 50: 'cinquante', 60: 'soixante' };
/* 48 → « quarante huit », sans « et » ni pluriel : on compare des mots remis dans la même forme */
function enMots(n) {
  if (n >= 100) return [n >= 200 ? UNITES[Math.floor(n / 100)] : '', 'cent', n % 100 ? enMots(n % 100) : ''].filter(Boolean).join(' ');
  if (n >= 80) return n === 80 ? 'quatre vingt' : `quatre vingt ${enMots(n - 80)}`;
  if (n >= 60) return n === 60 ? 'soixante' : `soixante ${enMots(n - 60)}`;
  if (n >= 20) return [DIZAINES[Math.floor(n / 10) * 10], n % 10 ? UNITES[n % 10] : ''].filter(Boolean).join(' ');
  return UNITES[n] || `dix ${UNITES[n - 10]}`;
}
let EN_LETTRES = null;
/* « quatre-vingt-dix » → 90, « cent vingt et un » → 121, sinon null */
export function nombreEnLettres(t) {
  EN_LETTRES ||= new Map([...Array.from({ length: 1000 }, (_, n) => [enMots(n), n]), ['mille', 1000], ...[7, 8, 9].flatMap((d) => Array.from({ length: 10 }, (_, u) => [[{ 7: 'septante', 8: 'huitante', 9: 'nonante' }[d], u ? UNITES[u] : ''].filter(Boolean).join(' '), d * 10 + u]))]);
  const s = normaliser(t).replace(/\bet\b/g, ' ').replace(/\b(vingt|cent)s\b/g, '$1').replace(/\bune\b/g, 'un').replace(/ +/g, ' ').trim();
  return EN_LETTRES.has(s) ? EN_LETTRES.get(s) : null;
}
/* « 1 081 », « 3,50 € », « 12 m », « 1/2 », « trois » → nombre, sinon null */
export function nombre(t) {
  const s = String(t ?? '').trim().toLowerCase().replace(/[\u00a0\u202f\s]+/g, ' ').replace(/−/g, '-');
  const mot = nombreEnLettres(s);
  if (mot !== null) return mot;
  const f = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (f && +f[2]) return +f[1] / +f[2];
  const m = s.match(/^(-?\d{1,3}(?: \d{3})+(?:[.,]\d+)?|-?\d+(?:[.,]\d+)?)\s*([a-z%€$£°²³µ/ ]{0,16})\.?$/i);
  if (!m) return null;
  const v = parseFloat(m[1].replace(/ /g, '').replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

/* Ce qui suit le nombre : « 3 chats » → « chat », « 12 m » → « m » */
const unite = (t) => cle(String(t).replace(/^[-−\d\s.,/\u00a0\u202f]+/, ''));

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/* « 14/07/1789 », « 14 juillet 1789 » → « 1789-07-14 » */
export function date(t) {
  const s = normaliser(t).replace(/^le /, '').replace(/\b1er\b/, '1');
  let m = s.match(/^(\d{1,2}) (\d{1,2}) (\d{2,4})$/);
  if (!m) {
    m = s.match(/^(\d{1,2}) ([a-z]+) (\d{2,4})$/);
    if (!m) return null;
    let k = MOIS.findIndex((x) => x === m[2] || (m[2].length >= 3 && x.startsWith(m[2])));
    if (k < 0) k = MONTHS.findIndex((x) => x === m[2] || (m[2].length >= 3 && x.startsWith(m[2])));
    if (k < 0) return null;
    m = [0, m[1], k + 1, m[3]];
  }
  if (+m[1] > 31 || +m[2] > 12 || !+m[1] || !+m[2]) return null;
  return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
}

/* Rend 'juste', 'presque' ou 'faux' */
export function comparer(reponse, bonnes, { tolerance = true } = {}) {
  const r = String(reponse ?? '').trim();
  if (!r) return 'faux';
  let presque = false;
  for (const b of (bonnes || []).filter((x) => String(x).trim())) {
    const nb = nombre(b), nr = nombre(r);
    if (nb !== null) {
      const ub = unite(b), ur = unite(r);
      if (nr !== null && Math.abs(nr - nb) < 1e-9 * Math.max(1, Math.abs(nb)) && (nombreEnLettres(r) !== null || !ub || !ur || fautes(ub, ur) <= 1)) return 'juste';
      continue; // un nombre faux n'est jamais « presque » juste : on ne donne pas d'indice
    }
    const db = date(b);
    if (db !== null) {
      if (date(r) === db) return 'juste';
      continue;
    }
    const kb = cle(b) || String(b).trim().toLowerCase(), kr = cle(r) || r.toLowerCase();
    if (kb === kr) return 'juste';
    if (!tolerance) continue;
    // Un mot court n'a droit à aucune faute : « chat » et « rat » ne se valent pas
    const permis = kb.length >= 9 ? 2 : kb.length >= 5 ? 1 : 0;
    const n = fautes(kr, kb);
    if (n <= permis) return 'juste';
    if (n <= permis + 1 && kb.length >= 4) presque = true;
  }
  return presque ? 'presque' : 'faux';
}

/* Un mot simple à recopier : sert de mot imprimé sous le QR */
const MOTS = 'balise boussole sentier clairière tilleul noisette girouette lanterne rivière colline caravane étincelle papillon bivouac horizon coquillage tambour libellule grenadine parchemin galet hirondelle pivoine renard trappeur violette zéphyr abricot badiane cabane dolmen écureuil falaise gazelle hamac iris jonquille kayak lucarne marmite nénuphar orchidée pagaie quartz ricochet sablier tournesol voilier wagon alouette bouleau capucine dromadaire érable fougère guitare hérisson igloo jardin lagune mésange nougat olivier pélican radeau safran toupie verger archipel bruyère cascade dahlia écluse flibuste goéland harmonie jasmin lampion mandarine nacelle ocarina pistache rocade serpolet tamarin vanille aquarelle bécasse chouette domino escale filou gondole hibou jade luciole mimosa nomade oasis panier rosace sirocco truite vigie'.split(' ');
export const motAuHasard = (evites = [], alea = Math.random) => {
  const libres = MOTS.filter((m) => !evites.some((x) => cle(x) === cle(m)));
  const l = libres.length ? libres : MOTS;
  return l[Math.floor(alea() * l.length)];
};
export const codeAuHasard = (n = 4, alea = Math.random) => Array.from({ length: n }, (_, i) => Math.floor(alea() * (i ? 10 : 9)) + (i ? 0 : 1)).join('');

/* ---------- Écriture ---------- */
const anglais = () => langueActive() === 'en', virgule = (s) => (anglais() ? s : s.replace('.', ','));
export const nbFr = (v, dec = 1) => { const [e, d] = (Number.isInteger(v) ? String(v) : v.toFixed(dec)).split('.'); return e.replace(/\B(?=(\d{3})+(?!\d))/g, anglais() ? ',' : '\u202f') + (d ? (anglais() ? '.' : ',') + d : ''); };
export function distanceTexte(m) {
  if (m == null || !Number.isFinite(m)) return '–';
  if (m < 20) return `${Math.round(m)} m`;
  if (m < 1000) return `${Math.round(m / 5) * 5} m`;
  return `${virgule((m / 1000).toFixed(m < 10000 ? 1 : 0))} km`;
}
export function dureeTexte(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
export const poidsTexte = (o) => (o < 1000 ? `${o} o` : o < 1e6 ? `${Math.round(o / 1000)} Ko` : `${(o / 1e6).toFixed(o < 1e7 ? 1 : 0).replace('.', ',')} Mo`);
export function quand(ts, maintenant = Date.now()) {
  const en = anglais();
  if (!ts) return en ? 'never' : 'jamais';
  const s = (maintenant - ts) / 1000;
  if (s < 60) return en ? 'just now' : 'à l’instant';
  if (s < 3600) return en ? `${Math.floor(s / 60)} min ago` : `il y a ${Math.floor(s / 60)} min`;
  const d = new Date(ts), a = new Date(maintenant), l = en ? 'en-GB' : 'fr-FR';
  const heure = d.toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === a.toDateString()) return en ? `today at ${heure}` : `aujourd’hui à ${heure}`;
  if (d.toDateString() === new Date(maintenant - 86400000).toDateString()) return en ? `yesterday at ${heure}` : `hier à ${heure}`;
  return `${en ? 'on' : 'le'} ${d.toLocaleDateString(l, { day: 'numeric', month: 'long', year: d.getFullYear() === a.getFullYear() ? undefined : 'numeric' })}`;
}
export const slug = (t, max = 40) => normaliser(t).replace(/ /g, '-').slice(0, max).replace(/-+$/, '');
