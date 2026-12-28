import E from '../epreuves/alphabet.js';

/* La même chose que l'épreuve, à faire tout au long du chemin */
export default {
  defaut: () => ({ mot: '', validation: 'vote' }),
  jouer: (zone, q, ctx) => E.jouer(zone, q, { ...ctx, titre: q.nom, juste: (r) => ctx.valider({ texte: r.texte, preuves: r.preuves }) }),
  regler: (q, o) => E.regler(q, o),
  verifier: (q) => E.verifier(q),
  solution: (q) => E.solution(q),
};
