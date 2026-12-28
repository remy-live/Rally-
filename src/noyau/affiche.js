/* Écrire sur une photo, et composer un mot avec des photos de lettres. Tout se dessine dans le téléphone. */
import { toile } from './images.js';
import { couperLignes } from './album.js';

const css = (v, defaut) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || defaut;
const rond = (g, x, y, l, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, l, h, r); else { g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath(); } };
/* La plus grande taille qui tient en deux ou trois lignes */
function ajuster(g, texte, largeur, police, { max, min = 22, lignes = 2, graisse = 700 }) {
  for (let c = max; ; c -= 2) {
    g.font = `${graisse} ${c}px ${police}`;
    const l = couperLignes(g, texte, largeur);
    if (c <= min || (l.length <= lignes && l.every((x) => g.measureText(x).width <= largeur))) return { c, l: l.slice(0, lignes + 1) };
  }
}
const MAIN = '"Rallye Main", "Bradley Hand", cursive', LISIBLE = 'Barlow, sans-serif';
export const LOOKS = { carte: 'Carte postale', bulle: 'Bulle', affiche: 'Affiche' };
export const policesPretes = () => Promise.all([document.fonts?.load(`700 60px ${MAIN}`, 'Aé'), document.fonts?.load(`700 60px ${css('--police-titre', 'sans-serif')}`, 'Aé'), document.fonts?.load(`700 60px ${LISIBLE}`, 'Aé')]).catch(() => {});

/* im : une image chargée. Rend une toile, la photo entière avec le texte. */
export function ecrireSurPhoto(im, texte, look = 'carte', max = 1400) {
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), L = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k), u = Math.min(L, H) / 100, dit = String(texte || '').trim();
  if (look === 'carte') {
    // La photo garde tout son cadre : le texte vient dessous, à la main
    const b = Math.round(u * 4.5), essai = toile(8, 8).getContext('2d'), { c, l } = ajuster(essai, dit || ' ', L - u * 4, MAIN, { max: Math.round(u * 13), lignes: 2 }), bas = Math.round(Math.max(u * 19, l.length * c * 1.08 + u * 7));
    const cv = toile(L + 2 * b, H + b + bas), g = cv.getContext('2d');
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(im, b, b, L, H);
    g.fillStyle = '#1d2b33'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${c}px ${MAIN}`;
    l.forEach((x, i) => g.fillText(x, cv.width / 2, b + H + bas / 2 + (i - (l.length - 1) / 2) * c * 1.08));
    return cv;
  }
  const cv = toile(L, H), g = cv.getContext('2d');
  g.drawImage(im, 0, 0, L, H);
  if (!dit) return cv;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (look === 'bulle') {
    const { c, l } = ajuster(g, dit, L - u * 26, MAIN, { max: Math.round(u * 10.5), lignes: 3 }), larg = Math.max(...l.map((x) => g.measureText(x).width)) + u * 14, haut = l.length * c * 1.06 + u * 9, x = (L - larg) / 2, y = u * 4;
    g.beginPath();
    g.fillStyle = '#fff'; g.strokeStyle = '#16262b'; g.lineWidth = u * 1.1; g.lineJoin = 'round';
    rond(g, x, y, larg, haut, Math.min(haut / 2, u * 9)); g.fill(); g.stroke();
    const q = L / 2 + u * 4; // la pointe, vers le visage
    g.beginPath(); g.moveTo(q - u * 6, y + haut - u * 0.7); g.lineTo(q + u * 1, y + haut + u * 8.5); g.lineTo(q + u * 5, y + haut - u * 0.7); g.fill();
    g.beginPath(); g.moveTo(q - u * 6, y + haut); g.lineTo(q + u * 1, y + haut + u * 8.5); g.lineTo(q + u * 5, y + haut); g.stroke();
    g.fillStyle = '#16262b';
    l.forEach((t, i) => g.fillText(t, L / 2, y + haut / 2 + (i - (l.length - 1) / 2) * c * 1.06));
    return cv;
  }
  const titre = css('--police-titre', LISIBLE), { c, l } = ajuster(g, dit, L - u * 10, titre, { max: Math.round(u * 16), lignes: 2 }), h = l.length * c * 1.05, y0 = H - h - u * 7, d = g.createLinearGradient(0, y0 - u * 14, 0, H);
  d.addColorStop(0, 'rgba(8,16,20,0)'); d.addColorStop(0.45, 'rgba(8,16,20,.55)'); d.addColorStop(1, 'rgba(8,16,20,.82)');
  g.fillStyle = d; g.fillRect(0, y0 - u * 14, L, H - y0 + u * 14);
  g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = u * 1.4;
  l.forEach((t, i) => g.fillText(t, L / 2, y0 + c * 0.55 + i * c * 1.05));
  g.shadowBlur = 0; g.fillStyle = css('--accent', '#d04300'); g.fillRect(L / 2 - u * 7, H - u * 4.4, u * 14, u * 1.1);
  return cv;
}

/* ---------- Un mot en photos ---------- */
/* Trois lettres côte à côte, au-delà sur deux rangs : chaque lettre reste assez grande pour être vue de loin */
export const rangees = (n) => (n <= 3 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)]);
/* images : une image chargée par lettre (ou null) */
export function composerMot(images, lettres, mot = lettres.join('')) {
  const R = rangees(lettres.length), cols = Math.max(...R), t = cols <= 2 ? 520 : cols === 3 ? 460 : 350, e = 22, m = 46, L = cols * t + (cols - 1) * e + 2 * m, bas = Math.round(Math.max(170, L * 0.13)), H = R.length * t + (R.length - 1) * e + 2 * m + bas - 16;
  const cv = toile(L, H), g = cv.getContext('2d'), fond = css('--vif', '#8e1f74'), encre = css('--sur-vif', '#fff');
  g.fillStyle = fond; g.fillRect(0, 0, L, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let k = 0;
  R.forEach((n, r) => {
    const x0 = (L - n * t - (n - 1) * e) / 2, y = m + r * (t + e);
    for (let i = 0; i < n; i++, k++) {
      const x = x0 + i * (t + e), im = images[k];
      g.fillStyle = '#fff'; rond(g, x, y, t, t, 16); g.fill();
      g.save(); rond(g, x + 9, y + 9, t - 18, t - 18, 10); g.clip();
      if (im) { const c = Math.min(im.naturalWidth, im.naturalHeight); g.drawImage(im, (im.naturalWidth - c) / 2, (im.naturalHeight - c) / 2, c, c, x + 9, y + 9, t - 18, t - 18); } else { g.fillStyle = '#e7ebea'; g.fillRect(x, y, t, t); g.fillStyle = '#9fb0b3'; g.font = `700 ${t * 0.7}px ${LISIBLE}`; g.fillText(lettres[k], x + t / 2, y + t * 0.53); }
      g.restore();
    }
  });
  const T = css('--police-titre', LISIBLE), dit = mot.toUpperCase().split('').join('\u2009'), { c } = ajuster(g, dit.replace(/ /g, '\u00a0'), L - 2 * m, T, { max: Math.round(bas * 0.68), lignes: 1 });
  g.font = `700 ${c}px ${T}`; g.fillStyle = encre; g.fillText(dit, L / 2, H - bas / 2 - 10);
  return cv;
}
/* La lettre en transparence dans le viseur, au milieu d'un cadre carré */
export function fantomeLettre(lettre) {
  const cv = toile(600, 600), g = cv.getContext('2d');
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.setLineDash([26, 18]); g.strokeRect(8, 8, 584, 584); g.setLineDash([]);
  g.font = '700 520px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 22; g.strokeStyle = '#16262b'; g.strokeText(lettre, 300, 322, 540); g.fillStyle = '#fff'; g.fillText(lettre, 300, 322, 540);
  return cv.toDataURL('image/png');
}
