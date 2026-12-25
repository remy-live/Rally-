import { h, t, valider, consigneValidation } from './commun.js';
import { VALIDATIONS } from './catalogue.js';

export default {
  defaut: () => ({ max: 140, validation: 'vote' }),

  jouer(zone, m, ctx) {
    const reste = h('span', { class: 'aide' });
    const champ = h('textarea', { class: 'champ', rows: 3, maxlength: m.max || 140, 'aria-label': t('Votre texte'), value: ctx.etat.texte || '', oninput: () => { ctx.etat.texte = champ.value; ctx.garder(); maj(); } });
    const ok = valider(() => ctx.juste({ texte: champ.value.trim(), detail: champ.value.trim() }));
    const maj = () => { ok.disabled = champ.value.trim().length < 2; reste.textContent = `${champ.value.length}/${m.max || 140}`; };
    const info = consigneValidation(m.validation);
    zone.append(champ, reste, info ? h('p', { class: 'aide' }, info) : '', ok);
    maj();
  },

  regler: (m, o) => [o.nombre('Longueur maximale', 'max', { min: 20, max: 500, unite: 'caractères' }), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: () => [],
  solution: () => 'Texte libre',
};
