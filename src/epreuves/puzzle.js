import { h, t, secouer } from './commun.js';
import { melanger } from '../noyau/dom.js';
import { jingle } from '../noyau/sons.js';

export default {
  defaut: () => ({ image: null, taille: 3 }),

  jouer(zone, m, ctx) {
    const n = Math.min(6, Math.max(2, +m.taille || 3)), total = n * n, src = ctx.media(m.image || ctx.etape?.photo);
    let place = ctx.etat.place;
    if (!place || place.length !== total) {
      const base = [...Array(total).keys()];
      do place = melanger(base); while (place.some((x, i) => x === i) && total > 3);
      ctx.etat.place = place;
    }
    let choisi = null;
    const grille = h('div', { class: 'puzzle', style: { '--n': n } });
    const dessiner = () => grille.replaceChildren(...place.map((piece, i) => {
      const x = piece % n, y = Math.floor(piece / n);
      return h('button', { type: 'button', class: [choisi === i && 'choisi', piece === i && 'bien'], 'aria-label': t('Pièce {n}', { n: i + 1 }), 'aria-pressed': String(choisi === i), style: { backgroundImage: `url("${src}")`, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: `${(x / (n - 1)) * 100}% ${(y / (n - 1)) * 100}%` }, onclick: () => toucher(i) });
    }));
    const toucher = (i) => {
      if (ctx.fini()) return;
      if (choisi === null) choisi = i;
      else {
        if (choisi !== i) { [place[choisi], place[i]] = [place[i], place[choisi]]; jingle('tic'); ctx.garder(); }
        choisi = null;
      }
      dessiner();
      if (place.every((x, k) => x === k)) { grille.classList.add('complet'); ctx.juste({ detail: t('Puzzle reconstitué'), delai: 900 }); }
    };
    const im = new Image();
    im.onload = () => { grille.style.aspectRatio = `${im.naturalWidth} / ${im.naturalHeight}`; };
    im.onerror = () => secouer(grille);
    im.src = src;
    dessiner();
    zone.append(h('p', { class: 'aide' }, t('Touchez deux pièces pour les échanger.')), grille);
  },

  regler: (m, o) => [
    o.media('L’image', 'image', { aide: 'Vide : la photo de l’étape' }),
    o.choix('Nombre de pièces', 'taille', [[2, '4'], [3, '9'], [4, '16'], [5, '25']], { nombre: true }),
  ],
  verifier: (m, e) => (m.image || e?.photo ? [] : ['le puzzle n’a pas d’image']),
  solution: () => 'Image reconstituée',
};
