/* Le bilan après coup : pour chaque étape, ce qui a pris du temps, ce qui a bloqué, et ce qu'on peut changer.
   analyser() ne fait que des calculs et se teste avec npm test. */
import { h, icone } from '../noyau/dom.js';
import { dureeTexte, nbFr } from '../noyau/texte.js';
import { tn } from '../noyau/langue.js';

const court = (s) => (s < 90 ? `${Math.round(s)} s` : dureeTexte(s * 1000));

export const mediane = (l) => { const s = l.filter((x) => x > 0).sort((a, b) => a - b), k = s.length >> 1; return s.length ? (s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) : 0; };
const moyenne = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0);
const RAPIDES = new Set(['choix', 'libre', 'ordre', 'cadenas', 'estimation', 'trouver']); // là où « trop vite » veut dire « trop facile »

/* resultats : les « r » reçus des équipes (voir resultat() dans partie.js) : r.r[k] = [état, points, erreurs, indices, secondes pour trouver, secondes sur l'épreuve] */
export function analyser(P, resultats) {
  const etapes = P.etapes.map((e, k) => {
    const l = resultats.map((r) => r.r?.[k]).filter((x) => x && x[0] !== 'n'), finis = l.filter((x) => 'fpi'.includes(x[0])), n = finis.length;
    const de = (c) => finis.filter((x) => x[0] === c).length;
    return { e, k, n, vues: l.length, faites: de('f'), passees: de('p'), impossibles: de('i'), erreurs: moyenne(finis.map((x) => x[2] || 0)), indices: moyenne(finis.map((x) => x[3] || 0)), chercher: mediane(finis.map((x) => x[4] || 0)), repondre: mediane(finis.filter((x) => x[0] === 'f').map((x) => x[5] || 0)) };
  });
  const usuel = mediane(etapes.map((x) => x.chercher));
  for (const x of etapes) x.avis = avisDe(x, usuel);
  const finies = resultats.filter((r) => r.z);
  return { etapes, equipes: resultats.length, finies: finies.length, duree: mediane((finies.length ? finies : resultats).map((r) => r.d)), points: mediane(resultats.map((r) => r.p)), max: Math.max(0, ...resultats.map((r) => r.m || 0)), aRevoir: etapes.filter((x) => x.avis.some((a) => a.niveau === 'revoir')) };
}
function avisDe(x, usuel) {
  if (!x.n) return [{ niveau: 'rien', texte: 'Aucune équipe ne l’a terminée.' }];
  const l = [], dire = (niveau, texte, conseil) => l.push({ niveau, texte, conseil }), eq = (n) => `${n} équipe${n > 1 ? 's' : ''} sur ${x.n}`, libre = x.e.repondre.length === 1 && x.e.repondre[0].type === 'libre';
  if (x.impossibles) dire('revoir', `Signalée impossible par ${eq(x.impossibles)}.`, 'Allez voir : lieu fermé, QR arraché, position mal placée ?');
  if (x.passees && x.passees / x.n >= 0.3) dire('revoir', `Trop dure : ${eq(x.passees)} l’${x.passees > 1 ? 'ont' : 'a'} passée.`, x.e.indices.length ? 'Donnez plus dans le premier indice, ou proposez aussi un QCM.' : 'Ajoutez un indice, ou proposez un QCM en plus.');
  if (x.erreurs >= 2) dire('revoir', `Beaucoup d’essais ratés : ${nbFr(x.erreurs)} par équipe.`, libre ? 'Acceptez d’autres façons d’écrire la réponse, ou précisez la question.' : 'La question est peut-être ambiguë : faites-la relire.');
  if (x.chercher >= 360 && usuel && x.chercher > usuel * 2) dire('revoir', `Longue à trouver : ${court(x.chercher)}.`, 'Ajoutez une photo, ou précisez le chemin.');
  if (x.repondre >= 480) dire('revoir', `On y reste ${court(x.repondre)}.`, 'C’est là que les équipes s’attendent : raccourcissez, ou passez en départs décalés.');
  if (!l.length && x.n >= 3 && x.faites === x.n && !x.erreurs && !x.indices && x.repondre && x.repondre < 25 && RAPIDES.has(x.e.repondre[0]?.type)) dire('facile', 'Peut-être trop facile : tout le monde a trouvé, très vite.', 'Parfait pour démarrer, dommage à la fin.');
  if (!l.length) dire('bien', x.n < 3 ? 'Rien à signaler, mais peu d’équipes l’ont jouée.' : 'Bien dosée.');
  return l;
}

/* ---------- L'écran ---------- */
export function ecranBilan(P, resultats) {
  if (!resultats.length) return h('div', { class: 'vide' }, icone('chart-column', 44), h('h2', 'Pas encore de bilan'), h('p', 'Il se remplit quand les équipes jouent, en direct ou en scannant leur résultat à la fin.'));
  const B = analyser(P, resultats), pire = Math.max(1, ...B.etapes.map((x) => x.chercher + x.repondre)), temps = B.etapes.some((x) => x.chercher || x.repondre);
  const barre = (x) => temps && x.chercher + x.repondre > 0 && h('div', { class: 'bilan-temps' }, h('div', { class: 'bilan-barre', style: { width: `${Math.max(4, ((x.chercher + x.repondre) / pire) * 100)}%` } }, x.chercher > 0 && h('i', { class: 'b-chercher', style: { flexGrow: x.chercher } }), x.repondre > 0 && h('i', { class: 'b-repondre', style: { flexGrow: x.repondre } })), h('small', [x.chercher && `${court(x.chercher)} pour y aller`, x.repondre && `${court(x.repondre)} sur place`].filter(Boolean).join(' · ')));
  return h('div', { class: 'bilan' },
    h('ul', { class: 'bilan-total' }, h('li', h('b', B.equipes), B.equipes > 1 ? 'équipes' : 'équipe'), h('li', h('b', dureeTexte(B.duree * 1000)), 'de jeu'), P.options.points && h('li', h('b', Math.round(B.points)), `points sur ${B.max}`), h('li', h('b', B.aRevoir.length), B.aRevoir.length > 1 ? 'étapes à revoir' : 'étape à revoir')),
    h('p', { class: 'aide' }, 'Les temps et les points sont ceux de l’équipe du milieu : une moitié a fait plus, l’autre moins.', temps && h('span', { class: 'bilan-legende' }, h('i', { class: 'b-chercher' }), 'le chemin', h('i', { class: 'b-repondre' }), 'l’épreuve')),
    h('ol', { class: 'bilan-etapes' }, B.etapes.map((x) => h('li', { class: x.avis[0].niveau }, h('b', { class: 'bilan-n' }, x.k + 1), h('div', h('h3', x.e.nom || 'Sans nom'), barre(x),
      x.n > 0 && h('p', { class: 'bilan-chiffres' }, [`${x.faites}/${x.n} réussie${x.faites > 1 ? 's' : ''}`, x.erreurs > 0 && `${nbFr(x.erreurs)} ${x.erreurs >= 2 ? 'erreurs' : 'erreur'} par équipe`, x.indices > 0 && `${nbFr(x.indices)} ${x.indices >= 2 ? 'indices' : 'indice'} par équipe`].filter(Boolean).join(' · ')),
      x.avis.map((a) => h('p', { class: 'bilan-avis' }, icone({ revoir: 'triangle-alert', bien: 'circle-check', facile: 'lightbulb', rien: 'circle' }[a.niveau], 18), h('span', a.texte, a.conseil && h('small', a.conseil)))))))),
    B.finies < B.equipes && h('p', { class: 'aide' }, tn(B.equipes - B.finies, '{n} équipe n’a pas fini : ses dernières étapes ne comptent pas encore.', '{n} équipes n’ont pas fini : leurs dernières étapes ne comptent pas encore.')));
}
