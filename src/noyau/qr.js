/* Fabriquer et lire des QR codes. Le lecteur utilise celui du navigateur s'il existe, sinon jsQR (chargé à la demande). */
import { h, icone, svg, message, bouton } from './dom.js';
import { t } from './langue.js';
import { flux, aideCamera } from './camera.js';

let lib = null;
const generateur = () => (lib ||= import('../../lib/qrcode.js').then((m) => { m.default.stringToBytes = m.default.stringToBytesFuncs?.['UTF-8'] || m.default.stringToBytes; return m.default; }));

async function matrice(texte, correction = 'M') {
  const q = (await generateur())(0, correction);
  q.addData(texte, 'Byte');
  q.make();
  return q;
}
/* Rend un <svg> net à toute taille, avec sa marge blanche */
export async function qrSvg(texte, { correction = 'M', marge = 3, couleur = '#000', titre = 'QR code' } = {}) {
  const q = await matrice(texte, correction), n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!q.isDark(y, x)) continue;
      let l = 1;
      while (x + l < n && q.isDark(y, x + l)) l++;
      d += `M${x + marge} ${y + marge}h${l}v1h-${l}z`;
      x += l - 1;
    }
  }
  const T = n + 2 * marge;
  return svg(`0 0 ${T} ${T}`, `<rect width="${T}" height="${T}" fill="#fff"/><path d="${d}" fill="${couleur}"/>`, { class: 'qr', role: 'img', 'aria-label': titre, 'shape-rendering': 'crispEdges' });
}
export const qrTropLong = (texte) => new TextEncoder().encode(texte).length > 1650;
export async function qrPng(texte, taille = 1200) {
  const q = await matrice(texte), n = q.getModuleCount(), c = Math.floor(taille / (n + 6)), T = c * (n + 6), cv = document.createElement('canvas');
  cv.width = cv.height = T;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, T, T); g.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 3) * c, (y + 3) * c, c, c);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

/* ---------- Lire ---------- */
/* Une taille ne lit pas tout : en petit, c'est rapide et le grain disparaît ; de près au milieu, on attrape un QR lointain. On alterne, image après image. [grand côté, part de l'image] */
const TAILLES = [[400, 1], [520, 0.6], [560, 1], [800, 1]];
let decodeur = null;
async function lecteur() {
  if (decodeur) return decodeur;
  if ('BarcodeDetector' in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        const b = new BarcodeDetector({ formats: ['qr_code'] });
        return (decodeur = async (cv) => (await b.detect(cv))[0]?.rawValue || null);
      }
    } catch { /* on passe à jsQR */ }
  }
  await new Promise((ok, non) => {
    if (window.jsQR) return ok();
    const s = h('script', { src: new URL('../../lib/jsqr.js', import.meta.url).href });
    s.onload = ok;
    s.onerror = non;
    document.head.append(s);
  });
  return (decodeur = async (cv) => {
    const g = cv.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, cv.width, cv.height);
    return window.jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })?.data || null;
  });
}
export const preparerLecteur = () => lecteur().catch(() => {});

async function lirePhoto(fichier) {
  const lire = await lecteur(), im = new Image(), u = URL.createObjectURL(fichier);
  await new Promise((ok, non) => { im.onload = ok; im.onerror = non; im.src = u; });
  for (const max of [500, 900, 1600]) {
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
    cv.width = im.naturalWidth * k; cv.height = im.naturalHeight * k;
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    const r = await lire(cv);
    if (r) { URL.revokeObjectURL(u); return r; }
  }
  URL.revokeObjectURL(u);
  return null;
}

/* Ouvre l'appareil photo et attend un QR. « accepter(texte) » rend true pour garder, ou une phrase qui explique le refus. */
export function scanner({ titre = t('Scanner un QR'), aide = '', accepter = () => true } = {}) {
  return new Promise((rendre) => {
    let fini = false, f = null, minuteur = null, dernierRefus = '';
    const video = h('video', { playsinline: true, muted: true, autoplay: true });
    video.muted = true;
    const info = h('p', { class: 'scan-aide', role: 'status' }, aide || t('Placez le QR dans le cadre.'));
    const fichier = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      if (!fichier.files[0]) return;
      info.textContent = t('Lecture de la photo…');
      const r = await lirePhoto(fichier.files[0]).catch(() => null);
      fichier.value = '';
      if (r) recevoir(r); else info.textContent = t('Aucun QR trouvé sur cette photo.');
    } });
    const lampe = h('button', { type: 'button', class: 'btn rond verre', hidden: true, 'aria-label': t('Lampe') }, icone('flashlight'));
    const d = h('dialog', { class: 'plein scan', 'aria-label': titre },
      video, h('div', { class: 'scan-cadre', 'aria-hidden': 'true' }),
      h('div', { class: 'plein-tete' }, h('b', titre), h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Fermer'), onclick: () => finir(null) }, icone('x'))),
      h('div', { class: 'plein-pied' }, info, h('div', { class: 'rang centre' }, bouton(t('Depuis une photo'), { icone: 'image', classe: 'verre', onclick: () => fichier.click() }), lampe)), fichier);
    const finir = (v) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuteur);
      f?.getTracks().forEach((x) => x.stop());
      d.close();
      d.remove();
      rendre(v);
    };
    const recevoir = (texte) => {
      const a = accepter(texte);
      if (a === true) return finir(texte);
      if (texte !== dernierRefus || !info.classList.contains('refus')) {
        dernierRefus = texte;
        info.textContent = typeof a === 'string' ? a : t('Ce QR n’est pas le bon.');
        info.classList.add('refus');
      }
    };
    d.addEventListener('cancel', (e) => { e.preventDefault(); finir(null); });
    document.body.append(d);
    d.showModal();
    (async () => {
      try {
        f = await flux({ face: 'arriere' });
        if (fini) return f.getTracks().forEach((x) => x.stop());
        video.srcObject = f;
        await video.play().catch(() => {});
        const piste = f.getVideoTracks()[0];
        if (piste?.getCapabilities?.().torch) {
          let on = false;
          lampe.hidden = false;
          lampe.onclick = () => { on = !on; piste.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); };
        }
      } catch (e) {
        info.textContent = aideCamera(e);
        info.classList.add('refus');
      }
      const lire = await lecteur().catch(() => null);
      if (!lire) { if (!fini) message(t('Le lecteur de QR n’a pas pu se charger.'), { type: 'erreur' }); return; }
      const cv = document.createElement('canvas');
      let essai = 0;
      const tour = async () => {
        if (fini) return;
        if (video.videoWidth) {
          const [cote, part] = TAILLES[essai++ % TAILLES.length], l = video.videoWidth * part, ht = video.videoHeight * part, k = Math.min(1, cote / Math.max(l, ht));
          cv.width = l * k; cv.height = ht * k;
          cv.getContext('2d', { willReadFrequently: true }).drawImage(video, (video.videoWidth - l) / 2, (video.videoHeight - ht) / 2, l, ht, 0, 0, cv.width, cv.height);
          const r = await lire(cv).catch(() => null);
          if (r && !fini) recevoir(r);
        }
        if (!fini) minuteur = setTimeout(tour, 140);
      };
      tour();
    })();
  });
}
