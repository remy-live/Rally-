/* Petits éléments partagés par les épreuves */
import { h, icone, bouton, mouvementReduit } from '../noyau/dom.js';
import { t, tn, dp } from '../noyau/langue.js';

export const valider = (action, texte) => h('button', { type: 'button', class: 'btn grand', onclick: action }, h('span', texte || t('Valider')));

export function secouer(el) {
  if (mouvementReduit() || !el.animate) return;
  el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 320 });
}

/* Emplacement pour une photo : vide, puis la photo avec « Reprendre » */
export function casePhoto({ url, prendre, titre = t('Prendre la photo'), petite = false }) {
  const z = h('div', { class: `case-photo ${petite ? 'petite' : ''}` });
  const dessiner = (u) => {
    z.replaceChildren(u
      ? h('button', { type: 'button', class: 'case-prise', onclick: aller, 'aria-label': t('Reprendre la photo') }, h('img', { src: u, alt: t('Votre photo') }), h('span', { class: 'case-refaire' }, icone('camera', 18), petite ? null : t('Reprendre')))
      : h('button', { type: 'button', class: 'case-vide', onclick: aller }, icone('camera', petite ? 24 : 34), h('b', titre)));
  };
  async function aller() {
    const r = await prendre();
    if (r) dessiner(r);
  }
  dessiner(url);
  z.montrer = dessiner;
  return z;
}

export const consigneValidation = (v) => (v === 'vote' ? t('Tout le monde votera à la fin.') : v === 'organisateur' ? t('L’organisateur vérifiera.') : null);
export { h, icone, bouton, t, tn, dp };
