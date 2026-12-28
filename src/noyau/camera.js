/* L'appareil photo dans la page : un gros bouton, la photo d'origine en transparence si on doit la refaire,
   et l'appareil du téléphone en secours si la page n'a pas le droit d'utiliser la caméra. */
import { h, icone, bouton } from './dom.js';
import { t } from './langue.js';
import { reduire, toile, enBlob } from './images.js';

export async function flux({ face = 'arriere', son = false } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('camera'), { name: 'NotFoundError' });
  const mode = face === 'avant' ? 'user' : 'environment';
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: son, video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
  } catch (e) {
    if (e.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ audio: son, video: true });
    throw e;
  }
}
export function aideCamera(e) {
  if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') {
    return /iPhone|iPad/.test(navigator.userAgent)
      ? t('L’appareil photo est bloqué pour ce site. Touchez le bouton à gauche de l’adresse, puis Réglages du site, et autorisez l’appareil photo.')
      : t('L’appareil photo est bloqué pour ce site. Autorisez-le dans les réglages du navigateur, à côté de l’adresse.');
  }
  return t('Aucun appareil photo disponible ici.');
}

/* L'appareil photo du téléphone (ou un fichier) */
export function choisirPhoto({ face, capture = false, multiple = false } = {}) {
  return new Promise((ok) => {
    const c = h('input', { type: 'file', accept: 'image/*', hidden: true, multiple, capture: capture ? (face === 'avant' ? 'user' : 'environment') : null });
    c.onchange = () => { const f = [...c.files]; c.remove(); ok(f); };
    c.addEventListener('cancel', () => { c.remove(); ok([]); });
    document.body.append(c);
    c.click();
  });
}

/* Rend { blob, l, h } ou null. calque : adresse d'une image à superposer (carre : au milieu, sur le carré que l'on gardera) ; galerie : autoriser une photo déjà prise */
export function prendrePhoto({ titre = '', face = 'arriere', calque = null, carre = false, galerie = false, max = 1400, qualite = 0.78 } = {}) {
  return new Promise((rendre) => {
    let f = null, fini = false, cote = face, prise = null, adresse = null;
    const video = h('video', { playsinline: true, muted: true, autoplay: true });
    video.muted = true;
    const apercu = h('img', { class: 'cam-apercu', hidden: true, alt: t('Votre photo') });
    const masque = calque && h('img', { class: 'cam-calque', src: calque, alt: '' });
    const reglage = calque && h('input', { type: 'range', min: 0, max: 100, value: 45, 'aria-label': t('Transparence'), oninput: () => { masque.style.opacity = reglage.value / 100; } });
    if (masque) masque.style.opacity = 0.45;
    const centrer = () => {
      const v = video.videoWidth, k = video.videoHeight, c = Math.min(v, k) * Math.min(video.clientWidth / v, video.clientHeight / k);
      if (masque && carre && c > 0) Object.assign(masque.style, { inset: '50% auto auto 50%', width: `${c}px`, height: `${c}px`, transform: 'translate(-50%, -50%)' });
    };
    video.addEventListener('resize', centrer);
    addEventListener('resize', centrer);
    const info = h('p', { class: 'scan-aide', hidden: true });
    const declencheur = h('button', { type: 'button', class: 'declencheur', 'aria-label': t('Prendre la photo'), onclick: declencher });
    const avant = h('div', { class: 'cam-barre' },
      galerie ? h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Choisir une photo'), onclick: () => secours(false) }, icone('image')) : h('span', { class: 'cam-vide' }),
      declencheur,
      h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Changer d’objectif'), onclick: () => { cote = cote === 'avant' ? 'arriere' : 'avant'; demarrer(); } }, icone('switch-camera')));
    const apres = h('div', { class: 'cam-barre deux', hidden: true },
      bouton(t('Reprendre'), { icone: 'rotate-ccw', classe: 'verre', onclick: reprendre }),
      bouton(t('Garder cette photo'), { icone: 'check', onclick: () => finir(prise) }));
    const d = h('dialog', { class: 'plein cam', 'aria-label': titre || t('Prendre la photo') }, h('div', { class: 'cam-cadre' }, video, masque, apercu),
      h('div', { class: 'plein-tete' }, h('b', titre), h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Fermer'), onclick: () => finir(null) }, icone('x'))),
      h('div', { class: 'plein-pied' }, info, reglage && h('div', { class: 'cam-reglage' }, icone('layers', 18), reglage), avant, apres));

    function finir(v) {
      if (fini) return;
      fini = true;
      removeEventListener('resize', centrer);
      f?.getTracks().forEach((x) => x.stop());
      if (adresse) URL.revokeObjectURL(adresse);
      d.close();
      d.remove();
      rendre(v);
    }
    async function demarrer() {
      f?.getTracks().forEach((x) => x.stop());
      try {
        f = await flux({ face: cote });
        if (fini) return f.getTracks().forEach((x) => x.stop());
        video.srcObject = f;
        video.classList.toggle('miroir', cote === 'avant');
        await video.play().catch(() => {});
        centrer();
        info.hidden = true;
      } catch (e) {
        f = null;
        info.hidden = false;
        info.textContent = `${aideCamera(e)} ${t('Le bouton rond ouvre l’appareil photo du téléphone.')}`;
      }
    }
    async function declencher() {
      if (!f || !video.videoWidth) return secours(true);
      const k = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight)), cv = toile(video.videoWidth * k, video.videoHeight * k), g = cv.getContext('2d');
      if (cote === 'avant') { g.translate(cv.width, 0); g.scale(-1, 1); }
      g.drawImage(video, 0, 0, cv.width, cv.height);
      d.classList.add('flash');
      setTimeout(() => d.classList.remove('flash'), 180);
      montrer({ blob: await enBlob(cv, 'image/jpeg', qualite), l: cv.width, h: cv.height });
    }
    async function secours(capture) {
      const [x] = await choisirPhoto({ face: cote, capture });
      if (!x) return;
      try {
        const r = await reduire(x, max, qualite);
        montrer({ blob: r.blob, l: r.l, h: r.h });
      } catch {
        info.hidden = false;
        info.textContent = t('Cette photo ne peut pas être lue.');
      }
    }
    function montrer(p) {
      prise = p;
      if (adresse) URL.revokeObjectURL(adresse);
      apercu.src = adresse = URL.createObjectURL(p.blob);
      apercu.hidden = false;
      avant.hidden = true;
      apres.hidden = false;
      if (reglage) reglage.parentNode.hidden = false;
    }
    function reprendre() {
      prise = null;
      apercu.hidden = true;
      avant.hidden = false;
      apres.hidden = true;
    }
    d.addEventListener('cancel', (e) => { e.preventDefault(); finir(null); });
    document.body.append(d);
    d.showModal();
    demarrer();
  });
}
