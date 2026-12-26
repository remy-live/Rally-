/* Habiller la page : l'ambiance choisie, retouchée par l'organisateur (couleurs, écriture, photo de fond). */
import { themeDe, POLICES } from '../../donnees/themes.js';
import { luminance, encreSur } from './images.js';

/* ---------- Des couleurs qui restent lisibles dehors ---------- */
const rvb = (c) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(c || '')); return m ? m.slice(1).map((x) => parseInt(x, 16)) : null; };
const hexa = (l) => `#${l.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
export const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/* La même teinte, éclaircie ou foncée jusqu'à se détacher du fond */
export function lisible(couleur, fond, voulu = 4.5) {
  const c = rvb(couleur);
  if (!c) return couleur;
  const vers = luminance(fond) > 0.35 ? 0 : 255;
  for (let k = 0; k <= 1; k += 0.04) { const x = hexa(c.map((v) => v + (vers - v) * k)); if (contraste(x, fond) >= voulu) return x; }
  return vers ? '#ffffff' : '#000000';
}

/* L'ambiance d'un parcours, une fois ses retouches faites */
export function habitDe(P) {
  const T = { ...themeDe(P?.theme) }, H = P?.habillage || {};
  if (H.accent) T.accent = lisible(H.accent, T.surface, 3);
  if (H.vif) T.vif = lisible(H.vif, T.surface, 4.5);
  if (H.police) T.police = H.police;
  return T;
}
/* Le tracé et les étapes se posent sur une carte claire : la première couleur du thème assez foncée et assez vive */
export function couleurTrace(T) {
  // Pas de bleu : c'est la couleur du chemin parcouru
  const vive = (c) => { const l = rvb(c); return l && Math.max(...l) - Math.min(...l) > 45 && !(l[2] === Math.max(...l) && l[2] - l[0] > 35 && l[1] > l[0]); };
  return [T.vif, T.accent].find((c) => vive(c) && contraste(c, '#e6ebe0') >= 4) || ([T.accent, T.vif].find(vive) ? lisible([T.accent, T.vif].find(vive), '#e6ebe0', 4.6) : '#8e1f74');
}
export const pileDe = (police) => POLICES[police]?.pile || police || POLICES.affiche.pile;

export function variablesDe(theme) {
  const T = theme && typeof theme === 'object' ? theme : themeDe(theme), sombre = luminance(T.fond) < 0.18;
  return {
    T, sombre,
    vars: {
      '--fond': T.fond, '--surface': T.surface, '--surface2': T.surface2, '--trait': T.trait, '--texte': T.texte, '--doux': T.doux, '--accent': T.accent, '--sur-accent': encreSur(T.accent),
      '--vif': T.vif, '--sur-vif': encreSur(T.vif), '--ok': T.ok, '--sur-ok': encreSur(T.ok), '--ko': T.ko, '--sur-ko': encreSur(T.ko), '--police-titre': pileDe(T.police), '--trace': couleurTrace(T),
    },
  };
}
/* photo : une image derrière toute l'appli, sous un voile de la couleur du fond (en %) */
export function appliquerTheme(theme, el = document.documentElement, { photo = null, voile = 82 } = {}) {
  const { T, vars, sombre } = variablesDe(theme);
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  el.style.setProperty('color-scheme', sombre ? 'dark' : 'light');
  const racine = el === document.documentElement, corps = racine ? document.body : el;
  corps.style.background = photo ? '' : T.decor || '';
  corps.classList.toggle('sans-courbes', !!T.decor && !photo);
  corps.classList.toggle('fond-photo', !!photo);
  corps.style.setProperty('--photo-fond', photo ? `url("${photo}")` : 'none');
  corps.style.setProperty('--voile', `${voile}%`);
  if (racine) {
    let m = document.querySelector('meta[name=theme-color]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); }
    m.content = /^#/.test(T.surface) ? T.surface : T.fond;
  }
  return T;
}
/* Tout l'habillage d'un rallye d'un coup. media : (id) => adresse */
export function habiller(P, media, el) {
  const H = P.habillage || {};
  return appliquerTheme(habitDe(P), el, { photo: H.fond ? media(H.fond) : null, voile: H.voile });
}

/* ---------- Les couleurs dominantes d'une photo ---------- */
/* pixels : des octets rouge, vert, bleu, opacité. Rend au plus « n » couleurs vives et différentes. */
export function couleursDePixels(pixels, n = 4) {
  const cases = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, v, b] = [pixels[i], pixels[i + 1], pixels[i + 2]], max = Math.max(r, v, b), min = Math.min(r, v, b), c = max - min;
    if (pixels[i + 3] < 128 || c < 28 || max < 50) continue;
    const t = (max === r ? ((v - b) / c + 6) % 6 : max === v ? (b - r) / c + 2 : (r - v) / c + 4) * 4, poids = c * c;
    const k = cases[Math.floor(t) % 24];
    k[0] += r * poids; k[1] += v * poids; k[2] += b * poids; k[3] += poids;
  }
  const r = [];
  for (const { k, i } of cases.map((x, i) => ({ k: x, i })).filter((x) => x.k[3]).sort((a, b) => b.k[3] - a.k[3])) {
    if (r.some((x) => Math.min(Math.abs(x.i - i), 24 - Math.abs(x.i - i)) < 3)) continue;
    r.push({ i, c: hexa([k[0] / k[3], k[1] / k[3], k[2] / k[3]]) });
    if (r.length >= n) break;
  }
  return r.map((x) => x.c);
}
