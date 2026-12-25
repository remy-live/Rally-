import { h, t, valider, casePhoto, secouer } from '../epreuves/commun.js';
import { nombre, nbFr } from '../noyau/texte.js';

const SIGNE = { somme: '+', produit: '×' };
export const calculer = (v, operation) => v.reduce((a, b) => (operation === 'produit' ? a * b : a + b));
export default {
  defaut: () => ({ nombre: 3, operation: 'somme', cible: 100, photo: true }),
  jouer(zone, q, ctx) {
    const n = Math.min(6, Math.max(2, +q.nombre || 3)), e = ctx.etat, vals = (e.valeurs ||= Array(n).fill('')), photos = (e.photos ||= []);
    const total = h('b');
    const ok = valider(() => {
      const v = vals.map(nombre);
      if (Math.abs(calculer(v, q.operation) - q.cible) < 1e-6) return ctx.valider({ texte: `${vals.join(` ${SIGNE[q.operation] || '+'} `)} = ${q.cible}`, preuves: photos.filter(Boolean) });
      secouer(ligne);
      ctx.refuser(t('Le résultat n’est pas {n}.', { n: nbFr(q.cible) }));
    });
    const maj = () => {
      const v = vals.map(nombre), complet = v.every((x) => x !== null);
      total.textContent = `= ${complet ? nbFr(calculer(v, q.operation), 2) : '?'}`;
      ok.disabled = !complet || (q.photo !== false && photos.filter(Boolean).length < n);
    };
    const ligne = h('div', { class: 'calcul' }, vals.map((v, i) => {
      const champ = h('input', { class: 'champ gros', inputmode: 'numeric', maxlength: 7, value: v, 'aria-label': t('Nombre {n}', { n: i + 1 }), oninput: () => { vals[i] = champ.value; ctx.garder(); maj(); } });
      const c = q.photo !== false && casePhoto({ petite: true, url: null, titre: '', prendre: async () => {
        const p = await ctx.photo({ titre: t('Nombre {n}', { n: i + 1 }) });
        if (!p) return null;
        if (photos[i]) ctx.jeter(photos[i]);
        photos[i] = p.id;
        ctx.garder();
        maj();
        return p.url;
      } });
      if (c && photos[i]) ctx.adressePhoto(photos[i]).then((u) => u && c.montrer(u));
      return [i > 0 && h('i', SIGNE[q.operation] || '+'), h('div', champ, c)];
    }));
    maj();
    zone.append(ligne, h('p', { class: 'calcul-total' }, total), q.photo !== false ? h('p', { class: 'aide' }, t('Une photo de chaque nombre sert de preuve.')) : '', ok);
  },
  regler: (q, o) => [
    h('div', { class: 'deux-col' }, o.nombre('Combien de nombres', 'nombre', { min: 2, max: 6 }), o.choix('Opération', 'operation', [['somme', 'Somme'], ['produit', 'Produit']])),
    o.nombre('Résultat à atteindre', 'cible', { min: 1, max: 1000000 }),
    o.coche('Demander une photo de chaque nombre', 'photo'),
  ],
  verifier: (q) => (+q.cible > 0 ? [] : ['la collecte n’a pas de résultat à atteindre']),
  solution: (q) => `${q.nombre} nombres, ${q.operation === 'produit' ? 'produit' : 'somme'} ${q.cible}`,
};
