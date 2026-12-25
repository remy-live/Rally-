/* Réordonner une liste au doigt ou à la souris. « surDepot(de, vers) » est appelé quand on relâche.
   poignee : sélecteur de ce qu'on attrape (la ligne entière ou une poignée). Les boutons et les champs restent utilisables. */
export function triable(liste, { poignee = '.poignee', surDepot, actif = () => true }) {
  let g = null;
  liste.addEventListener('pointerdown', (e) => {
    if (g || !actif() || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('button, input, textarea, select, a')) return;
    const prise = e.target.closest(poignee), el = e.target.closest('li, .triable');
    if (!prise || !el || el.parentNode !== liste) return;
    // Au doigt sur toute la ligne, on laisse défiler : il faut rester appuyé un instant, sauf sur la poignée
    const direct = e.pointerType === 'mouse' || e.target.closest('.poignee');
    g = { el, y0: e.clientY, x0: e.clientX, id: e.pointerId, actif: false, minuterie: direct ? 0 : setTimeout(() => g && demarrer(), 260), direct };
    if (direct) { e.preventDefault(); }
  });
  const demarrer = () => {
    const els = [...liste.children];
    g.actif = true;
    g.de = g.vers = els.indexOf(g.el);
    g.boites = els.map((x) => x.getBoundingClientRect());
    g.els = els;
    g.defil0 = defileur(liste).scrollTop;
    g.el.classList.add('porte');
    liste.classList.add('en-tri');
    navigator.vibrate?.(12);
    try { liste.setPointerCapture(g.id); } catch { /* pointeur déjà parti */ }
  };
  liste.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.actif) {
      const d = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
      if (g.direct && d > 4) demarrer();
      else { if (!g.direct && d > 9) lacher(false); return; }
    }
    if (!g) return;
    e.preventDefault();
    const zone = defileur(liste), r = zone === document.scrollingElement ? { top: 0, bottom: innerHeight } : zone.getBoundingClientRect();
    if (e.clientY < r.top + 60) zone.scrollTop -= 9; else if (e.clientY > r.bottom - 60) zone.scrollTop += 9;
    const defil = zone.scrollTop - g.defil0, dy = e.clientY - g.y0 + defil, dx = e.clientX - g.x0, b = g.boites[g.de];
    const grille = g.boites.length > 1 && Math.abs(g.boites[0].top - g.boites[1].top) < 4;
    g.el.style.transform = grille ? `translate(${dx}px, ${dy}px)` : `translateY(${dy}px)`;
    const cx = b.left + b.width / 2 + dx, cy = b.top + b.height / 2 + dy;
    let mieux = g.de, dm = Infinity;
    g.boites.forEach((x, i) => { const d = grille ? Math.hypot(x.left + x.width / 2 - cx, x.top + x.height / 2 - cy) : Math.abs(x.top + x.height / 2 - cy); if (d < dm) { dm = d; mieux = i; } });
    if (mieux !== g.vers) {
      g.vers = mieux;
      g.els.forEach((x, i) => {
        if (x === g.el) return;
        const cible = i > g.de && i <= g.vers ? i - 1 : i < g.de && i >= g.vers ? i + 1 : i, a = g.boites[i], z = g.boites[cible];
        const pas = b.height + (g.boites.length > 1 ? g.boites[1].top - g.boites[0].bottom : 0);
        x.style.transform = cible === i ? '' : grille ? `translate(${z.left - a.left}px, ${z.top - a.top}px)` : `translateY(${cible > i ? pas : -pas}px)`;
      });
    }
  });
  const lacher = (valide) => {
    if (!g) return;
    clearTimeout(g.minuterie);
    const { actif: a, de, vers, el, els } = g;
    g = null;
    if (!a) return;
    el.classList.remove('porte');
    liste.classList.remove('en-tri');
    els.forEach((x) => { x.style.transform = ''; });
    if (valide && vers !== de) surDepot(de, vers);
  };
  liste.addEventListener('pointerup', () => lacher(true));
  liste.addEventListener('pointercancel', () => lacher(false));
  // Pendant le glissement, la page ne doit pas défiler toute seule
  liste.addEventListener('touchmove', (e) => { if (g?.actif || g?.direct) e.preventDefault(); }, { passive: false });
  liste.addEventListener('contextmenu', (e) => { if (g) e.preventDefault(); });
}
function defileur(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (/auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2) return p;
  }
  return document.scrollingElement;
}
