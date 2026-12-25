import { h, t, valider, secouer, icone } from './commun.js';
import { jingle } from '../noyau/sons.js';

const propre = (c) => String(c || '').toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '').slice(0, 8);
export default {
  defaut: () => ({ code: '' }),

  jouer(zone, m, ctx) {
    const code = propre(m.code), lettres = /[A-Z]/.test(code), jeu = lettres ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' + (/\d/.test(code) ? '0123456789' : '') : '0123456789';
    const roues = ctx.etat.roues?.length === code.length ? ctx.etat.roues : Array(code.length).fill(0);
    ctx.etat.roues = roues;
    const corps = h('div', { class: 'cadenas', style: { '--n': code.length } });
    const vues = roues.map((v, k) => {
      const face = h('b', { 'aria-live': 'polite' }, jeu[v]);
      const tourner = (d) => { roues[k] = (roues[k] + d + jeu.length) % jeu.length; face.textContent = jeu[roues[k]]; jingle('tic'); ctx.garder(); };
      let y0 = null;
      const roue = h('div', { class: 'roue' },
        h('button', { type: 'button', 'aria-label': t('Roue {n} : suivant', { n: k + 1 }), onclick: () => tourner(1) }, icone('chevron-up', 26)),
        h('div', { class: 'roue-face', onpointerdown: (e) => { y0 = e.clientY; e.target.setPointerCapture?.(e.pointerId); }, onpointermove: (e) => { if (y0 != null && Math.abs(e.clientY - y0) > 26) { tourner(e.clientY > y0 ? -1 : 1); y0 = e.clientY; } }, onpointerup: () => { y0 = null; }, onpointercancel: () => { y0 = null; } }, face),
        h('button', { type: 'button', 'aria-label': t('Roue {n} : précédent', { n: k + 1 }), onclick: () => tourner(-1) }, icone('chevron-down', 26)));
      return roue;
    });
    corps.append(h('div', { class: 'anse', 'aria-hidden': 'true' }), h('div', { class: 'cadenas-corps' }, vues));
    zone.append(corps, valider(() => {
      const essai = roues.map((v) => jeu[v]).join('');
      if (essai === code) { corps.classList.add('ouvert'); return ctx.juste({ detail: essai, delai: 700 }); }
      secouer(corps);
      ctx.faux({ message: t('Le cadenas ne s’ouvre pas.'), reponse: essai });
    }, t('Ouvrir')));
  },

  regler: (m, o) => [o.texte('Le code', 'code', { placeholder: '1081 ou LION', max: 8, aide: 'De 2 à 8 chiffres ou lettres.' })],
  verifier: (m) => (propre(m.code).length < 2 ? ['le cadenas n’a pas de code (2 caractères au moins)'] : []),
  solution: (m) => propre(m.code),
};
