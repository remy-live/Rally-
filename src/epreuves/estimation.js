import { h, t } from './commun.js';
import { nombre, nbFr } from '../noyau/texte.js';

/* Dans la marge : tous les points. Au-delà, on perd régulièrement jusqu'à cinq fois la marge. */
export function partEstimation(v, bonne, marge) {
  const e = Math.abs(v - bonne), tol = Math.max(Math.abs(bonne) * (marge / 100), 1e-9);
  return e <= tol ? 1 : Math.max(0, 1 - (e - tol) / (4 * tol));
}
export default {
  defaut: () => ({ bonne: '', unite: '', marge: 10 }),

  jouer(zone, m, ctx) {
    const champ = h('input', { class: 'champ gros', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': t('Votre estimation'), placeholder: t('Votre estimation') });
    zone.append(h('form', { class: 'form-reponse', onsubmit: (e) => {
      e.preventDefault();
      const v = nombre(champ.value), b = nombre(m.bonne);
      if (v === null) return ctx.dire(t('Écrivez un nombre.'));
      champ.blur();
      const part = partEstimation(v, b, m.marge || 10);
      ctx.juste({ part, sansPenalite: true, detail: `${nbFr(v)} ${m.unite || ''}`.trim(), bilan: t('Vous avez dit {v}. La réponse : {b}.', { v: `${nbFr(v)} ${m.unite || ''}`.trim(), b: `${nbFr(b)} ${m.unite || ''}`.trim() }) });
    } }, h('div', { class: 'champ-unite' }, champ, m.unite && h('span', m.unite)), h('p', { class: 'aide' }, t('Un seul essai : plus vous êtes près, plus vous gagnez de points.')), h('button', { type: 'submit', class: 'btn grand' }, t('Valider'))));
  },

  regler: (m, o) => [
    h('div', { class: 'deux-col' }, o.texte('Bonne réponse', 'bonne', { mode: 'decimal', placeholder: '32' }), o.texte('Unité', 'unite', { placeholder: 'm, marches, ans…' })),
    o.nombre('Marge pour avoir tous les points', 'marge', { min: 0, max: 100, unite: '%' }),
  ],
  verifier: (m) => (nombre(m.bonne) === null ? ['l’estimation n’a pas de bonne réponse (un nombre)'] : []),
  solution: (m) => `${m.bonne} ${m.unite || ''} ${t('(marge {n} %)', { n: m.marge || 10 })}`.replace(/ {2,}/g, ' '),
};
