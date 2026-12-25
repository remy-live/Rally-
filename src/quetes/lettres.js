import { h, t, tn, secouer } from '../epreuves/commun.js';
import { cle, normaliser } from '../noyau/texte.js';

export default {
  defaut: () => ({ mot: '' }),
  jouer(zone, q, ctx) {
    const trouvees = ctx.lettres(), total = ctx.lettresTotal();
    const tuiles = trouvees.map((l, i) => h('button', { type: 'button', class: 'tuile', onclick: () => { champ.value += l; tuiles[i].disabled = true; ctx.etat.saisie = champ.value; ctx.garder(); } }, l));
    const champ = h('input', { class: 'champ gros', maxlength: 30, autocomplete: 'off', placeholder: t('Le mot'), 'aria-label': t('Le mot'), value: ctx.etat.saisie || '', oninput: () => { ctx.etat.saisie = champ.value; ctx.garder(); tuiles.forEach((x) => { x.disabled = false; }); } });
    const essayer = (e) => {
      e.preventDefault();
      if (!champ.value.trim()) return;
      if (cle(champ.value) === cle(q.mot)) return ctx.valider({ texte: champ.value.trim() });
      secouer(champ);
      ctx.refuser(t('Ce n’est pas le bon mot.'));
    };
    zone.append(h('p', { class: 'aide' }, tn(trouvees.length, '{n} lettre ramassée sur {total}.', '{n} lettres ramassées sur {total}.', { total })), h('div', { class: 'tuiles' }, tuiles, Array.from({ length: Math.max(0, total - trouvees.length) }, () => h('span', { class: 'tuile vide' }, '?'))),
      h('form', { class: 'form-reponse', onsubmit: essayer }, champ, h('button', { type: 'submit', class: 'btn grand' }, t('Valider'))));
  },
  regler: (q, o) => [o.texte('Le mot à trouver', 'mot', { max: 30, placeholder: 'CLOCHER', apres: () => o.refaire() }),
    o.actionLettres?.(q),
    h('p', { class: 'aide' }, 'La lettre que donne une étape se règle dans sa fiche, sous « Récompense ».')],
  verifier(q, P) {
    const mot = normaliser(q.mot).replace(/ /g, '').toUpperCase();
    if (mot.length < 2) return ['la quête « Lettres ramassées » n’a pas de mot'];
    const dons = (P?.etapes || []).map((e) => normaliser(e.recompense?.lettre || '').toUpperCase()).filter(Boolean), reste = dons.slice();
    const manque = mot.split('').filter((l) => { const i = reste.indexOf(l); if (i < 0) return true; reste.splice(i, 1); return false; });
    return manque.length ? [`aucune étape ne donne ${manque.length > 1 ? 'les lettres' : 'la lettre'} ${manque.join(', ')} du mot caché`] : [];
  },
  solution: (q) => q.mot,
};
