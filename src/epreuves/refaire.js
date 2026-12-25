import { h, t, valider, casePhoto, consigneValidation } from './commun.js';
import { VALIDATIONS } from './catalogue.js';

export default {
  defaut: () => ({ image: null, validation: 'honneur' }),

  jouer(zone, m, ctx) {
    const modele = ctx.media(m.image || ctx.etape?.photo);
    const ok = valider(() => ctx.juste({ preuves: [ctx.etat.photo], detail: '' }));
    ok.disabled = !ctx.etat.photo;
    const c = casePhoto({ url: null, titre: t('Refaire cette photo'), prendre: async () => {
      const p = await ctx.photo({ face: 'arriere', titre: t('Alignez les deux images'), calque: modele });
      if (!p) return null;
      if (ctx.etat.photo) ctx.jeter(ctx.etat.photo);
      ctx.etat.photo = p.id;
      ctx.garder();
      ok.disabled = false;
      return p.url;
    } });
    if (ctx.etat.photo) ctx.adressePhoto(ctx.etat.photo).then((u) => u && c.montrer(u));
    const info = consigneValidation(m.validation);
    zone.append(h('div', { class: 'comparer' }, h('figure', h('img', { src: modele, alt: t('Photo d’origine') }), h('figcaption', t('L’originale'))), h('figure', c, h('figcaption', t('La vôtre')))), info ? h('p', { class: 'aide' }, info) : '', ok);
  },

  regler: (m, o) => [o.media('La photo à refaire', 'image', { aide: 'Vide : la photo de l’étape' }), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: (m, e) => (m.image || e?.photo ? [] : ['il manque la photo à refaire']),
  solution: () => 'La même photo',
};
