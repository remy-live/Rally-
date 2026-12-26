/* Sur l'écran de fin : la carte du chemin parcouru, avec les photos là où elles ont été prises. */
import { h, bouton, donnerFichiers, nomFichier } from '../noyau/dom.js';
import { t, tn } from '../noyau/langue.js';
import { distanceTexte, dureeTexte } from '../noyau/texte.js';
import { ecrireGpx } from '../noyau/trace.js';
import { carteSouvenir } from './ecran-carte.js';

export function blocPromenade(jeu, x, bilan) {
  const pas = jeu.gps.pas(), d = jeu.gps.parcouru(), { P, partie } = jeu;
  if (d < 40) return null; // en intérieur, ou GPS coupé : rien à montrer
  const photos = h('li', { hidden: true }, h('b'), h('span'));
  jeu.album.toutes().then((l) => { const n = l.filter((y) => y.prete && y.type !== 'dessin').length; if (!n) return; photos.hidden = false; photos.firstChild.textContent = n; photos.lastChild.textContent = tn(n, 'photo', 'photos'); });
  const gpx = () => {
    const segments = (partie.trace || []).map((s) => s.map(([a, b, c]) => ({ lat: a / 1e5, lon: b / 1e5, t: partie.debut + c * 1000 }))).filter((s) => s.length > 1);
    donnerFichiers([new File([ecrireGpx({ titre: P.titre, segments, lieux: P.etapes.filter((e) => e.position && jeu.finie(e.id)).map((e) => ({ ...e.position, nom: e.nom })) })], `${nomFichier(P.titre)}.gpx`, { type: 'application/gpx+xml' })], P.titre);
  };
  return h('section', { class: 'fin-bloc' }, h('h2', x.titre || t('Votre promenade')), carteSouvenir(jeu, pas.flat()),
    h('ul', { class: 'fin-detail' }, h('li', h('b', distanceTexte(d)), t('à pied')), h('li', h('b', dureeTexte(bilan.duree)), t('de promenade')), photos),
    h('div', { class: 'rang' }, bouton(t('Garder le tracé (GPX)'), { icone: 'file-down', classe: 'secondaire', onclick: gpx })));
}
