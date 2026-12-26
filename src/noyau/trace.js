/* Les tracés : celui que le créateur dessine pour guider, et celui que l'équipe laisse en marchant.
   Tout est calculé ici, sans interface, et se teste avec npm test. Un point vaut { lat, lon }. */
import { distance } from './position.js';

/* ---------- Écriture compacte (« polyline », un mètre de précision) ---------- */
export function encoder(points) {
  let r = '', a = 0, b = 0;
  const nombre = (n) => { n = n < 0 ? ~(n << 1) : n << 1; while (n >= 32) { r += String.fromCharCode((32 | (n & 31)) + 63); n >>= 5; } r += String.fromCharCode(n + 63); };
  for (const p of points) { const x = Math.round(p.lat * 1e5), y = Math.round(p.lon * 1e5); nombre(x - a); nombre(y - b); a = x; b = y; }
  return r;
}
export function decoder(s) {
  const r = [];
  let i = 0, a = 0, b = 0;
  const nombre = () => { let n = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; n |= (c & 31) << k; k += 5; } while (c >= 32 && i < s.length); return n & 1 ? ~(n >> 1) : n >> 1; };
  while (i < s.length) { a += nombre(); if (i >= s.length) break; b += nombre(); r.push({ lat: a / 1e5, lon: b / 1e5 }); }
  return r;
}

/* ---------- Géométrie ---------- */
export const longueur = (l) => l.reduce((s, p, i) => (i ? s + distance(l[i - 1], p) : 0), 0);
const plat = (o) => { const kx = 111320 * Math.cos((o.lat * Math.PI) / 180); return (p) => [(p.lon - o.lon) * kx, (p.lat - o.lat) * 111132]; };
const projeter = (x, y, [ax, ay], [bx, by]) => { const l = (bx - ax) ** 2 + (by - ay) ** 2, k = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; return [Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)), k]; };
/* Enlève les points qui n'apportent rien, à « metres » près */
export function simplifier(l, metres = 3) {
  if (l.length < 3) return l.slice();
  const f = plat(l[0]), q = l.map(f), garde = new Uint8Array(l.length), pile = [[0, l.length - 1]];
  garde[0] = garde[l.length - 1] = 1;
  while (pile.length) {
    const [a, b] = pile.pop();
    let pire = 0, k = -1;
    for (let i = a + 1; i < b; i++) { const [d] = projeter(q[i][0], q[i][1], q[a], q[b]); if (d > pire) { pire = d; k = i; } }
    if (pire > metres) { garde[k] = 1; pile.push([a, k], [k, b]); }
  }
  return l.filter((_, i) => garde[i]);
}
/* Où en est-on par rapport au tracé ? { ecart en mètres, i (le tronçon), k (entre 0 et 1), point } */
export function surTrace(l, p) {
  if (!l.length) return null;
  const f = plat(p), q = l.map(f);
  let r = { ecart: Math.hypot(...q[0]), i: 0, k: 0 };
  for (let i = 1; i < q.length; i++) { const [d, k] = projeter(0, 0, q[i - 1], q[i]); if (d < r.ecart) r = { ecart: d, i: i - 1, k }; }
  const a = l[r.i], b = l[r.i + 1] || a;
  return { ...r, point: { lat: a.lat + (b.lat - a.lat) * r.k, lon: a.lon + (b.lon - a.lon) * r.k } };
}
/* Coupe une ligne en deux à cet endroit */
export function couper(l, { i, point }) { return [[...l.slice(0, i + 1), point], [point, ...l.slice(i + 1)]]; }
/* Le point situé à « m » mètres du début */
export function aDistance(l, m) {
  for (let i = 1; i < l.length; i++) {
    const d = distance(l[i - 1], l[i]);
    if (m <= d) { const k = d ? m / d : 0, a = l[i - 1], b = l[i]; return { i: i - 1, k, point: { lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + (b.lon - a.lon) * k } }; }
    m -= d;
  }
  return null;
}

/* ---------- Le tracé à suivre : { l: [un texte par tronçon], origine, montrer } ---------- */
export const troncons = (trace) => (trace?.l || []).map(decoder).filter((x) => x.length > 1);
/* Longueur à pied, celle du tracé s'il y en a un (sinon, les rues font un détour d'un quart), et durée : 4 km/h, plus 4 minutes par étape */
export function marche(P) {
  const etapes = P.etapes.filter((e) => !e.secrete), pts = etapes.map((e) => e.position).filter(Boolean), l = pointsDe(P.trace), d = l.length > 1 ? longueur(l) : longueur(pts) * 1.25;
  return { distance: d, minutes: Math.round(d / 67 + etapes.length * 4 + (P.fin?.enigme ? 4 : 0)) };
}
/* « 45 min », « 1 h 15 » : ce qu'on annonce, à cinq minutes près */
export const dureePrevue = (P) => { const m = Math.max(5, Math.round(marche(P).minutes / 5) * 5); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`; };
export const pointsDe = (trace) => troncons(trace).flatMap((x, i) => (i ? x.slice(1) : x));
export function nettoyerTrace(t) {
  if (!t || typeof t !== 'object' || !Array.isArray(t.l)) return null;
  const l = t.l.filter((x) => typeof x === 'string' && x.length < 200000 && /^[?-~]+$/.test(x)).slice(0, 500).map(decoder).filter((x) => x.length > 1 && x.every((p) => Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180)).map(encoder);
  return l.length ? { l, origine: String(t.origine || 'main').slice(0, 12), montrer: t.montrer !== false } : null;
}
/* Pour les joueurs : une seule ligne, allégée ; rien du tout si le créateur le garde pour lui */
export const traceJoueurs = (t) => (t?.montrer && pointsDe(t).length > 1 ? { l: [encoder(simplifier(pointsDe(t), 2))], origine: 'main', montrer: true } : null);

/* ---------- Le chemin parcouru : des morceaux de [lat × 10⁵, lon × 10⁵, secondes depuis le départ] ---------- */
/* Un nouveau morceau commence quand le téléphone a dormi. Rend true si le point est gardé. */
export function noterPas(T, p, debut, { simule = false } = {}) {
  if (!(p.precision <= 40)) return false;
  const x = [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5), Math.max(0, Math.round(((p.t || Date.now()) - debut) / 1000))], s = T[T.length - 1], d = s?.[s.length - 1];
  if (!d) { T.push([x]); return true; }
  const m = distance({ lat: d[0] / 1e5, lon: d[1] / 1e5 }, p), dt = Math.max(1, x[2] - d[2]);
  if (m < Math.max(5, Math.min(15, p.precision * 0.6))) return false; // on ne bouge pas : le GPS tremble
  if (!simule && m / dt > 8) return false; // un saut du GPS, personne ne marche à 30 km/h
  if (!simule && m > 60 && dt > 20) T.push([x]); else s.push(x);
  if (T.reduce((n, y) => n + y.length, 0) > 6000) T.forEach((y, i) => { T[i] = y.filter((_, k) => k % 2 === 0 || k === y.length - 1); });
  return true;
}
export const pasDe = (T) => (T || []).map((s) => s.map(([a, b]) => ({ lat: a / 1e5, lon: b / 1e5 })));
export const longueurPas = (T) => longueur(pasDe(T).flat());

/* ---------- Fichiers GPX, lus par toutes les applis de randonnée ---------- */
const xml = (x) => String(x ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
export function ecrireGpx({ titre, segments, lieux = [] }) {
  const pt = (p, nom) => `<${nom} lat="${p.lat.toFixed(5)}" lon="${p.lon.toFixed(5)}">${p.t ? `<time>${new Date(p.t).toISOString()}</time>` : ''}${p.nom ? `<name>${xml(p.nom)}</name>` : ''}</${nom}>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rallye" xmlns="http://www.topografix.com/GPX/1/1">\n${lieux.map((p) => pt(p, 'wpt')).join('\n')}\n<trk><name>${xml(titre)}</name>\n${segments.map((s) => `<trkseg>${s.map((p) => pt(p, 'trkpt')).join('\n')}</trkseg>`).join('\n')}\n</trk>\n</gpx>\n`;
}
export function lireGpx(texte) {
  const lire = (nom) => [...String(texte).matchAll(new RegExp(`<(?:\\w+:)?${nom}\\b([^>]*)>`, 'g'))].map(([, a]) => ({ lat: +(/\blat\s*=\s*["']([-\d.]+)/.exec(a)?.[1] ?? NaN), lon: +(/\blon\s*=\s*["']([-\d.]+)/.exec(a)?.[1] ?? NaN) })).filter((p) => Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
  const piste = lire('trkpt');
  return piste.length > 1 ? piste : lire('rtept');
}
