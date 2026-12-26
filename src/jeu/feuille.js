/* La feuille posée sur la carte : le titre et le bouton toujours visibles, la consigne au milieu.
   On la tire vers le haut pour lire, vers le bas pour voir la carte. Sur grand écran, c'est un volet à gauche. */
import { h, borner } from '../noyau/dom.js';
import { t } from '../noyau/langue.js';

export function feuille({ surTaille, part = 0.46 } = {}) {
  let etat = 'mi', glisse = null;
  const poignee = h('button', { type: 'button', class: 'feuille-poignee', 'aria-label': t('Agrandir ou réduire la consigne'), onclick: () => { if (!glisse?.bouge) poser(etat === 'mi' ? 'bas' : 'mi'); } }, h('i'));
  const tete = h('div', { class: 'feuille-tete' }), corps = h('div', { class: 'feuille-corps' }), pied = h('div', { class: 'feuille-pied' });
  const el = h('section', { class: 'feuille' }, poignee, tete, corps, pied);
  const large = matchMedia('(min-width: 900px)');
  // La hauteur du texte lui-même : celle de la zone ne descend jamais sous sa taille du moment
  const contenuDe = () => { const l = [...corps.children].filter((x) => x.offsetHeight); return l.length ? Math.ceil(l[l.length - 1].getBoundingClientRect().bottom - l[0].getBoundingClientRect().top + 13) : 0; };
  const fixe = () => el.offsetHeight - corps.offsetHeight, dispo = () => el.parentElement?.clientHeight || innerHeight;
  const hauteurs = () => { const H = dispo(), f = fixe(), tout = contenuDe(), mi = Math.max(90, H * part - f + 60); return { bas: 0, mi: tout < mi + 44 ? tout : mi, haut: Math.min(tout, H - f - 56) }; };
  function poser(e) {
    etat = e;
    el.dataset.etat = e;
    if (large.matches) corps.style.height = ''; else corps.style.height = `${Math.round(hauteurs()[e])}px`;
    poignee.setAttribute('aria-expanded', String(e !== 'bas'));
    dire();
  }
  const dire = () => { if (el.isConnected) surTaille?.(large.matches ? { bas: 0, gauche: el.offsetLeft + el.offsetWidth } : { bas: Math.round(fixe() + (parseFloat(corps.style.height) || 0) - 14), gauche: 0 }); };
  const debut = (e) => { if (large.matches || e.button || e.target.closest('a, button:not(.feuille-poignee), input')) return; glisse = { y: e.clientY, h: corps.offsetHeight, bouge: false, t: performance.now(), y0: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); };
  const suite = (e) => {
    if (!glisse || glisse.fini) return;
    const d = glisse.y0 - e.clientY;
    if (!glisse.bouge && Math.abs(d) < 6) return;
    glisse.bouge = true;
    el.classList.add('tiree');
    corps.style.height = `${borner(glisse.h + d, 0, hauteurs().haut)}px`;
  };
  const fin = () => {
    if (!glisse || glisse.fini) return;
    el.classList.remove('tiree');
    glisse.fini = true;
    if (!glisse.bouge) return;
    const x = corps.offsetHeight, H = hauteurs(), elan = (x - glisse.h) / Math.max(1, performance.now() - glisse.t); // un geste vif suffit
    const l = ['bas', 'mi', 'haut'], proche = l.slice().sort((a, b) => Math.abs(H[a] - x) - Math.abs(H[b] - x))[0];
    poser(Math.abs(elan) > 0.45 ? l[borner(l.indexOf(etat) + Math.sign(elan), 0, 2)] : proche);
    setTimeout(() => { glisse = null; }, 0);
  };
  for (const z of [poignee, tete]) { z.addEventListener('pointerdown', debut); z.addEventListener('pointermove', suite); z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin); }
  const refaire = () => { if (!el.classList.contains('tiree')) poser(etat); };
  const veille = new ResizeObserver(refaire), contenu = new MutationObserver(refaire);
  /* À appeler une fois la feuille dans la page et remplie */
  const pret = (e = 'mi') => {
    poser(e);
    for (const x of [el.parentElement, tete, pied]) veille.observe(x);
    contenu.observe(corps, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
    corps.addEventListener('load', refaire, true); // une image qui arrive
  };
  return { el, tete, corps, pied, poser, pret, fermer: () => { veille.disconnect(); contenu.disconnect(); } };
}
