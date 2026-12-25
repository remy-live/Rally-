import { h, t, valider, consigneValidation } from '../epreuves/commun.js';
import { cle } from '../noyau/texte.js';
import { VALIDATIONS } from '../epreuves/catalogue.js';

/* Quels mots imposés manquent dans la phrase ? */
export function manquants(phrase, mots) {
  const p = ` ${cle(phrase)} `;
  return mots.filter((m) => m.trim() && !p.includes(cle(m)));
}
export default {
  defaut: () => ({ mots: ['', '', ''], validation: 'vote' }),
  jouer(zone, q, ctx) {
    const mots = q.mots.filter((m) => m.trim());
    const etiquettes = mots.map((m) => h('span', { class: 'mot' }, m));
    const champ = h('textarea', { class: 'champ', rows: 3, maxlength: 240, 'aria-label': t('Votre phrase'), value: ctx.etat.texte || '', oninput: () => { ctx.etat.texte = champ.value; ctx.garder(); maj(); } });
    const ok = valider(() => ctx.valider({ texte: champ.value.trim() }));
    const maj = () => { const m = manquants(champ.value, mots); etiquettes.forEach((x, i) => x.classList.toggle('fait', !m.includes(mots[i]))); ok.disabled = !champ.value.trim() || m.length > 0; };
    const info = consigneValidation(q.validation);
    zone.append(h('div', { class: 'mots' }, etiquettes), champ, info ? h('p', { class: 'aide' }, info) : '', ok);
    maj();
  },
  regler: (q, o) => [o.liste('Les mots imposés', 'mots', { ajouter: 'Ajouter un mot', max: 6, min: 1, placeholder: 'girouette' }), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: (q) => (q.mots.some((m) => m.trim()) ? [] : ['la phrase imposée n’a aucun mot']),
  solution: (q) => q.mots.filter(Boolean).join(', '),
};
