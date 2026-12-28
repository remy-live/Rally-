/* Le tracé à suivre, dessiné sur la carte de l'Atelier : par les chemins d'une étape à l'autre, à la main, en marchant, ou depuis un fichier GPX. */
import { h, icone, bouton, message, menu, confirmer, donnerFichiers, nomFichier } from '../noyau/dom.js';
import { distanceTexte } from '../noyau/texte.js';
import { distance } from '../noyau/position.js';
import { encoder, troncons, pointsDe, longueur, simplifier, surTrace, couper, aDistance, ecrireGpx, lireGpx } from '../noyau/trace.js';
import { cheminsEntre } from '../services/chemins.js';
import { choisirFichiers } from './medias.js';

/* Les points que le tracé relie d'office : le rendez-vous, puis les étapes dans l'ordre ; avec des départs décalés, on boucle */
export function pointsARelier(P) {
  const l = [P.options.ordre !== 'rotation' && P.options.rendezVous?.position, ...P.etapes.filter((e) => !e.secrete).map((e) => e.position)].filter(Boolean).filter((p, i, t) => !i || distance(t[i - 1], p) > 8);
  if (P.options.ordre === 'rotation' && l.length > 2) l.push(l[0]);
  return l;
}
/* Poser un tracé enregistré ou importé : une seule ligne, allégée */
export const poserTrace = (projet, points, origine, montrer = true) => projet.changer((P) => { P.trace = { l: [encoder(simplifier(points, 3))], origine, montrer }; });

/* carte : MapLibre ; L : la bibliothèque ; terrain : ouvrir le mode terrain */
export function outilTrace(A, { carte, L, zone, terrain, surMode }) {
  const { projet } = A, T = () => projet.P.trace;
  let mode = false, parChemins = true, attente = 0, depart = null, poignees = [];
  const pastille = h('button', { type: 'button', class: 'btn secondaire trace-pastille', onclick: () => (mode ? null : ouvrir()) });
  const etat = h('p', { class: 'aide', role: 'status' }), barre = h('div', { class: 'trace-barre', hidden: true });
  zone.append(pastille, barre);

  const lignes = () => troncons(T());
  const enregistrer = (l, origine) => projet.changer((P) => { P.trace = l.length ? { l: l.map(encoder), origine: origine || (P.trace?.origine === 'auto' ? 'main' : P.trace?.origine) || 'main', montrer: P.trace?.montrer !== false } : null; });

  /* ---------- Dessin ---------- */
  const donnees = () => ({ type: 'FeatureCollection', features: lignes().map((l) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.map((p) => [p.lon, p.lat]) } })) });
  function poserCouches() {
    if (carte.getSource('suivre')) return carte.getSource('suivre').setData(donnees());
    try {
      carte.addSource('suivre', { type: 'geojson', data: donnees() });
      carte.addLayer({ id: 'suivre-bord', type: 'line', source: 'suivre', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
      carte.addLayer({ id: 'suivre', type: 'line', source: 'suivre', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#8e1f74', 'line-width': 5 } });
    } catch { /* le style n'est pas prêt, « style.load » repassera */ }
    return undefined;
  }
  function dessiner() {
    poserCouches();
    const l = lignes(), m = longueur(pointsDe(T()));
    pastille.replaceChildren(icone('route', 20), h('span', m ? `Tracé · ${distanceTexte(m)}` : 'Tracé'), T()?.montrer === false ? icone('eye-off', 18) : '');
    pastille.setAttribute('aria-label', m ? `Tracé à suivre, ${distanceTexte(m)}` : 'Ajouter un tracé à suivre');
    poignees.forEach((p) => p.remove());
    poignees = [];
    if (!mode) return;
    const bouts = l.length ? [l[0][0], ...l.map((x) => x[x.length - 1])] : depart ? [depart] : [];
    poignees = bouts.map((p, k) => {
      const el = h('button', { type: 'button', class: ['poignee-trace', projet.P.etapes.some((e) => e.position && distance(e.position, p) < 12) && 'sur-etape'], 'aria-label': `Point ${k + 1} du tracé. Toucher pour l’enlever, glisser pour le déplacer.`, onclick: (e) => { e.stopPropagation(); oter(k); } });
      const r = new L.Marker({ element: el, draggable: true }).setLngLat([p.lon, p.lat]).addTo(carte);
      r.on('dragend', () => { const q = r.getLngLat(); deplacer(k, { lat: q.lat, lon: q.lng }); });
      return r;
    });
    etat.textContent = attente ? 'Recherche du chemin…' : m ? `${distanceTexte(m)}. Touchez la carte pour prolonger, la ligne pour y ajouter un point, un point pour l’enlever.` : depart ? 'Et ensuite ? Touchez le point suivant.' : 'Touchez la carte à l’endroit du départ, ou une étape.';
  }

  /* ---------- Calcul ---------- */
  async function relier(points) {
    if (parChemins) {
      attente++;
      dessiner();
      try { return await cheminsEntre(points); } catch (e) { console.warn(e); message('Les chemins ne répondent pas : ligne droite pour cette fois.', { duree: 4500 }); } finally { attente--; }
    }
    return points.slice(1).map((p, i) => [points[i], p]);
  }
  let file = Promise.resolve();
  const chacunSonTour = (f) => (file = file.then(f).catch((e) => console.error(e)).then(dessiner));

  const prolonger = (p) => chacunSonTour(async () => {
    const l = lignes(), a = l.length ? l.at(-1).at(-1) : depart;
    if (!a) { depart = p; return; }
    if (distance(a, p) < 4) return;
    enregistrer([...l, ...(await relier([a, p]))]);
    depart = null;
  });
  const deplacer = (k, p) => chacunSonTour(async () => {
    const l = lignes();
    if (!l.length) { depart = p; return; }
    const avant = k > 0 ? l[k - 1][0] : null, apres = k < l.length ? l[k].at(-1) : null, n = await relier([avant, p, apres].filter(Boolean));
    l.splice(Math.max(0, k - 1), (avant ? 1 : 0) + (apres ? 1 : 0), ...n);
    enregistrer(l);
  });
  const oter = (k) => chacunSonTour(async () => {
    const l = lignes();
    if (!l.length) { depart = null; return; }
    if (l.length === 1) { depart = k ? l[0][0] : l[0].at(-1); enregistrer([]); return; }
    if (k === 0) l.shift(); else if (k === l.length) l.pop(); else l.splice(k - 1, 2, ...(await relier([l[k - 1][0], l[k].at(-1)])));
    enregistrer(l);
  });
  /* Un point sur la ligne, à glisser. Deux voisins à 80 m gardent le reste du tracé en place. */
  function inserer(k, ou) {
    const l = lignes(), [a, b] = couper(l[k], ou), r = [];
    const da = longueur(a), db = longueur(b), va = da > 160 && aDistance(a, da - 80), vb = db > 160 && aDistance(b, 80);
    if (va) r.push(...couper(a, va)); else r.push(a);
    if (vb) r.push(...couper(b, vb)); else r.push(b);
    l.splice(k, 1, ...r.filter((x) => longueur(x) > 0.5));
    enregistrer(l);
    dessiner();
  }
  /* Appelé par la carte quand on la touche. Rend true si le tracé s'en occupe. */
  function toucher(p, { etape = false } = {}) {
    if (!mode) return false;
    if (!etape) {
      const seuil = (14 * 40075016 * Math.cos((p.lat * Math.PI) / 180)) / (512 * 2 ** carte.getZoom());
      const pres = lignes().map((l, k) => ({ k, ou: surTrace(l, p) })).sort((a, b) => a.ou.ecart - b.ou.ecart)[0];
      if (pres && pres.ou.ecart < seuil) { inserer(pres.k, pres.ou); return true; }
    }
    prolonger(p);
    return true;
  }

  /* ---------- Menus ---------- */
  function editer(oui) {
    mode = oui;
    depart = null;
    barre.hidden = !oui;
    pastille.hidden = oui;
    surMode?.(oui);
    if (oui) barre.replaceChildren(etat, h('div', { class: 'rang bout' }, h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: parChemins, onchange: (e) => { parChemins = e.target.checked; } }), h('span', 'Suivre les chemins')), h('div', { class: 'rang' }, bouton('', { icone: 'undo-2', classe: 'rond petit secondaire', titre: 'Annuler', onclick: () => { depart = null; projet.annuler(); } }), bouton('Terminer', { icone: 'check', classe: 'petit', onclick: () => editer(false) }))));
    dessiner();
  }
  async function parLesEtapes() {
    const p = pointsARelier(projet.P);
    if (p.length < 2) return message('Placez d’abord au moins deux étapes sur la carte.');
    if (T() && !(await confirmer('Le tracé actuel sera remplacé.', { titre: 'Refaire le tracé ?', ok: 'Remplacer' }))) return undefined;
    message('Recherche du chemin…');
    try { const l = await cheminsEntre(p); enregistrer(l, 'chemins'); dessiner(); cadrer(); message(`Tracé de ${distanceTexte(longueur(l.flat()))}. Vérifiez-le : un portail peut être fermé.`, { type: 'succes', duree: 5000 }); } catch (e) { console.warn(e); message('Le service d’itinéraires ne répond pas. Réessayez, ou dessinez le tracé à la main.', { type: 'erreur', duree: 5000 }); }
    return undefined;
  }
  async function importer() {
    const [f] = await choisirFichiers({ accept: '.gpx,application/gpx+xml,application/xml,text/xml' });
    if (!f) return;
    const l = lireGpx(await f.text());
    if (l.length < 2) return void message('Ce fichier ne contient pas de tracé GPX.', { type: 'erreur' });
    poserTrace(projet, l, 'gpx');
    dessiner();
    cadrer();
    message(`Tracé importé : ${distanceTexte(longueur(l))}.`, { type: 'succes' });
  }
  function cadrer() {
    const l = pointsDe(T());
    if (l.length < 2) return;
    const lo = l.map((p) => p.lon), la = l.map((p) => p.lat);
    carte.fitBounds([[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]], { padding: 50, maxZoom: 17.5, duration: 500 });
  }
  function ouvrir() {
    const t = T();
    menu(t ? `Tracé de ${distanceTexte(longueur(pointsDe(t)))}` : 'Un tracé à suivre', [
      t && { icone: 'pencil', texte: 'Le modifier', aide: 'Prolonger, déplacer ou enlever des points', faire: () => { cadrer(); editer(true); } },
      t && { icone: t.montrer ? 'eye-off' : 'eye', texte: t.montrer ? 'Le cacher aux joueurs' : 'Le montrer aux joueurs', aide: t.montrer ? 'Les joueurs le voient sur leur carte' : 'Pour l’instant, il n’est que pour vous', faire: () => { projet.changer((P) => { P.trace.montrer = !P.trace.montrer; }); dessiner(); } },
      { icone: 'route', texte: 'Par les chemins, d’étape en étape', aide: 'Le plus simple : l’itinéraire à pied se calcule tout seul', faire: parLesEtapes },
      !t && { icone: 'pencil', texte: 'Le dessiner sur la carte', aide: 'Point par point, en suivant les chemins ou tout droit', faire: () => editer(true) },
      { icone: 'footprints', texte: 'L’enregistrer en marchant', aide: 'Avec le mode « Sur le terrain » : photos et tracé en même temps', faire: terrain },
      { icone: 'file-up', texte: 'Importer un fichier GPX', aide: 'Depuis une appli de randonnée', faire: importer },
      t && { icone: 'file-down', texte: 'L’enregistrer en GPX', faire: () => donnerFichiers([new File([ecrireGpx({ titre: projet.P.titre, segments: [pointsDe(t)], lieux: projet.P.etapes.filter((e) => e.position).map((e, i) => ({ ...e.position, nom: e.nom || `Étape ${i + 1}` })) })], `${nomFichier(projet.P.titre || 'trace')}.gpx`, { type: 'application/gpx+xml' })], projet.P.titre) },
      t && { icone: 'trash-2', texte: 'L’enlever', danger: true, faire: () => { projet.changer((P) => { P.trace = null; }); dessiner(); message('Tracé enlevé.', { action: 'Annuler', surAction: () => projet.annuler() }); } },
    ]);
  }
  carte.on('style.load', dessiner);
  dessiner();
  return { dessiner, toucher, ouvrir, arreter: () => editer(false), get mode() { return mode; } };
}
