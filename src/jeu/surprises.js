/* Les surprises : une anecdote, une photo ou un son qui s'ouvre quand on passe à côté. Rien à gagner, rien à rater. */
import { h, $, icone, bouton, dialogue, message, texteRiche, lienSur } from '../noyau/dom.js';
import { t, tn } from '../noyau/langue.js';
import { distance } from '../noyau/position.js';
import { jingle, vibrer } from '../noyau/sons.js';
import { agrandir } from '../noyau/zoom.js';
import { boutonLire, boutonSon } from './medias.js';

const placees = (jeu) => (jeu.P.surprises || []).filter((s) => s.position);
export const trouvee = (jeu, s) => !!jeu.partie.surprises?.[s.id];
export const surprisesTrouvees = (jeu) => placees(jeu).filter((s) => trouvee(jeu, s)).sort((a, b) => jeu.partie.surprises[a.id] - jeu.partie.surprises[b.id]);
/* Sur la carte : celles qu'on a trouvées, et un « ? » pour celles que le créateur annonce */
export const surprisesCarte = (jeu) => placees(jeu).filter((s) => trouvee(jeu, s) || s.visible).map((s) => ({ id: s.id, nom: s.nom || t('Surprise'), p: s.position, secret: !trouvee(jeu, s) }));

/* Pendant toute la partie, on guette. Rend la fonction qui arrête. */
export function guetter(jeu, surTrouvaille) {
  if (!placees(jeu).length || jeu.partie.fin) return () => {};
  return jeu.gps.ecouter((p) => {
    if (!p || !(p.precision <= 45) || jeu.partie.fin) return;
    // Une boîte est ouverte, ou l'équipe est en train de répondre : ce sera pour le prochain pas
    if (document.hidden || $('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    const s = placees(jeu).filter((x) => !trouvee(jeu, x)).map((x) => [distance(p, x.position), x]).filter(([d, x]) => d <= (x.position.rayon || 30) + Math.min(12, p.precision / 2)).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (!s) return;
    (jeu.partie.surprises ||= {})[s.id] = Date.now();
    jeu.garder();
    jingle('recompense');
    vibrer([40, 60, 40, 60, 160]);
    message(t('Surprise : {n}', { n: s.nom || t('regardez autour de vous') }), { type: 'succes', duree: 8000, action: t('Voir'), surAction: () => ouvrirSurprise(jeu, s.id) });
    surTrouvaille?.(s);
  });
}
export function ouvrirSurprise(jeu, id) {
  const s = (jeu.P.surprises || []).find((x) => x.id === id);
  if (!s) return undefined;
  const image = jeu.media(s.image), son = jeu.media(s.son), u = lienSur(s.lien);
  return dialogue({ titre: s.nom || t('Surprise'), classe: 'surprise', corps: h('div', { class: 'pile' }, image && h('button', { type: 'button', class: 'surprise-image', 'aria-label': t('Agrandir la photo'), onclick: () => agrandir(image) }, h('img', { src: image, alt: '' })), son && boutonSon(son, { auto: true }), s.texte && h('div', { class: 'consigne' }, boutonLire(s.texte), texteRiche(s.texte)), u && h('a', { class: 'btn secondaire', href: u, target: '_blank', rel: 'noopener' }, icone('external-link', 20), h('span', t('En savoir plus')))), boutons: [{ texte: t('Continuer'), valeur: null }] });
}
/* Dans le sac */
export function carteSurprises(jeu) {
  const l = surprisesTrouvees(jeu), n = placees(jeu).length;
  if (!l.length) return null;
  return h('section', { class: 'carte' }, h('h3', t('Surprises trouvées')), h('ul', { class: 'liste-surprises' }, l.map((s) => h('li', h('button', { type: 'button', onclick: () => ouvrirSurprise(jeu, s.id) }, icone('binoculars', 22), h('b', s.nom || t('Surprise')), icone('chevron-right', 20))))), n > l.length && h('p', { class: 'aide' }, tn(n - l.length, 'Il en reste {n}, quelque part sur le chemin.', 'Il en reste {n}, quelque part sur le chemin.')));
}
