/* L'image souvenir à partager et le diplôme à imprimer */
import { toile, enBlob, chargerImage } from '../noyau/images.js';
import { t } from '../noyau/langue.js';
import { motifPince } from '../noyau/dessins.js';
import { COULEURS_EQUIPE } from './partie.js';
import config from '../../config.js';

const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
/* Écrit un texte sur plusieurs lignes ; rend la hauteur utilisée */
export function ecrireLignes(g, texte, x, y, largeur, interligne, max = 3) {
  const mots = String(texte).split(/\s+/), lignes = [];
  let l = '';
  for (const m of mots) { const e = l ? `${l} ${m}` : m; if (g.measureText(e).width > largeur && l) { lignes.push(l); l = m; } else l = e; }
  if (l) lignes.push(l);
  const garde = lignes.slice(0, max);
  if (lignes.length > max) garde[max - 1] = garde[max - 1].replace(/\s*\S*$/, '…');
  garde.forEach((s, i) => g.fillText(s, x, y + i * interligne));
  return garde.length * interligne;
}
function courbes(g, L, H, couleur) {
  g.save();
  g.strokeStyle = couleur;
  g.lineWidth = 2.5;
  g.globalAlpha = 0.5;
  for (let k = 0; k < 11; k++) {
    g.beginPath();
    for (let a = 0; a <= 64; a++) {
      const w = (a / 64) * Math.PI * 2, r = 90 + k * 82 + Math.sin(w * 3 + k * 0.4) * 34 + Math.cos(w * 2 - k * 0.3) * 26, x = L * 0.82 + Math.cos(w) * r, y = H * 0.16 + Math.sin(w) * r * 0.82;
      a ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}
function balise(g, x, y, c) {
  g.save();
  g.fillStyle = '#fff'; g.fillRect(x, y, c, c);
  g.fillStyle = '#e8590c'; g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + c, y + c); g.lineTo(x, y + c); g.fill();
  g.strokeStyle = '#16262b'; g.lineWidth = c * 0.05; g.strokeRect(x, y, c, c);
  g.restore();
}
const couvrir = (g, im, x, y, l, h) => { const k = Math.max(l / im.naturalWidth, h / im.naturalHeight), sl = l / k, sh = h / k; g.drawImage(im, (im.naturalWidth - sl) / 2, (im.naturalHeight - sh) / 2, sl, sh, x, y, l, h); };

/* infos : { titre, sousTitre, equipe, couleur, points, max, montrerPoints, rang, etapes: [état…], photo, date } */
export async function imageSouvenir(i) {
  const L = 1080, H = 1350, cv = toile(L, H), g = cv.getContext('2d'), T = css('--police-titre'), B = 'Barlow, system-ui, sans-serif';
  await Promise.all([document.fonts?.load(`700 60px ${T}`), document.fonts?.load('600 30px Barlow')]).catch(() => {});
  g.fillStyle = css(document.body.classList.contains('sans-courbes') ? '--surface' : '--fond'); g.fillRect(0, 0, L, H);
  courbes(g, L, H, css('--trait'));
  const im = i.photo && (await chargerImage(i.photo).catch(() => null)), haut = im ? 560 : 150;
  if (im) { couvrir(g, im, 60, 60, L - 120, haut - 30); g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(60, 60, L - 120, haut - 30); }
  const lg = i.logo && (await chargerImage(i.logo).catch(() => null)), xl = 60 + (im ? 24 : 0), yl = im ? haut - 90 : 70;
  if (lg) { const k = Math.min(300 / lg.naturalWidth, 130 / lg.naturalHeight); g.drawImage(lg, xl, yl + 110 - lg.naturalHeight * k, lg.naturalWidth * k, lg.naturalHeight * k); } else balise(g, xl, yl, 110);
  let y = haut + 120;
  g.fillStyle = css('--texte');
  g.textBaseline = 'alphabetic';
  g.font = `700 84px ${T}`;
  y += ecrireLignes(g, i.titre || t('Notre rallye'), 60, y, L - 120, 84, 2) - 10;
  if (i.sousTitre) { g.font = `400 36px ${B}`; g.fillStyle = css('--doux'); y += ecrireLignes(g, i.sousTitre, 60, y, L - 120, 44, 1) + 6; }
  if (i.equipe) {
    g.fillStyle = COULEURS_EQUIPE[i.couleur]?.[0] || css('--vif');
    g.beginPath(); g.arc(82, y + 16, 22, 0, 7); g.fill();
    g.fillStyle = css('--texte'); g.font = `600 46px ${B}`; g.fillText(i.equipe, 120, y + 33, L - 180);
    y += 80;
  }
  y = Math.max(y, H - 470);
  g.fillStyle = css('--accent'); g.font = `700 190px ${T}`;
  if (i.montrerPoints) { const s = String(i.points); g.fillText(s, 54, y + 150); const l = g.measureText(s).width; g.font = `700 60px ${T}`; g.fillText(t('points'), 74 + l, y + 150); }
  g.fillStyle = css('--vif'); g.font = `700 70px ${T}`;
  g.textAlign = i.montrerPoints ? 'right' : 'left';
  g.fillText(i.rang, i.montrerPoints ? L - 60 : 60, y + (i.montrerPoints ? 60 : 110), 520);
  g.textAlign = 'left';
  // Le carton de contrôle poinçonné
  const n = i.etapes.length, c = Math.min(92, (L - 120) / Math.max(1, Math.min(n, 12))), yc = H - 200;
  i.etapes.slice(0, 12).forEach((e, k) => {
    const x = 60 + k * c;
    g.strokeStyle = css('--texte'); g.lineWidth = 3; g.strokeRect(x, yc, c, c);
    if (e !== 'faite') return;
    g.fillStyle = css('--vif');
    [...motifPince(k)].forEach((b, q) => { if (b === '1') { g.beginPath(); g.arc(x + c * (0.18 + (q % 5) * 0.16), yc + c * (0.18 + Math.floor(q / 5) * 0.16), c * 0.058, 0, 7); g.fill(); } });
  });
  g.fillStyle = css('--doux'); g.font = `600 28px ${B}`;
  g.fillText(`${config.nom} · ${i.date}`, 60, H - 44);
  return enBlob(cv, 'image/jpeg', 0.9);
}
