import { h, t, tn, dp, valider, secouer, bouton } from './commun.js';

/* ---------- Géométrie (reprise du Quiz) : cibles et tracés en fractions de l'image, rayons en fraction de sa largeur ---------- */
export function cercleDe(pts, ar = 1) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return { x: cx, y: cy, r: pts.reduce((s, p) => s + Math.hypot(p[0] - cx, (p[1] - cy) * ar), 0) / pts.length };
}
export function ferme(pts) {
  if (!pts || pts.length < 4) return false;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), a = pts[0], z = pts[pts.length - 1];
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  return diag >= 0.02 && Math.hypot(a[0] - z[0], a[1] - z[1]) <= Math.max(0.06, diag * 0.45);
}
/* Chaque marque ne compte qu'une fois, chaque cible aussi */
export function cibles(m, marques, ar = 1) {
  const prises = new Set(), gestes = m.geste || 'toucher';
  const versSegment = (pts, c) => {
    let d = 9;
    for (let k = 1; k < pts.length; k++) {
      const A = pts[k - 1], B = pts[k], vx = B[0] - A[0], vy = (B[1] - A[1]) * ar, L = vx * vx + vy * vy, wx = c.x - A[0], wy = (c.y - A[1]) * ar, u = L ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / L)) : 0;
      d = Math.min(d, Math.hypot(wx - u * vx, wy - u * vy));
    }
    return d;
  };
  const ok = marques.map((q) => {
    let mieux = -1, dm = 9;
    m.cibles.forEach((c, i) => {
      if (prises.has(i)) return;
      let d, bon;
      if (gestes === 'barrer') { d = versSegment(q.pts, c); bon = d <= c.r * 0.7 + 0.02; } else {
        d = Math.hypot(q.x - c.x, (q.y - c.y) * ar);
        bon = gestes === 'entourer' ? d <= Math.max(q.r, 0.02) + c.r * 0.35 && q.r <= c.r * 3 + 0.06 : d <= c.r + 0.025;
      }
      if (bon && d < dm) { dm = d; mieux = i; }
    });
    if (mieux >= 0) prises.add(mieux);
    return mieux >= 0;
  });
  return { trouvees: prises.size, total: m.cibles.length, ok };
}

const VERBE = { toucher: 'Touchez', entourer: 'Entourez', barrer: 'Barrez' };
export default {
  defaut: () => ({ image: null, geste: 'toucher', cibles: [] }),

  jouer(zone, m, ctx) {
    const n = m.cibles.length, img = h('img', { src: ctx.media(m.image || ctx.etape?.photo), alt: t('Image à observer'), draggable: 'false' });
    const cv = document.createElement('canvas'), cadre = h('div', { class: 'image-zone' }, img, cv);
    let marques = [], trace = null, ar = 1;
    const dessiner = (bilan) => {
      const r = cadre.getBoundingClientRect(), dpr = devicePixelRatio || 1;
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      const g = cv.getContext('2d');
      g.scale(dpr, dpr);
      g.lineCap = g.lineJoin = 'round';
      const trait = (couleur, chemin) => { for (const [c, l] of [['rgba(255,255,255,.95)', 8], [couleur, 4.5]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); chemin(); g.stroke(); } };
      marques.forEach((q, i) => {
        const c = bilan ? (bilan.ok[i] ? '#1b7748' : '#b3261e') : '#8e1f74';
        if (q.pts && m.geste !== 'toucher') trait(c, () => q.pts.forEach((p, k) => (k ? g.lineTo(p[0] * r.width, p[1] * r.height) : g.moveTo(p[0] * r.width, p[1] * r.height))));
        else trait(c, () => g.arc(q.x * r.width, q.y * r.height, 17, 0, 7));
      });
      if (trace) trait('#8e1f74', () => trace.forEach((p, k) => (k ? g.lineTo(p[0] * r.width, p[1] * r.height) : g.moveTo(p[0] * r.width, p[1] * r.height))));
    };
    const compte = h('p', { class: 'aide' });
    const maj = () => {
      compte.textContent = n > 1 ? `${t(VERBE[m.geste] || VERBE.toucher)} ${t('{n} endroits', { n })}${dp()}${marques.length}/${n}` : t(m.geste === 'entourer' ? 'Entourez avec le doigt.' : m.geste === 'barrer' ? 'Barrez d’un trait.' : 'Touchez l’endroit.');
      ok.disabled = !marques.length;
      annuler.hidden = !marques.length;
      dessiner();
    };
    const poser = (q) => { marques.push(q); if (marques.length > n) marques.shift(); maj(); };
    const point = (e) => { const r = cadre.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
    cv.addEventListener('pointerdown', (e) => { if (ctx.fini()) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); trace = [point(e)]; });
    cv.addEventListener('pointermove', (e) => { if (trace) { trace.push(point(e)); if (m.geste !== 'toucher') dessiner(); } });
    cv.addEventListener('pointerup', () => {
      if (!trace) return;
      const pts = trace;
      trace = null;
      const lg = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
      if (m.geste === 'toucher' || !m.geste) poser({ x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], r: 0 });
      else if (m.geste === 'entourer') ferme(pts) ? poser({ ...cercleDe(pts, ar), pts }) : (dessiner(), ctx.dire(t('Faites un tour complet autour de l’endroit.')));
      else lg > 0.03 ? poser({ pts, x: 0, y: 0 }) : (dessiner(), ctx.dire(t('Tracez un trait par-dessus.')));
    });
    cv.addEventListener('pointercancel', () => { trace = null; dessiner(); });
    const ok = valider(() => {
      const b = cibles(m, marques, ar);
      dessiner(b);
      if (b.trouvees === b.total) return ctx.juste({ detail: tn(b.total, '{n} endroit trouvé', '{n} endroits trouvés'), delai: 500 });
      secouer(cadre);
      ctx.faux({ message: b.trouvees ? tn(b.trouvees, '{n} trouvé sur {total}.', '{n} trouvés sur {total}.', { total: b.total }) : t('Rien ici. Regardez mieux.') });
      setTimeout(() => { if (ctx.fini()) return; marques = marques.filter((_, i) => b.ok[i]); maj(); }, 900);
    });
    const annuler = bouton(t('Annuler la dernière marque'), { icone: 'undo-2', classe: 'secondaire', onclick: () => { marques.pop(); maj(); } });
    const pret = () => { ar = img.naturalHeight / img.naturalWidth || 1; maj(); };
    img.onload = pret;
    if (img.complete) requestAnimationFrame(pret);
    const ro = new ResizeObserver(() => dessiner());
    ro.observe(cadre);
    zone.append(compte, cadre, h('div', { class: 'pile' }, ok, annuler));
    maj();
    return () => ro.disconnect();
  },

  regler: (m, o) => [
    o.media('L’image', 'image', { aide: 'Vide : la photo de l’étape' }),
    o.choix('Le geste demandé', 'geste', [['toucher', 'Toucher'], ['entourer', 'Entourer'], ['barrer', 'Barrer']]),
    o.cibles(m),
  ],
  verifier(m, e) {
    if (!m.image && !e?.photo) return ['l’épreuve « Trouver sur l’image » n’a pas d’image'];
    return m.cibles.length ? [] : ['placez au moins une cible sur l’image'];
  },
  solution: (m) => `${m.cibles.length} endroit${m.cibles.length > 1 ? 's' : ''} sur l’image`,
};
