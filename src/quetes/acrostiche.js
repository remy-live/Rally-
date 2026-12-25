import { h, t, valider, casePhoto, secouer } from '../epreuves/commun.js';
import { normaliser } from '../noyau/texte.js';
import { VALIDATIONS } from '../epreuves/catalogue.js';

export const lettresDe = (mot) => normaliser(mot).replace(/ /g, '').toUpperCase().slice(0, 10).split('');
/* « l'arbre » commence bien par A : on ignore l'article */
export const commencePar = (mot, lettre) => {
  const m = normaliser(mot).replace(/^(?:l|le|la|les|un|une|des|du|the|a|an) (?=.)/, '');
  return m[0]?.toUpperCase() === lettre;
};
export default {
  defaut: () => ({ mot: 'RALLYE', photo: true, validation: 'honneur' }),
  jouer(zone, q, ctx) {
    const lettres = lettresDe(q.mot), e = ctx.etat, l = e.lignes?.length === lettres.length ? e.lignes : (e.lignes = lettres.map(() => ({ mot: '', photo: null })));
    const ok = valider(() => {
      const faux = lettres.findIndex((x, i) => !commencePar(l[i].mot, x));
      if (faux >= 0) { secouer(liste.children[faux]); return ctx.dire(t('Ligne {l} : le mot doit commencer par {l}.', { l: lettres[faux] })); }
      ctx.valider({ texte: l.map((x) => x.mot.trim()).join(', '), preuves: l.map((x) => x.photo).filter(Boolean) });
    });
    const maj = () => { ok.disabled = l.some((x) => !x.mot.trim() || (q.photo !== false && !x.photo)); };
    const liste = h('ol', { class: 'acrostiche' }, lettres.map((x, i) => {
      const champ = h('input', { class: 'champ', maxlength: 40, value: l[i].mot, placeholder: `${x}…`, 'aria-label': t('Mot qui commence par {l}', { l: x }), oninput: () => { l[i].mot = champ.value; ctx.garder(); maj(); } });
      const c = q.photo !== false && casePhoto({ petite: true, url: null, titre: '', prendre: async () => {
        const p = await ctx.photo({ titre: t('Quelque chose qui commence par {l}', { l: x }) });
        if (!p) return null;
        if (l[i].photo) ctx.jeter(l[i].photo);
        l[i].photo = p.id;
        ctx.garder();
        maj();
        return p.url;
      } });
      if (c && l[i].photo) ctx.adressePhoto(l[i].photo).then((u) => u && c.montrer(u));
      return h('li', h('b', x), champ, c);
    }));
    maj();
    zone.append(liste, ok);
  },
  regler: (q, o) => [o.texte('Le mot', 'mot', { max: 10, placeholder: 'RALLYE' }), o.coche('Une photo par lettre', 'photo'), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: (q) => (lettresDe(q.mot).length < 2 ? ['l’acrostiche n’a pas de mot'] : []),
  solution: (q) => lettresDe(q.mot).join(' '),
};
