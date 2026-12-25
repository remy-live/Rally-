/* Agrandir et déplacer une image ou un plan : deux doigts, molette, double appui. */
import { h, icone, borner } from './dom.js';
import { t } from './langue.js';

export function zoomable(contenu, { max = 6, classe = '' } = {}) {
  const cadre = h('div', { class: `zoom ${classe}`.trim() }, contenu);
  let k = 1, x = 0, y = 0, dernierAppui = 0;
  const doigts = new Map();
  contenu.style.transformOrigin = '0 0';
  const poser = () => {
    const L = cadre.clientWidth, H = cadre.clientHeight, l = contenu.offsetWidth * k, hh = contenu.offsetHeight * k;
    x = l <= L ? (L - l) / 2 : borner(x, L - l, 0);
    y = hh <= H ? (H - hh) / 2 : borner(y, H - hh, 0);
    contenu.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    cadre.style.setProperty('--zoom', k);
    cadre.classList.toggle('agrandi', k > 1.01);
  };
  const zoomer = (nk, cx, cy) => { nk = borner(nk, 1, max); x = cx - ((cx - x) * nk) / k; y = cy - ((cy - y) * nk) / k; k = nk; poser(); };
  const ici = (e) => { const r = cadre.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let ecart = 0, milieu = null, bouge = false;
  cadre.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    doigts.set(e.pointerId, ici(e));
    bouge = false;
    if (doigts.size === 2 || k > 1.01) cadre.setPointerCapture(e.pointerId);
    if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); milieu = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  });
  cadre.addEventListener('pointermove', (e) => {
    const av = doigts.get(e.pointerId);
    if (!av) return;
    const p = ici(e);
    doigts.set(e.pointerId, p);
    if (doigts.size === 2) {
      const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      x += m[0] - milieu[0]; y += m[1] - milieu[1];
      zoomer(k * (d / (ecart || d)), m[0], m[1]);
      ecart = d; milieu = m; bouge = true;
    } else if (k > 1.01) { x += p[0] - av[0]; y += p[1] - av[1]; bouge = bouge || Math.hypot(p[0] - av[0], p[1] - av[1]) > 1; poser(); }
  });
  const lever = (e) => {
    if (!doigts.delete(e.pointerId) || doigts.size || bouge || e.type === 'pointercancel') return;
    const m = Date.now(), p = ici(e);
    if (m - dernierAppui < 320) { zoomer(k > 1.5 ? 1 : 2.5, p[0], p[1]); dernierAppui = 0; } else dernierAppui = m;
  };
  cadre.addEventListener('pointerup', lever);
  cadre.addEventListener('pointercancel', lever);
  cadre.addEventListener('wheel', (e) => { e.preventDefault(); const p = ici(e); zoomer(k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), p[0], p[1]); }, { passive: false });
  cadre.addEventListener('touchmove', (e) => { if (k > 1.01 || e.touches.length > 1) e.preventDefault(); }, { passive: false });
  new ResizeObserver(poser).observe(cadre);
  if (contenu.tagName === 'IMG') contenu.addEventListener('load', poser);
  cadre.centrer = (fx, fy, nk = 2.2) => { k = borner(nk, 1, max); x = cadre.clientWidth / 2 - contenu.offsetWidth * k * fx; y = cadre.clientHeight / 2 - contenu.offsetHeight * k * fy; poser(); };
  return cadre;
}

/* Une image en plein écran */
export function agrandir(src, legende = '') {
  const img = h('img', { src, alt: legende, draggable: 'false' });
  const d = h('dialog', { class: 'plein loupe', 'aria-label': legende || t('Photo agrandie') }, zoomable(img), h('div', { class: 'plein-tete' }, h('b', legende), h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Fermer'), onclick: () => fermer() }, icone('x'))));
  const fermer = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
  document.body.append(d);
  d.showModal();
}
