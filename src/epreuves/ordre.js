import { h, t, tn, valider, secouer, icone } from './commun.js';
import { melanger } from '../noyau/dom.js';
import { triable } from '../noyau/triable.js';

export default {
  defaut: () => ({ elements: ['', '', ''], images: [] }),

  jouer(zone, m, ctx) {
    const existe = m.elements.map((x, i) => i).filter((i) => String(m.elements[i] || '').trim() || m.images?.[i]);
    let ordre = ctx.etat.ordre;
    if (!ordre || ordre.length !== existe.length) {
      do ordre = melanger(existe); while (existe.length > 1 && ordre.every((x, k) => x === existe[k]));
      ctx.etat.ordre = ordre;
    }
    const liste = h('ol', { class: 'a-ranger' });
    const dessiner = () => {
      liste.replaceChildren(...ordre.map((i, k) => h('li', { dataset: { i } },
        h('span', { class: 'poignee', 'aria-hidden': 'true' }, icone('grip-vertical')),
        m.images?.[i] && h('img', { src: ctx.media(m.images[i]), alt: '' }), h('span', { class: 'texte' }, m.elements[i] || t('Image {n}', { n: k + 1 })),
        h('button', { type: 'button', class: 'btn rond discret', disabled: k === 0, 'aria-label': t('Monter'), onclick: () => bouger(k, k - 1) }, icone('chevron-up')),
        h('button', { type: 'button', class: 'btn rond discret', disabled: k === ordre.length - 1, 'aria-label': t('Descendre'), onclick: () => bouger(k, k + 1) }, icone('chevron-down')))));
    };
    const bouger = (a, b) => { ordre.splice(b, 0, ordre.splice(a, 1)[0]); ctx.garder(); dessiner(); };
    dessiner();
    triable(liste, { poignee: 'li', surDepot: bouger });
    zone.append(h('p', { class: 'aide' }, t('Faites glisser, ou utilisez les flèches.')), liste, valider(() => {
      const bien = ordre.filter((x, k) => m.elements[x] === m.elements[existe[k]] && (m.images?.[x] || null) === (m.images?.[existe[k]] || null)).length;
      if (bien === ordre.length) return ctx.juste({ detail: t('Bon ordre') });
      secouer(liste);
      ctx.faux({ message: tn(bien, '{n} élément sur {total} à la bonne place.', '{n} éléments sur {total} à la bonne place.', { total: ordre.length }) });
    }));
  },

  regler: (m, o) => [o.liste('Les éléments, dans le bon ordre', 'elements', { images: 'images', ajouter: 'Ajouter un élément', max: 8, min: 2, aide: 'L’appli les mélange pour les joueurs.' })],
  verifier: (m) => (m.elements.filter((x, i) => String(x || '').trim() || m.images?.[i]).length < 2 ? ['la remise en ordre a besoin d’au moins deux éléments'] : []),
  solution: (m) => m.elements.map((x, i) => x || (m.images?.[i] ? t('Image {n}', { n: i + 1 }) : '')).filter(Boolean).join(' → '),
};
