/* Photos : lire la position cachée dans le fichier, réduire, recadrer, pixeliser. Redessiner une image efface sa position. */

/* ---------- Position GPS d'une photo (JPEG et HEIC) ---------- */
export function lireExif(octets) {
  const o = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  const fin = Math.min(o.length - 12, 4e6);
  for (let i = 0; i < fin; i++) {
    // « Exif\0\0 » suivi de l'en-tête TIFF, dans un JPEG comme dans un HEIC
    if (o[i] !== 0x45 || o[i + 1] !== 0x78 || o[i + 2] !== 0x69 || o[i + 3] !== 0x66 || o[i + 4] || o[i + 5]) continue;
    const r = lireTiff(o, i + 6);
    if (r) return r;
  }
  return {};
}
function lireTiff(o, base) {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  const petit = o[base] === 0x49 && o[base + 1] === 0x49;
  if (!petit && !(o[base] === 0x4d && o[base + 1] === 0x4d)) return null;
  const u16 = (p) => v.getUint16(p, petit), u32 = (p) => v.getUint32(p, petit);
  try {
    if (u16(base + 2) !== 42) return null;
    const lireIfd = (p) => {
      const t = new Map(), n = u16(p);
      for (let k = 0; k < n && k < 200; k++) {
        const e = p + 2 + k * 12, type = u16(e + 2), nb = u32(e + 4);
        const taille = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 1) * nb;
        t.set(u16(e), { type, nb, ou: taille > 4 ? base + u32(e + 8) : e + 8 });
      }
      return t;
    };
    const zero = lireIfd(base + u32(base + 4)), r = {};
    const orient = zero.get(0x0112);
    if (orient) r.orientation = u16(orient.ou);
    const gps = zero.get(0x8825);
    if (gps) {
      const g = lireIfd(base + u32(gps.ou));
      const angle = (ref, val, sud) => {
        const a = g.get(val), s = g.get(ref);
        if (!a || !s) return null;
        const f = (k) => u32(a.ou + k * 8) / (u32(a.ou + k * 8 + 4) || 1);
        return (f(0) + f(1) / 60 + f(2) / 3600) * (String.fromCharCode(o[s.ou]) === sud ? -1 : 1);
      };
      const lat = angle(1, 2, 'S'), lon = angle(3, 4, 'W');
      if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) r.position = { lat, lon };
      const err = g.get(0x1f);
      if (err) r.precision = u32(err.ou) / (u32(err.ou + 4) || 1);
    }
    const exif = zero.get(0x8769);
    if (exif) {
      const d = lireIfd(base + u32(exif.ou)).get(0x9003);
      if (d) {
        const m = String.fromCharCode(...o.subarray(d.ou, d.ou + 19)).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/);
        if (m) r.date = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
      }
    }
    return r;
  } catch {
    return null;
  }
}

/* ---------- Charger et redessiner ---------- */
export function chargerImage(src) {
  return new Promise((ok, non) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => ok(im);
    im.onerror = () => non(new Error('image'));
    im.src = src;
  });
}
export const toile = (l, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(l)), height: Math.max(1, Math.round(h)) });
export const enBlob = (cv, type = 'image/jpeg', q = 0.82) => new Promise((ok, non) => cv.toBlob((b) => (b ? ok(b) : non(new Error('image'))), type, q));

/* Rend { blob, l, h, mime } : au plus « max » pixels de côté. GIF et SVG restent tels quels. */
export async function reduire(fichier, max = 1400, q = 0.8) {
  const mime = fichier.type || '';
  if (/gif|svg/.test(mime)) {
    if (fichier.size > 6e6) throw new Error('lourd');
    let l = 0, h = 0;
    const u = URL.createObjectURL(fichier);
    try { const im = await chargerImage(u); l = im.naturalWidth; h = im.naturalHeight; } finally { URL.revokeObjectURL(u); }
    return { blob: fichier, l, h, mime };
  }
  const u = URL.createObjectURL(fichier);
  try {
    const im = await chargerImage(u); // le navigateur applique lui-même l'orientation de la photo
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = toile(im.naturalWidth * k, im.naturalHeight * k);
    const g = cv.getContext('2d');
    const transparent = /png|webp/.test(mime);
    if (!transparent) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, cv.width, cv.height);
    // Un PNG transparent le reste s'il est petit ; sinon JPEG, bien plus léger
    if (transparent && aDuTransparent(g, cv)) return { blob: await enBlob(cv, 'image/png'), l: cv.width, h: cv.height, mime: 'image/png' };
    return { blob: await enBlob(cv, 'image/jpeg', q), l: cv.width, h: cv.height, mime: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(u);
  }
}
function aDuTransparent(g, cv) {
  try {
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 3; i < d.length; i += 4 * 37) if (d[i] < 250) return true;
  } catch { /* toile protégée */ }
  return false;
}

/* Recadrage : { x, y, l, h } en fractions de l'image */
export async function recadrer(src, r, max = 1200, q = 0.85) {
  const im = await chargerImage(src);
  const l = im.naturalWidth * r.l, h = im.naturalHeight * r.h, k = Math.min(1, max / Math.max(l, h));
  const cv = toile(l * k, h * k);
  cv.getContext('2d').drawImage(im, im.naturalWidth * r.x, im.naturalHeight * r.y, l, h, 0, 0, cv.width, cv.height);
  return enBlob(cv, 'image/jpeg', q);
}

/* Image qui se dévoile : dessine sur la toile, k va de 0 (caché) à 1 (net) */
export function dessinerDevoile(cv, im, effet, k, centre = { x: 0.5, y: 0.5 }) {
  const g = cv.getContext('2d'), L = cv.width, H = cv.height;
  g.imageSmoothingEnabled = true;
  if (effet === 'pixel' && k < 1) {
    const b = Math.max(1, Math.round((L / 9) * (1 - k) ** 1.7));
    const p = toile(L / b, H / b);
    p.getContext('2d').drawImage(im, 0, 0, p.width, p.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(p, 0, 0, L, H);
  } else if (effet === 'flou' && k < 1) {
    // Flou sans filtre (Safari ne connaît pas ctx.filter) : on réduit puis on agrandit en deux temps
    const f = Math.max(1, 46 * (1 - k) ** 1.5);
    const p = toile(L / f, H / f), g2 = p.getContext('2d');
    g2.imageSmoothingQuality = 'high';
    g2.drawImage(im, 0, 0, p.width, p.height);
    const m = toile(L / Math.sqrt(f), H / Math.sqrt(f)), g3 = m.getContext('2d');
    g3.imageSmoothingQuality = 'high';
    g3.drawImage(p, 0, 0, m.width, m.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(m, 0, 0, L, H);
  } else if (effet === 'zoom' && k < 1) {
    const z = 1 + 7 * (1 - k) ** 1.4, l = im.naturalWidth / z, h = im.naturalHeight / z;
    g.drawImage(im, (im.naturalWidth - l) * centre.x, (im.naturalHeight - h) * centre.y, l, h, 0, 0, L, H);
  } else g.drawImage(im, 0, 0, L, H);
}

/* Encre sombre ou blanche : celle qui se lit le mieux sur ce fond (à peu près égales : le blanc) */
export function luminance(couleur) {
  const m = String(couleur || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (!m) return 0;
  const [r, v, b] = m.slice(1).map((x) => { const c = parseInt(x, 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}
export function encreSur(couleur) {
  const l = luminance(couleur), blanc = 1.05 / (l + 0.05), sombre = (l + 0.05) / (luminance('#16262b') + 0.05);
  return blanc >= 4.4 || blanc >= sombre ? '#ffffff' : '#16262b';
}
