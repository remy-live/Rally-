import { h, t, valider, casePhoto } from '../epreuves/commun.js';
import { VALIDATIONS } from '../epreuves/catalogue.js';

export default {
  defaut: () => ({ max: 4, validation: 'vote' }),
  jouer(zone, q, ctx) {
    const e = ctx.etat, max = Math.min(6, Math.max(2, +q.max || 4)), photos = (e.photos ||= []);
    const champ = h('input', { class: 'champ gros', maxlength: 60, placeholder: t('Le mot à deviner'), 'aria-label': t('Le mot à deviner'), value: e.mot || '', oninput: () => { e.mot = champ.value; ctx.garder(); maj(); } });
    const grille = h('div', { class: 'cases rebus' });
    const dessiner = () => grille.replaceChildren(...Array.from({ length: Math.min(max, photos.length + 1) }, (_, i) => {
      const c = casePhoto({ petite: true, url: null, titre: t('Image {n}', { n: i + 1 }), prendre: async () => {
        const p = await ctx.photo({ titre: t('Image {n}', { n: i + 1 }) });
        if (!p) return null;
        if (photos[i]) ctx.jeter(photos[i]);
        photos[i] = p.id;
        ctx.garder();
        dessiner();
        maj();
        return p.url;
      } });
      if (photos[i]) ctx.adressePhoto(photos[i]).then((u) => u && c.montrer(u));
      return c;
    }));
    const ok = valider(() => ctx.valider({ texte: champ.value.trim(), preuves: photos.slice(), rebus: true }));
    const maj = () => { ok.disabled = photos.length < 2 || !champ.value.trim(); };
    dessiner();
    maj();
    zone.append(grille, champ, h('p', { class: 'aide' }, t('Les autres équipes devineront votre mot à la fin.')), ok);
  },
  regler: (q, o) => [o.nombre('Nombre de photos au plus', 'max', { min: 2, max: 6 }), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: () => [],
  solution: () => 'Rébus libre',
};
