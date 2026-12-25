import { h, t, valider, casePhoto, consigneValidation } from './commun.js';
import { VALIDATIONS } from './catalogue.js';

export default {
  defaut: () => ({ face: 'arriere', nombre: 1, legende: false, validation: 'honneur' }),

  jouer(zone, m, ctx) {
    const n = Math.min(6, Math.max(1, +m.nombre || 1)), prises = (ctx.etat.photos ||= []);
    const ok = valider(() => ctx.juste({ preuves: prises.filter(Boolean).slice(), detail: (legende?.value || '').trim(), legende: (legende?.value || '').trim() }), t('Valider'));
    const maj = () => { ok.disabled = prises.filter(Boolean).length < n; };
    const legende = !m.legende ? null : h('input', { class: 'champ', maxlength: 140, placeholder: t('Une légende ?'), value: ctx.etat.legende || '', 'aria-label': t('Légende'), oninput: () => { ctx.etat.legende = legende.value; ctx.garder(); } });
    const cases = Array.from({ length: n }, (_, i) => casePhoto({
      petite: n > 1, url: null,
      prendre: async () => {
        const p = await ctx.photo({ face: m.face, titre: ctx.titre });
        if (!p) return null;
        if (prises[i]) ctx.jeter(prises[i]);
        prises[i] = p.id;
        ctx.garder();
        maj();
        return p.url;
      },
    }));
    prises.forEach((id, i) => id && ctx.adressePhoto(id).then((u) => u && cases[i].montrer(u)));
    const info = consigneValidation(m.validation);
    zone.append(n > 1 ? h('div', { class: 'cases' }, cases) : cases[0], legende || '', info ? h('p', { class: 'aide' }, info) : '', ok);
    maj();
  },

  regler: (m, o) => [
    o.choix('Appareil photo', 'face', [['arriere', 'Devant soi'], ['avant', 'Selfie']]),
    o.nombre('Nombre de photos', 'nombre', { min: 1, max: 6 }),
    o.coche('Demander une légende', 'legende'),
    o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS)),
  ],
  verifier: () => [],
  solution: (m) => `Photo (${VALIDATIONS[m.validation || 'honneur'].toLowerCase()})`,
};
