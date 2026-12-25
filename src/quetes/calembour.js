import { h, t, valider, casePhoto, consigneValidation } from '../epreuves/commun.js';
import { VALIDATIONS } from '../epreuves/catalogue.js';

export default {
  defaut: () => ({ photo: true, validation: 'vote' }),
  jouer(zone, q, ctx) {
    const e = ctx.etat;
    const champ = h('textarea', { class: 'champ', rows: 2, maxlength: 160, 'aria-label': t('Votre jeu de mots'), placeholder: t('Votre jeu de mots'), value: e.texte || '', oninput: () => { e.texte = champ.value; ctx.garder(); maj(); } });
    const c = q.photo !== false && casePhoto({ url: null, titre: t('Photographier ce qui vous inspire'), prendre: async () => {
      const p = await ctx.photo({ titre: q.nom });
      if (!p) return null;
      if (e.photo) ctx.jeter(e.photo);
      e.photo = p.id;
      ctx.garder();
      maj();
      return p.url;
    } });
    if (c && e.photo) ctx.adressePhoto(e.photo).then((u) => u && c.montrer(u));
    const ok = valider(() => ctx.valider({ texte: champ.value.trim(), preuves: e.photo ? [e.photo] : [] }));
    const maj = () => { ok.disabled = champ.value.trim().length < 2 || (q.photo !== false && !e.photo); };
    const info = consigneValidation(q.validation);
    zone.append(...[c, champ, info && h('p', { class: 'aide' }, info), ok].filter(Boolean));
    maj();
  },
  regler: (q, o) => [o.coche('Demander une photo', 'photo'), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: () => [],
  solution: () => 'Jeu de mots libre',
};
