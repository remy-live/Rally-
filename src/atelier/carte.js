/* La carte de l'Atelier : placer, déplacer, chercher un lieu, et photographier le plan que les joueurs auront sans réseau. */
import { h, icone, bouton, message, menu, differer } from '../noyau/dom.js';
import { distance, mesurer } from '../noyau/position.js';
import { chercher, connus, situer } from '../services/lieux.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { cadreAuto } from '../jeu/plan.js';
import { enBlob } from '../noyau/images.js';
import { chargerCarte } from '../noyau/carte.js';
import { pointsDe } from '../noyau/trace.js';
import { outilTrace } from './trace.js';
import { outilPose } from './pose.js';
import config from '../../config.js';

const FRANCE = [[-5.2, 41.3], [9.6, 51.2]];
/* Sans réseau, un fond vide où les repères restent bien placés */
const FOND_VIDE = { version: 8, sources: {}, layers: [{ id: 'fond', type: 'background', paint: { 'background-color': '#e6ebe0' } }] };

export async function creerCarte(conteneur, options = {}) {
  const L = await chargerCarte();
  const c = new L.Map({ container: conteneur, style: config.carte, bounds: config.cadre || FRANCE, fitBoundsOptions: { padding: 20 }, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 20, locale: { 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'AttributionControl.ToggleAttribution': 'Sources de la carte' }, ...options });
  c.touchZoomRotate.disableRotation();
  c.keyboard.disableRotation?.();
  let ok = false;
  c.on('style.load', () => { ok = true; });
  c.on('error', (e) => { if (!ok && !c.enSecours) { c.enSecours = true; c.setStyle(FOND_VIDE); message('Le fond de carte ne se charge pas. Vos repères restent utilisables.', { duree: 5000 }); } else console.warn('carte', e.error?.message); });
  c.on('styleimagemissing', (e) => { if (!c.hasImage(e.id)) c.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
  return c;
}

/* ---------- Recherche ---------- */
export function champRecherche(carte, surChoix) {
  const l = h('ul', { class: 'resultats', hidden: true }), champ = h('input', { class: 'champ', type: 'search', placeholder: 'Chercher un lieu', 'aria-label': 'Chercher un lieu', enterkeyhint: 'search', autocomplete: 'off' });
  let tour = 0;
  const montrer = (items) => { l.hidden = !items.length; l.replaceChildren(...items); };
  const lancer = async () => {
    const q = champ.value.trim(), moi = ++tour;
    if (q.length < 3) return montrer([]);
    try {
      const c = carte.getCenter(), r = await chercher(q, { lat: c.lat, lon: c.lng });
      if (moi !== tour) return;
      montrer(r.length ? r.map((x) => h('li', h('button', { type: 'button', onclick: () => { montrer([]); champ.blur(); champ.value = x.nom; if (x.etendue) carte.fitBounds([[x.etendue[0], x.etendue[3]], [x.etendue[2], x.etendue[1]]], { maxZoom: 17, padding: 40 }); else carte.flyTo({ center: [x.lon, x.lat], zoom: 17 }); surChoix?.(x); } }, h('b', x.nom), h('small', x.detail)))) : [h('li', { class: 'aide' }, 'Rien trouvé.')]);
    } catch { if (moi === tour) montrer([h('li', { class: 'aide' }, 'La recherche ne répond pas.')]); }
  };
  const plusTard = differer(lancer, 450);
  champ.addEventListener('input', plusTard);
  return h('form', { class: 'recherche', role: 'search', onsubmit: (e) => { e.preventDefault(); plusTard.annuler(); lancer(); } }, champ, l);
}
export async function maPosition(carte, b) {
  b.disabled = true;
  try { const f = await mesurer({ duree: 6000 }); carte.flyTo({ center: [f.lon, f.lat], zoom: 17 }); return f; } catch (e) { message(expliquerPosition(e), { type: 'erreur', duree: 6000 }); return null; } finally { b.disabled = false; }
}

/* ---------- La grande carte de l'éditeur ---------- */
export async function carteEditeur(A, zone) {
  const { projet } = A, div = h('div', { class: 'carte-fond' });
  zone.append(div);
  const L = await chargerCarte(), carte = await creerCarte(div), reperes = new Map(), etoiles = new Map();
  let lieux = [], cadree = false;
  carte.addControl(new L.NavigationControl({ showCompass: false }), 'bottom-right');
  carte.addControl(new L.ScaleControl({ unit: 'metric' }), 'bottom-left');
  carte.doubleClickZoom.disable();

  const moi = bouton('', { icone: 'focus', classe: 'rond secondaire', titre: 'Aller où je suis', onclick: (e) => maPosition(carte, e.currentTarget) });
  const autour = bouton('', { icone: 'star', classe: 'rond secondaire', titre: 'Lieux connus autour d’ici', onclick: async () => {
    if (lieux.length) { lieux.forEach((x) => x.remove()); lieux = []; autour.classList.remove('on'); return; }
    if (carte.getZoom() < 11) return message('Zoomez d’abord sur une commune.');
    autour.disabled = true;
    try {
      const c = carte.getCenter(), b = carte.getBounds(), r = await connus({ lat: c.lat, lon: c.lng }, Math.min(9000, distance({ lat: c.lat, lon: c.lng }, { lat: b.getNorth(), lon: b.getEast() })));
      if (!r.length) return message('Pas de lieu connu par ici.');
      autour.classList.add('on');
      lieux = r.map((x) => { const el = h('button', { type: 'button', class: 'repere-lieu', title: x.nom, 'aria-label': x.nom, onclick: (ev) => { ev.stopPropagation(); proposerLieu(x); } }, icone('star', 16)); return new L.Marker({ element: el }).setLngLat([x.lon, x.lat]).addTo(carte); });
      message(`${r.length} lieux connus. Touchez une étoile pour en faire une étape.`);
    } catch { message('Les lieux connus ne répondent pas.', { type: 'erreur' }); } finally { autour.disabled = false; }
  } });
  const proposerLieu = (x) => menu(x.nom, [
    { icone: 'plus', texte: 'En faire une étape', aide: x.detail, faire: () => A.ajouterEtape({ nom: x.nom, lieu: x.nom, position: { lat: x.lat, lon: x.lon, rayon: 25 } }, { wiki: x.nom }) },
    A.vue.etape && { icone: 'map-pin', texte: 'Y placer l’étape ouverte', faire: () => A.deplacer(A.vue.etape, x) },
    { icone: 'external-link', texte: 'Lire l’article', faire: () => open(`https://fr.wikipedia.org/wiki/${encodeURIComponent(x.nom.replace(/ /g, '_'))}`, '_blank', 'noopener') },
  ].filter(Boolean));
  zone.append(h('div', { class: 'carte-haut' }, champRecherche(carte, (x) => { if (!(poseur.mode && vaste(x))) pose(x.lon, x.lat, x.nom); }), autour, moi));
  const vaste = (x) => x.commune || (x.etendue && distance({ lat: x.etendue[1], lon: x.etendue[0] }, { lat: x.etendue[3], lon: x.etendue[2] }) > 900);

  /* Un appui sur la carte propose d'ajouter ou de déplacer */
  let fantome = null;
  const oterFantome = () => { fantome?.remove(); fantome = null; };
  const pose = (lon, lat, nom = '') => {
    oterFantome();
    const e = A.vue.etape && projet.etape(A.vue.etape);
    const el = h('div', { class: 'fantome' }, h('div', { class: 'fantome-boite' }, bouton(nom ? `Ajouter « ${nom.slice(0, 26)} »` : 'Ajouter une étape ici', { icone: 'plus', classe: 'petit', onclick: (ev) => { ev.stopPropagation(); oterFantome(); if (poseur.mode) A.poserEtape({ lat, lon }, { nom }); else A.ajouterEtape({ nom, lieu: nom, position: { lat, lon, rayon: 25 } }); } }), !poseur.mode && e && bouton(e.position ? 'Déplacer ici' : 'Placer ici', { icone: 'map-pin', classe: 'petit secondaire', titre: e.nom, onclick: (ev) => { ev.stopPropagation(); oterFantome(); A.deplacer(e.id, { lat, lon }); } }), !poseur.mode && bouton('Une surprise ici', { icone: 'binoculars', classe: 'petit secondaire', titre: 'S’ouvre quand on passe à côté', onclick: (ev) => { ev.stopPropagation(); oterFantome(); A.ajouterSurprise({ nom, position: { lat, lon, rayon: 30 } }); } })), h('i'));
    fantome = new L.Marker({ element: el, anchor: 'bottom' }).setLngLat([lon, lat]).addTo(carte);
  };
  carte.on('click', (e) => { const p = { lat: e.lngLat.lat, lon: e.lngLat.lng }; if (outil.toucher(p)) return undefined; if (fantome && poseur.mode) oterFantome(); if (poseur.toucher(p)) return undefined; if (fantome) return oterFantome(); return pose(e.lngLat.lng, e.lngLat.lat); });

  /* Sans tracé à suivre, un simple fil montre l'ordre des étapes */
  const ligne = () => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: projet.P.trace ? [] : projet.P.etapes.filter((e) => e.position && !e.secrete).map((e) => [e.position.lon, e.position.lat]) } });
  const tracer = () => {
    if (!carte.isStyleLoaded() && !carte.getSource) return;
    const s = carte.getSource('trace');
    if (s) return s.setData(ligne());
    try { carte.addSource('trace', { type: 'geojson', data: ligne() }); carte.addLayer({ id: 'trace', type: 'line', source: 'trace', paint: { 'line-color': '#8e1f74', 'line-width': 3, 'line-opacity': 0.6, 'line-dasharray': [1.5, 1.5] } }); } catch { /* le style n'est pas prêt, on réessaiera */ }
  };
  carte.on('style.load', tracer);
  const outil = outilTrace(A, { carte, L, zone, terrain: () => A.terrain(), surMode: (oui) => { oterFantome(); if (oui) poseur.editer(false); zone.classList.toggle('en-trace', oui); } });
  const poseur = outilPose(A, { carte, zone, surMode: (oui) => { oterFantome(); if (oui && outil.mode) outil.arreter(); }, chercherMoi: () => maPosition(carte, moi) });
  A.retracer = () => { tracer(); outil.dessiner(); };

  const api = {
    carte,
    actualiser({ cadrer = false } = {}) {
      const vus = new Set();
      projet.P.etapes.forEach((e, i) => {
        if (!e.position) return;
        vus.add(e.id);
        let r = reperes.get(e.id);
        if (!r) {
          const el = h('button', { type: 'button', class: 'repere-etape', onclick: (ev) => { ev.stopPropagation(); const x = projet.etape(e.id); if (!outil.toucher(x?.position, { etape: true }) && !poseur.toucher(x?.position, x)) A.ouvrirEtape(e.id); } });
          r = new L.Marker({ element: el, draggable: true }).setLngLat([e.position.lon, e.position.lat]).addTo(carte);
          r.on('dragend', () => { const p = r.getLngLat(); A.deplacer(e.id, { lat: p.lat, lon: p.lng }); });
          reperes.set(e.id, r);
        }
        r.setLngLat([e.position.lon, e.position.lat]);
        const el = r.getElement();
        el.textContent = i + 1;
        el.setAttribute('aria-label', `Étape ${i + 1} ${e.nom}`);
        el.classList.toggle('ouverte', A.vue.etape === e.id);
        el.classList.toggle('secrete', e.secrete);
      });
      for (const [id, r] of reperes) if (!vus.has(id)) { r.remove(); reperes.delete(id); }
      const la = new Set();
      projet.P.surprises.forEach((s) => {
        if (!s.position) return;
        la.add(s.id);
        let r = etoiles.get(s.id);
        if (!r) {
          r = new L.Marker({ element: h('button', { type: 'button', class: 'repere-surprise', onclick: (ev) => { ev.stopPropagation(); A.ouvrirSurprise(s.id); } }, icone('binoculars', 18)), draggable: true }).setLngLat([s.position.lon, s.position.lat]).addTo(carte);
          r.on('dragend', () => { const p = r.getLngLat(); A.deplacerSurprise(s.id, { lat: p.lat, lon: p.lng }); });
          etoiles.set(s.id, r);
        }
        r.setLngLat([s.position.lon, s.position.lat]);
        r.getElement().setAttribute('aria-label', `Surprise ${s.nom}`);
      });
      for (const [id, r] of etoiles) if (!la.has(id)) { r.remove(); etoiles.delete(id); }
      tracer();
      outil.dessiner();
      poseur.dessiner();
      // Au premier endroit touché, la carte ne bouge pas sous le doigt
      if (cadrer || (!cadree && vus.size)) { cadree = true; if (cadrer || !poseur.mode) api.cadrer(); }
    },
    cadrer() {
      const p = projet.P.etapes.map((e) => e.position).filter(Boolean);
      if (!p.length) return;
      const c = cadreAuto(p);
      carte.fitBounds([[c.ouest, c.sud], [c.est, c.nord]], { padding: 30, maxZoom: 17.5, duration: 500 });
    },
    montrer(p) { if (p && !carte.getBounds().contains([p.lon, p.lat])) carte.easeTo({ center: [p.lon, p.lat], zoom: Math.max(carte.getZoom(), 16) }); },
    poser: (oui) => poseur.editer(oui),
    redimensionner: () => carte.resize(),
    fermer: () => carte.remove(),
  };
  api.actualiser();
  // Un parcours vide : la carte attend déjà la première étape
  if (!projet.P.etapes.length && projet.P.options.deblocage.position) poseur.editer(true);
  return api;
}

/* ---------- Choisir un point : la carte glisse sous un repère fixe ---------- */
export function choisirPoint({ depart, centre, titre = 'Choisir un point', autres = [] }) {
  return new Promise((rendre) => {
    let carte = null, fini = false, cherche = null;
    const div = h('div', { class: 'carte-fond' }), ou = h('p', { class: 'aide centre', role: 'status' });
    const d = h('dialog', { class: 'boite large choix-point', 'aria-label': titre }, h('div', { class: 'boite-tete' }, h('h2', titre), h('button', { type: 'button', class: 'btn rond discret', 'aria-label': 'Fermer', onclick: () => finir(null) }, icone('x'))),
      h('div', { class: 'point-zone' }, div, h('div', { class: 'viseur', 'aria-hidden': 'true' }, icone('crosshair', 44))), ou, h('div', { class: 'boite-pied' }, h('button', { type: 'button', class: 'btn secondaire', onclick: () => finir(null) }, 'Annuler'), h('button', { type: 'button', class: 'btn', onclick: () => { const c = carte?.getCenter(); // Lieu cherché, carte encore en vol : c'est lui qu'on veut, pas l'endroit survolé
        const vol = cherche && !cherche.bouge, p = vol ? cherche : c && { lat: c.lat, lon: c.lng }; finir(p ? { lat: p.lat, lon: p.lon, ...(cherche && distance(p, cherche) < 60 ? { nom: cherche.nom, lieu: cherche.detail } : {}) } : null); } }, icone('check', 20), h('span', 'Placer ici'))));
    const finir = (v) => { if (fini) return; fini = true; carte?.remove(); d.close(); d.remove(); rendre(v); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); finir(null); });
    document.body.append(d);
    d.showModal();
    (async () => {
      const L = await chargerCarte(), p = depart || centre;
      carte = await creerCarte(div, p ? { bounds: undefined, center: [p.lon, p.lat], zoom: depart ? 18 : 16 } : {});
      if (fini) return carte.remove();
      carte.addControl(new L.NavigationControl({ showCompass: false }), 'bottom-right');
      autres.forEach((x) => new L.Marker({ element: h('span', { class: 'repere-etape petit' }, x.n) }).setLngLat([x.lon, x.lat]).addTo(carte));
      const moi = bouton('', { icone: 'focus', classe: 'rond secondaire', titre: 'Où je suis', onclick: (e) => { cherche = null; maPosition(carte, e.currentTarget); } });
      d.querySelector('.point-zone').append(h('div', { class: 'carte-haut' }, champRecherche(carte, (x) => { cherche = { lat: x.lat, lon: x.lon, nom: x.nom, detail: x.detail }; }), moi));
      const dire = differer(async () => { if (fini || carte.getZoom() < 14) return void (ou.textContent = 'Zoomez pour être précis.'); const c = carte.getCenter(); const s = await situer({ lat: c.lat, lon: c.lng }).catch(() => null); if (!fini) ou.textContent = s ? [s.rue || s.nom, s.ville].filter(Boolean).join(', ') : ''; }, 700);
      carte.on('moveend', dire);
      carte.on('movestart', (e) => { if (e.originalEvent && cherche) cherche.bouge = true; });
    })().catch(() => { ou.textContent = 'La carte ne se charge pas. Vérifiez la connexion.'; });
  });
}

/* ---------- Le plan emporté par les joueurs : une image de la carte, avec les coordonnées de ses bords ---------- */
export async function photographierPlan(projet) {
  const P = projet.P, pts = lieuxDe(P);
  if (!pts.length) return null;
  const c = cadreAuto(pts), larg = distance({ lat: c.nord, lon: c.ouest }, { lat: c.nord, lon: c.est }), haut = distance({ lat: c.nord, lon: c.ouest }, { lat: c.sud, lon: c.ouest });
  const l = larg >= haut ? 1100 : Math.max(620, Math.round((1100 * larg) / haut)), hh = larg >= haut ? Math.max(620, Math.round((1100 * haut) / larg)) : 1100;
  const div = h('div', { style: { position: 'fixed', left: '-9999px', top: 0, width: `${l}px`, height: `${hh}px` } });
  document.body.append(div);
  let carte = null;
  try {
    carte = await creerCarte(div, { bounds: [[c.ouest, c.sud], [c.est, c.nord]], fitBoundsOptions: { padding: 24, maxZoom: 18 }, preserveDrawingBuffer: true, pixelRatio: 1.4, interactive: false, attributionControl: false, fadeDuration: 0 });
    await new Promise((ok, non) => { const t = setTimeout(() => non(new Error('lent')), 25000); carte.on('idle', () => { clearTimeout(t); ok(); }); });
    if (carte.enSecours) throw new Error('fond');
    const cv = document.createElement('canvas'), src = carte.getCanvas(), g = cv.getContext('2d');
    cv.width = src.width; cv.height = src.height;
    g.drawImage(src, 0, 0);
    // La mention des sources fait partie de l'image
    g.font = '600 20px Barlow, sans-serif';
    const mot = '© OpenStreetMap', w = g.measureText(mot).width + 18;
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(cv.width - w, cv.height - 32, w, 32);
    g.fillStyle = '#16262b'; g.fillText(mot, cv.width - w + 9, cv.height - 10);
    const b = carte.getBounds(), blob = await enBlob(cv, 'image/jpeg', 0.8);
    return { octets: new Uint8Array(await blob.arrayBuffer()), l: cv.width, h: cv.height, ouest: b.getWest(), est: b.getEast(), nord: b.getNorth(), sud: b.getSouth() };
  } finally { carte?.remove(); div.remove(); }
}
const lieuxDe = (P) => [...P.etapes.map((e) => e.position), ...P.surprises.map((s) => s.position), P.options.rendezVous?.position, ...(P.trace?.montrer ? pointsDe(P.trace) : [])].filter(Boolean);
/* Le plan est-il encore bon ? Les étapes et le tracé doivent y tenir */
export const planAJour = (P) => !!P.plan?.media && !!P.medias[P.plan.media] && lieuxDe(P).every((p) => p.lat < P.plan.nord && p.lat > P.plan.sud && p.lon > P.plan.ouest && p.lon < P.plan.est);
