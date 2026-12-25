import { chargerEpreuve, EPREUVES } from '../epreuves/catalogue.js';
import { h, t } from '../epreuves/commun.js';

export default {
  defaut: () => ({ epreuve: { type: 'photo', face: 'arriere', nombre: 1, legende: false, validation: 'honneur' } }),
  async jouer(zone, q, ctx) {
    const m = await chargerEpreuve(q.epreuve.type);
    return m.jouer(zone, q.epreuve, {
      ...ctx,
      titre: q.nom,
      juste: (r = {}) => ctx.valider({ part: r.part ?? 1, texte: r.texte || r.detail || '', preuves: r.preuves || [], bilan: r.bilan }),
      faux: ({ message, silencieux } = {}) => { if (!silencieux) ctx.refuser(message || t('Ce n’est pas ça. Essayez encore.')); },
    });
  },
  regler(q, o) {
    return [
      o.choixEpreuve(q),
      h('div', { class: 'sous-reglages' }, o.reglagesEpreuve(q.epreuve)),
    ];
  },
  verifier: (q) => (EPREUVES[q.epreuve?.type] ? [] : ['l’épreuve bonus n’est pas choisie']),
  solution: (q) => EPREUVES[q.epreuve?.type]?.nom || '',
};
