/* L'album : des pages A4 dessinées aux couleurs du rallye, à regarder dans l'appli ou à garder en PDF.
   Sert à l'équipe (ses photos, dans son téléphone) et à l'organisateur (celles de tout le monde). */
import { toile, enBlob, chargerImage } from './images.js';
import { t } from './langue.js';
import config from '../../config.js';

const L = 1240, H = 1754, M = 92, LARGE = L - 2 * M, BAS = H - 104;
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

/* Découpe un texte en lignes, pour la police en cours ; les paragraphes restent séparés */
export function couperLignes(g, texte, largeur, max = Infinity) {
  const r = [];
  for (const par of String(texte || '').replace(/\*\*/g, '').split(/\n+/)) {
    let l = '';
    for (const m of par.split(/\s+/).filter(Boolean)) { const e = l ? `${l} ${m}` : m; if (l && g.measureText(e).width > largeur) { r.push(l); l = m; } else l = e; }
    if (l) r.push(l);
  }
  if (r.length <= max) return r;
  const g2 = r.slice(0, max);
  g2[max - 1] = `${g2[max - 1].replace(/[\s,;:.]*\S{0,3}$/, '')}…`;
  return g2;
}
const arrondi = (g, x, y, l, h, r) => { g.beginPath(); if (g.roundRect) return g.roundRect(x, y, l, h, r); g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); return g.closePath(); };
function couvrir(g, im, x, y, l, h, r = 14) {
  const k = Math.max(l / im.naturalWidth, h / im.naturalHeight), sl = l / k, sh = h / k;
  g.save(); arrondi(g, x, y, l, h, r); g.clip();
  g.drawImage(im, (im.naturalWidth - sl) / 2, (im.naturalHeight - sh) * 0.4, sl, sh, x, y, l, h);
  g.restore();
}
/* Comment poser n photos dans une largeur : [{ x, y, l, h }…] et la hauteur totale. Les photos gardent à peu près leur forme. */
export function disposer(formes, largeur, { haut = 620, ecart = 18 } = {}) {
  const r = [], rangee = formes.length === 1 ? 1 : formes.length === 4 ? 2 : formes.every((f) => f < 1) ? Math.min(3, formes.length) : 2;
  let y = 0;
  for (let i = 0; i < formes.length; i += rangee) {
    const l = formes.slice(i, i + rangee).map((f) => Math.min(1.9, Math.max(0.68, f || 1.33))), h = Math.min(haut, (largeur - ecart * (l.length - 1)) / l.reduce((s, f) => s + f, 0));
    const total = l.reduce((s, f) => s + f * h, 0) + ecart * (l.length - 1);
    let x = (largeur - total) / 2;
    for (const f of l) { r.push({ x, y, l: f * h, h }); x += f * h + ecart; }
    y += h + ecart;
  }
  return { cases: r, h: Math.max(0, y - ecart) };
}

/* a : {
     titre, sousTitre, qui, couleur, date, photo (couverture), logo, sansFond,
     chiffres: [[valeur, mot]], classement: [{ nom, couleur, points }],
     carte: { plan, points: { etapes: [{ p, n }], photos: [{ p, url }], trace: [p], pas: [[p]] } },
     sections: [{ numero, titre, photos: [{ url, legende, couleur }], textes: [{ texte, qui }], texte }] }
   Rend { pages: [{ blob, l, h }], couverture(photo) } ; surPage(faites) à chaque page dessinée. */
export async function fabriquerAlbum(a, { surPage } = {}) {
  const T = css('--police-titre') || 'sans-serif', B = 'Barlow, system-ui, sans-serif', C = { fond: css('--fond') || '#eef0ea', surface: css('--surface') || '#fff', texte: css('--texte') || '#16262b', doux: css('--doux') || '#526268', vif: css('--vif') || '#8e1f74', surVif: css('--sur-vif') || '#fff', accent: css('--accent') || '#d04300', trait: css('--trait') || '#c9d3c4', trace: css('--trace') || '#8e1f74' };
  await Promise.all([document.fonts?.load(`700 60px ${T}`), document.fonts?.load('400 30px Barlow'), document.fonts?.load('600 30px Barlow')]).catch(() => {});
  const pages = [], images = new Map();
  const image = (u) => { if (!u) return Promise.resolve(null); if (!images.has(u)) images.set(u, chargerImage(u).catch(() => null)); return images.get(u); };
  let cv = null, g = null, y = 0;

  const ouvrir = () => { cv = toile(L, H); g = cv.getContext('2d'); g.fillStyle = C.fond; g.fillRect(0, 0, L, H); g.textBaseline = 'alphabetic'; y = M; };
  const fermer = async (pied = true) => {
    if (pied) { g.font = `600 24px ${B}`; g.fillStyle = C.doux; g.textAlign = 'left'; g.fillText([a.titre, a.qui].filter(Boolean).join(' · ').slice(0, 80), M, H - 48); g.textAlign = 'right'; g.fillText(String(pages.length + 1), L - M, H - 48); g.textAlign = 'left'; }
    const blob = await enBlob(cv, 'image/jpeg', 0.86);
    cv.width = cv.height = 1; // rend la mémoire tout de suite : les téléphones en ont peu
    cv = null;
    images.clear();
    pages.push({ blob, l: L, h: H });
    surPage?.(pages.length);
  };
  const place = async (h) => { if (cv && y + h > BAS) await fermer(); if (!cv) ouvrir(); };
  const ecrire = (lignes, x, interligne) => { lignes.forEach((l) => { g.fillText(l, x, y); y += interligne; }); };

  /* ---------- La couverture ---------- */
  async function couverture(photo) {
    ouvrir();
    const im = await image(photo), lg = await image(a.logo), haut = im ? 980 : 420;
    if (im) couvrir(g, im, 0, 0, L, haut, 0); else { g.fillStyle = C.vif; g.fillRect(0, 0, L, haut); }
    if (lg) { const k = Math.min(280 / lg.naturalWidth, 150 / lg.naturalHeight), l = lg.naturalWidth * k, h = lg.naturalHeight * k; g.fillStyle = '#ffffffea'; arrondi(g, M - 16, haut - h / 2 - 16, l + 32, h + 32, 18); g.fill(); g.drawImage(lg, M, haut - h / 2, l, h); } else {
      const c = 116, X = M, Y = haut - c / 2;
      g.fillStyle = '#fff'; g.fillRect(X, Y, c, c); g.fillStyle = '#e8590c'; g.beginPath(); g.moveTo(X + c, Y); g.lineTo(X + c, Y + c); g.lineTo(X, Y + c); g.fill(); g.strokeStyle = '#16262b'; g.lineWidth = 6; g.strokeRect(X, Y, c, c);
    }
    y = haut + 190;
    let corps = 118, l;
    do { g.font = `700 ${corps}px ${T}`; l = couperLignes(g, a.titre || t('Notre rallye'), LARGE); corps -= 10; } while (l.length > 2 && corps > 60);
    g.fillStyle = C.texte;
    ecrire(l.slice(0, 3), M, corps + 14);
    y -= 26;
    if (a.sousTitre) { g.font = `400 40px ${B}`; g.fillStyle = C.doux; ecrire(couperLignes(g, a.sousTitre, LARGE, 2), M, 50); }
    y += 36;
    if (a.qui) { let x = M; if (a.couleur) { g.fillStyle = a.couleur; g.beginPath(); g.arc(M + 20, y - 15, 20, 0, 7); g.fill(); x += 58; } g.font = `600 48px ${B}`; g.fillStyle = C.texte; g.fillText(a.qui, x, y, LARGE - 58); y += 62; }
    g.font = `400 36px ${B}`; g.fillStyle = C.doux; g.fillText(a.date || '', M, Math.min(y, H - 92));
    await fermer(false);
  }
  await couverture(a.photo);

  /* ---------- La promenade et les chiffres ---------- */
  const titreDe = (x, corps = 64) => { g.font = `700 ${corps}px ${T}`; g.fillStyle = C.vif; y += corps * 0.8; ecrire(couperLignes(g, x, LARGE, 2), M, corps * 1.05); y += 10; };
  const pts = a.carte?.points, tous = pts ? [...(pts.etapes || []).map((e) => e.p), ...(pts.photos || []).map((e) => e.p), ...(pts.trace || []), ...(pts.pas || []).flat()] : [];
  if (tous.length || a.chiffres?.length || a.classement?.length) {
    await place(H);
    titreDe(tous.length ? t('Le chemin') : t('Le bilan'));
    if (tous.length) { const h = Math.round(Math.min(a.classement?.length ? 640 : 1000, Math.max(560, LARGE / forme(tous)))); await dessinerCarte(M, y, LARGE, h); y += h + 44; }
    if (a.chiffres?.length) {
      const l = LARGE / a.chiffres.length;
      a.chiffres.forEach(([v, mot], i) => { g.textAlign = 'center'; let c = 82; do { g.font = `700 ${c}px ${T}`; c -= 6; } while (g.measureText(String(v)).width > l - 20 && c > 30); g.fillStyle = C.accent; g.fillText(String(v), M + l * (i + 0.5), y + 72); g.font = `600 28px ${B}`; g.fillStyle = C.doux; g.fillText(mot, M + l * (i + 0.5), y + 116, l - 10); });
      g.textAlign = 'left';
      y += 170;
    }
    for (const [i, x] of (a.classement || []).entries()) {
      await place(64);
      g.font = `700 44px ${T}`; g.fillStyle = C.doux; g.fillText(`${i + 1}`, M, y + 44);
      g.fillStyle = x.couleur || C.vif; g.beginPath(); g.arc(M + 84, y + 30, 15, 0, 7); g.fill();
      g.font = `600 36px ${B}`; g.fillStyle = C.texte; g.fillText(x.nom, M + 118, y + 43, LARGE - 320);
      g.textAlign = 'right'; g.font = `700 44px ${T}`; g.fillStyle = C.vif; g.fillText(String(x.points), L - M, y + 44); g.textAlign = 'left';
      y += 64;
    }
  }
  /* Largeur sur hauteur du terrain parcouru */
  function forme(l) { const lo = l.map((p) => p.lon * Math.cos((l[0].lat * Math.PI) / 180)), la = l.map((p) => p.lat); return Math.max(1e-4, Math.max(...lo) - Math.min(...lo)) / Math.max(1e-4, Math.max(...la) - Math.min(...la)); }
  async function dessinerCarte(x, y0, l, h) {
    const plan = a.carte.plan, im = plan && (await image(plan.image)), my = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
    // Le cadre : tous les points, un peu d'air, aux proportions de la page
    const xs = tous.map((p) => (p.lon * Math.PI) / 180), ys = tous.map((p) => -my(p.lat)), air = 1.24, minimum = 160 / 6371008 / Math.cos((tous[0].lat * Math.PI) / 180);
    let w = Math.max(minimum, (Math.max(...xs) - Math.min(...xs)) * air), v = Math.max(minimum, (Math.max(...ys) - Math.min(...ys)) * air);
    if (w / v < l / h) w = (v * l) / h; else v = (w * h) / l;
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2 - w / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2 - v / 2, xy = (p) => [x + (((p.lon * Math.PI) / 180 - cx) / w) * l, y0 + ((-my(p.lat) - cy) / v) * h];
    g.save(); arrondi(g, x, y0, l, h, 18); g.clip();
    g.fillStyle = '#e6ebe0'; g.fillRect(x, y0, l, h);
    g.strokeStyle = '#cfd8c8'; g.lineWidth = 2;
    for (let k = 1; k < 24; k++) { g.beginPath(); g.moveTo(x + k * 60, y0); g.lineTo(x + k * 60, y0 + h); g.moveTo(x, y0 + k * 60); g.lineTo(x + l, y0 + k * 60); g.stroke(); }
    if (im) { const [x1, y1] = xy({ lat: plan.nord, lon: plan.ouest }), [x2, y2] = xy({ lat: plan.sud, lon: plan.est }); g.drawImage(im, x1, y1, x2 - x1, y2 - y1); }
    g.lineCap = g.lineJoin = 'round';
    const ligne = (q, largeur, couleur) => { if (q.length < 2) return; g.beginPath(); q.forEach((p, i) => { const [a1, b1] = xy(p); i ? g.lineTo(a1, b1) : g.moveTo(a1, b1); }); g.lineWidth = largeur; g.strokeStyle = couleur; g.stroke(); };
    if (pts.trace?.length) { ligne(pts.trace, 15, '#fff'); ligne(pts.trace, 8, C.trace); }
    for (const s of pts.pas || []) { ligne(s, 11, '#fff'); ligne(s, 6, '#1e78d6'); }
    for (const e of pts.photos || []) { const v2 = await image(e.url); if (!v2) continue; const [px, py] = xy(e.p); g.fillStyle = '#fff'; arrondi(g, px - 47, py - 47, 94, 94, 16); g.fill(); couvrir(g, v2, px - 41, py - 41, 82, 82, 12); }
    for (const e of pts.etapes || []) { const [px, py] = xy(e.p); g.beginPath(); g.arc(px, py, 27, 0, 7); g.fillStyle = C.trace; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.font = `700 34px ${T}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(String(e.n), px, py + 12); g.textAlign = 'left'; }
    if (im && plan.credit !== '') { g.font = `400 20px ${B}`; const mot = '© OpenStreetMap', ll = g.measureText(mot).width + 18; g.fillStyle = '#ffffffcc'; g.fillRect(x + l - ll, y0 + h - 32, ll, 32); g.fillStyle = '#16262b'; g.fillText(mot, x + l - ll + 9, y0 + h - 10); }
    g.restore();
  }

  /* ---------- Les étapes, les quêtes, les photos ---------- */
  for (const s of a.sections) {
    // Un texte déjà écrit sous une photo n'est pas répété à côté
    const sous = new Set((s.photos || []).map((p) => p.legende).filter(Boolean));
    // Neuf photos au plus par bloc : au-delà, on continue dans un bloc suivant
    const lots = [];
    for (let i = 0; i < Math.max(1, s.photos?.length || 0); i += 6) lots.push((s.photos || []).slice(i, i + 6));
    for (const [k, lot] of lots.entries()) {
      const ims = (await Promise.all(lot.map((p) => image(p.url)))).map((im, i) => im && { im, ...lot[i] }).filter(Boolean), D = disposer(ims.map((x) => x.im.naturalWidth / x.im.naturalHeight), LARGE, { haut: ims.length === 1 ? 520 : ims.length > 4 ? 380 : 400 }), legendes = ims.some((x) => x.legende && !x.ecrite) ? 44 : 0, rangees = new Set(D.cases.map((c) => c.y)).size;
      if (!cv) ouvrir();
      g.font = `400 32px ${B}`;
      const textes = k ? [] : (s.textes || []).filter((x) => !sous.has(x.texte)).map((x) => ({ ...x, l: couperLignes(g, x.texte, LARGE - 60, 8) })), corps = k || !s.texte ? [] : couperLignes(g, s.texte, LARGE, 9);
      g.font = `700 52px ${T}`;
      const titres = k ? [] : couperLignes(g, s.titre || '', LARGE - (s.numero ? 86 : 0), 2), hTitre = titres.length ? titres.length * 56 + 26 : 0;
      const hPhotos = ims.length ? D.h + legendes * rangees + 26 : 0, hTextes = textes.reduce((n, x) => n + x.l.length * 42 + (x.qui ? 40 : 0) + 30, 0), hCorps = corps.length ? corps.length * 42 + 16 : 0;
      await place(Math.min(BAS - M, hTitre + hPhotos + Math.min(hTextes + hCorps, 300)));
      if (titres.length) {
        if (s.numero) { g.fillStyle = C.vif; g.beginPath(); g.arc(M + 31, y + 33, 31, 0, 7); g.fill(); g.font = `700 38px ${T}`; g.fillStyle = C.surVif; g.textAlign = 'center'; g.fillText(String(s.numero), M + 31, y + 46); g.textAlign = 'left'; }
        g.font = `700 52px ${T}`; g.fillStyle = C.texte; y += 50; ecrire(titres, M + (s.numero ? 86 : 0), 56); y += -30 + 6;
      }
      if (ims.length) {
        D.cases.forEach((c, i) => {
          const rang = [...new Set(D.cases.map((z) => z.y))].indexOf(c.y), Y = y + c.y + rang * legendes, X = M + c.x;
          g.fillStyle = '#fff'; arrondi(g, X, Y, c.l, c.h, 16); g.fill(); couvrir(g, ims[i].im, X + 7, Y + 7, c.l - 14, c.h - 14, 11);
          if (ims[i].legende && !ims[i].ecrite) { let lx = X + 6; if (ims[i].couleur) { g.fillStyle = ims[i].couleur; g.beginPath(); g.arc(X + 15, Y + c.h + 24, 9, 0, 7); g.fill(); lx += 28; } g.font = `600 26px ${B}`; g.fillStyle = C.doux; g.fillText(couperLignes(g, ims[i].legende, c.l - 40, 1)[0] || '', lx, Y + c.h + 33); }
        });
        y += hPhotos;
      }
      for (const x of textes) {
        await place(x.l.length * 42 + 60);
        const h = x.l.length * 42 + (x.qui ? 40 : 0) + 18;
        g.fillStyle = C.vif; g.fillRect(M, y, 7, h); y += 36;
        g.font = `600 32px ${B}`; g.fillStyle = C.texte; ecrire(x.l, M + 32, 42);
        if (x.qui) { g.font = `400 26px ${B}`; g.fillStyle = C.doux; g.fillText(x.qui, M + 32, y); y += 40; }
        y += 24;
      }
      if (corps.length) { await place(Math.min(5, corps.length) * 42); y += 30; for (const l of corps) { await place(42); if (y < M + 30) y = M + 30; g.font = `400 32px ${B}`; g.fillStyle = C.texte; g.fillText(l, M, y); y += 42; } }
      y += 34;
    }
  }
  if (cv) { if (y + 60 < BAS) { g.font = `400 26px ${B}`; g.fillStyle = C.doux; g.textAlign = 'center'; g.fillText(`${t('Album fait avec {n}', { n: config.nom })} · ${a.date || ''}`, L / 2, BAS); g.textAlign = 'left'; } await fermer(); }
  return { pages, couverture: async (photo) => { const avant = pages.splice(0); await couverture(photo); avant[0] = pages.pop(); pages.push(...avant); return pages; } };
}
