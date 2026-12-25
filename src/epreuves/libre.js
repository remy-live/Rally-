import { h, t, secouer } from './commun.js';
import { comparer, nombre } from '../noyau/texte.js';

export default {
  defaut: () => ({ bonnes: [''], tolerance: true }),

  jouer(zone, m, ctx) {
    const chiffres = m.bonnes.filter((b) => String(b).trim()).every((b) => nombre(b) !== null);
    const champ = h('input', { class: 'champ gros', type: 'text', inputmode: chiffres ? 'decimal' : 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': t('Votre réponse'), placeholder: chiffres ? t('Un nombre') : t('Votre réponse'), value: ctx.etat.saisie || '', oninput: () => { ctx.etat.saisie = champ.value; ctx.garder(); } });
    const essayer = (e) => {
      e.preventDefault();
      if (!champ.value.trim()) return champ.focus();
      const r = comparer(champ.value, m.bonnes, { tolerance: m.tolerance !== false });
      if (r === 'juste') { champ.blur(); return ctx.juste({ detail: champ.value.trim() }); }
      secouer(champ);
      ctx.faux({ message: r === 'presque' ? t('Vous y êtes presque : vérifiez l’orthographe.') : t('Ce n’est pas ça. Essayez encore.'), reponse: champ.value.trim() });
      champ.select();
    };
    zone.append(h('form', { class: 'form-reponse', onsubmit: essayer }, champ, h('button', { type: 'submit', class: 'btn grand' }, t('Valider'))));
  },

  regler: (m, o) => [
    o.liste('Réponses acceptées', 'bonnes', { ajouter: 'Ajouter une autre écriture', placeholder: 'lion', aide: 'Les accents, les majuscules, l’article et le pluriel ne comptent pas.' }),
    o.coche('Accepter une petite faute de frappe', 'tolerance'),
  ],
  verifier: (m) => (m.bonnes.some((b) => String(b).trim()) ? [] : ['la réponse écrite n’a pas de solution']),
  solution: (m) => m.bonnes.filter((b) => String(b).trim()).join(` ${t('ou')} `),
};
