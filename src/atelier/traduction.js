/* La version anglaise : proposée automatiquement, relue et corrigée à la main. */
import { h, bouton, message, dialogue } from '../noyau/dom.js';
import { textes } from '../noyau/langue.js';
import { traduireTexte } from '../services/lieux.js';
import { carte } from './formulaire.js';

export function traductionCarte(A) {
  const { projet } = A, vers = () => (projet.P.langue === 'en' ? 'fr' : 'en'), nom = () => (vers() === 'en' ? 'anglaise' : 'française');
  const etat = () => { const T = projet.P.traductions[vers()] || {}, l = textes(projet.P); const n = l.filter((x) => T[x.cle]?.trim()).length; return n ? `${n} texte${n > 1 ? 's' : ''} sur ${l.length}` : 'pas encore'; };
  const c = carte('r.langue', 'languages', `Version ${nom()}`, etat(), () => {
    const z = h('div', { class: 'pile' });
    const d = () => { c.resumer(etat()); z.replaceChildren(h('p', { class: 'aide' }, 'Les joueurs choisiront leur langue. La traduction automatique donne une première version, à relire.'), bouton('Traduire et relire', { icone: 'languages', classe: 'secondaire', onclick: async () => { await relire(A, vers()); d(); } }), projet.P.traductions[vers()] && bouton(`Enlever la version ${nom()}`, { classe: 'discret petit', onclick: () => { projet.changer((P) => { delete P.traductions[vers()]; }); d(); } }) || ''); };
    d();
    return z;
  });
  return c;
}
function relire(A, vers) {
  const { projet } = A, de = projet.P.langue;
  return dialogue({
    titre: vers === 'en' ? 'Version anglaise' : 'Version française', large: true, boutons: [{ texte: 'Fermer', valeur: true }],
    corps: (_, d) => {
      const l = textes(projet.P), T = () => projet.P.traductions[vers] || {}, champs = new Map();
      let stop = false;
      d.addEventListener('close', () => { stop = true; });
      const lignes = l.map((x) => {
        const c = h(x.long ? 'textarea' : 'input', { class: 'champ', ...(x.long ? { rows: Math.min(8, Math.ceil(x.texte.length / 46)) } : {}), value: T()[x.cle] || '', 'aria-label': x.nom, oninput: () => projet.changer((P) => { (P.traductions[vers] ||= {})[x.cle] = c.value; }, `tr.${x.cle}`) });
        champs.set(x.cle, c);
        return h('div', { class: 'ligne-trad' }, h('div', h('small', x.nom), h('p', x.texte)), h('div', c, x.manuel && h('small', { class: 'aide' }, 'À choisir vous-même : les joueurs n’auront que ces lettres.')));
      });
      const b = bouton('Traduire ce qui manque', { icone: 'wand-sparkles', onclick: async () => {
        b.disabled = true;
        let n = 0;
        for (const x of l) {
          if (stop) return;
          if (T()[x.cle]?.trim() || x.manuel) continue;
          try {
            // Une liste (propositions…) se traduit morceau par morceau, pour garder le compte
            const r = x.texte.includes(' | ') ? (await Promise.all(x.texte.split(' | ').map((y) => (y.trim() ? traduireTexte(y, de, vers) : y)))).join(' | ') : await traduireTexte(x.texte, de, vers);
            projet.changer((P) => { (P.traductions[vers] ||= {})[x.cle] = r; }, 'traduction');
            champs.get(x.cle).value = r;
            b.lastChild.textContent = `${++n} traduits…`;
          } catch (e) { console.warn(e); message(n ? `Traduction arrêtée après ${n} textes : le service a une limite par jour. Reprenez demain, ou finissez à la main.` : 'La traduction automatique ne répond pas. Vous pouvez écrire à la main.', { type: 'erreur', duree: 7000 }); break; }
        }
        b.disabled = false;
        b.lastChild.textContent = 'Traduire ce qui manque';
        if (n) message(`${n} textes traduits. Relisez-les.`, { type: 'succes' });
      } });
      return [h('p', { class: 'aide' }, 'La traduction passe par MyMemory, un service gratuit et public : n’y envoyez rien de personnel. Dans une liste, gardez les barres |. Les réponses d’origine restent acceptées.'), b, h('div', { class: 'traductions' }, lignes)];
    },
  });
}
