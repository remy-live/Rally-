import { h, tn, icone } from '../epreuves/commun.js';

export default {
  defaut: () => ({ cases: ['un chat', 'une girouette', 'une boîte aux lettres', 'une porte bleue', 'une fontaine', 'un banc', 'une date gravée', 'un vélo', 'une plaque de rue'], photo: true, validation: 'honneur' }),
  jouer(zone, q, ctx) {
    const cases = q.cases.filter((c) => c.trim()), e = ctx.etat, faites = (e.faites ||= {}), cote = cases.length <= 4 ? 2 : 3;
    const bilan = h('p', { class: 'aide', role: 'status' });
    const maj = () => {
      const n = cases.filter((_, i) => faites[i]).length;
      bilan.textContent = tn(n, '{n} case sur {total}. Les points se gagnent case par case.', '{n} cases sur {total}. Les points se gagnent case par case.', { total: cases.length });
      ctx.avancer(n / cases.length, { preuves: Object.values(faites).filter((x) => x !== true), texte: cases.filter((_, i) => faites[i]).join(', ') });
    };
    const grille = h('div', { class: ['bingo', q.photo === false && 'honneur'], style: { '--n': cote } }, cases.map((c, i) => {
      const img = h('img', { alt: '', hidden: true }), b = h('button', { type: 'button', class: faites[i] ? 'fait' : '', 'aria-pressed': String(!!faites[i]), onclick: async () => {
        if (q.photo === false) {
          faites[i] ? delete faites[i] : (faites[i] = true);
          b.classList.toggle('fait', !!faites[i]);
        } else {
          const p = await ctx.photo({ titre: c });
          if (!p) return;
          if (faites[i]) ctx.jeter(faites[i]);
          faites[i] = p.id;
          img.src = p.url;
          img.hidden = false;
          b.classList.add('fait');
        }
        b.setAttribute('aria-pressed', String(!!faites[i]));
        ctx.garder();
        maj();
      } }, img, h('span', c), h('i', q.photo === false ? icone('check', 46) : icone('camera', 18)));
      if (faites[i] && faites[i] !== true) ctx.adressePhoto(faites[i]).then((u) => { if (u) { img.src = u; img.hidden = false; } });
      return b;
    }));
    bilan.textContent = tn(Object.keys(faites).length, '{n} case sur {total}. Les points se gagnent case par case.', '{n} cases sur {total}. Les points se gagnent case par case.', { total: cases.length });
    zone.append(grille, bilan);
  },
  regler: (q, o) => [o.liste('Les cases', 'cases', { ajouter: 'Ajouter une case', max: 16, min: 2, placeholder: 'un chat' }), o.coche('Une photo par case', 'photo', { aide: 'Sinon, on coche sur l’honneur' })],
  verifier: (q) => (q.cases.filter((c) => c.trim()).length < 2 ? ['le bingo n’a pas assez de cases'] : []),
  solution: (q) => q.cases.filter(Boolean).join(', '),
};
