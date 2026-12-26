/* Les lieux à visiter autour d'un point : OpenStreetMap par Overpass (plusieurs serveurs publics, souvent chargés), et en secours la carte affichée et Wikipédia. */
import { attendre } from '../noyau/dom.js';
import { lieuxDepuis, sansDoublons } from '../atelier/composer.js';
import { connus } from './lieux.js';
import { GENRES } from '../../donnees/lieux.js';

const SERVEURS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const requete = ({ lat, lon }, rayon) => {
  const a = `(around:${Math.round(rayon)},${lat.toFixed(5)},${lon.toFixed(5)})`, t = (x) => `nwr${a}${x};`;
  return `[out:json][timeout:15];(${['[historic]["memorial"!="stolperstein"]', '[tourism~"^(artwork|viewpoint|museum)$"]', '[tourism=information][information~"^(board|map)$"]', '[amenity~"^(place_of_worship|fountain|townhall|library|public_bookcase|marketplace|theatre|cinema|school|college|clock|lavoir|post_box)$"]', '[leisure~"^(park|playground|bandstand|marina)$"]', '[leisure=garden][name]', '[leisure=pitch][sport]', '[man_made~"^(water_well|windmill|watermill|lighthouse|tower|bridge|obelisk|cross)$"]', '[railway=station]', '[waterway~"^(lock_gate|waterfall)$"]', '[place=square][name]'].map(t).join('')}node${a}[natural=tree][name];node${a}[natural=tree][denotation~"natural_monument|landmark"];node${a}[highway=bus_stop];);out center tags 1500;`;
};
async function demander(serveur, q, signal) {
  const r = await fetch(serveur, { method: 'POST', body: new URLSearchParams({ data: q }), signal, referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!r.ok) throw new Error(`overpass ${r.status}`);
  const j = await r.json(); // un serveur débordé répond par une page web : c'est un échec
  if (!Array.isArray(j.elements) || (j.remark && !j.elements.length)) throw new Error('overpass occupé');
  return j.elements;
}
/* Le premier serveur d'abord ; s'il traîne ou refuse, on essaie le suivant sans abandonner les autres. La première bonne réponse gagne. */
export function parOverpass(centre, rayon, { patience = 4000, limite = 22000 } = {}) {
  const q = requete(centre, rayon), stop = new AbortController();
  return new Promise((ok, non) => {
    let restants = SERVEURS.length, fini = false;
    const reussir = (x) => { if (fini) return; fini = true; clearTimeout(t); ok(x); stop.abort(); }, rater = (e) => { if (!fini && !--restants) { fini = true; clearTimeout(t); non(e); } };
    const t = setTimeout(() => { if (!fini) { fini = true; stop.abort(); non(new Error('overpass lent')); } }, limite);
    let suivant = Promise.resolve();
    SERVEURS.forEach((s) => { suivant = suivant.then(() => { if (fini) return undefined; const essai = demander(s, q, stop.signal).then(reussir, (e) => { rater(e); }); return Promise.race([essai, attendre(patience)]); }); });
  });
}

/* Les lieux déjà dessinés sur la carte affichée (schéma OpenMapTiles) : moins riche, mais c'est toujours là */
const CLES = { historic: ['monument', 'castle', 'ruins', 'memorial', 'archaeological_site'], tourism: ['artwork', 'viewpoint', 'museum'], leisure: ['park', 'playground', 'marina', 'garden'], railway: ['station'] };
export function depuisLaCarte(carte) {
  let l = [];
  try { l = Object.keys(carte.getStyle().sources).filter((s) => carte.getSource(s)?.type === 'vector').flatMap((s) => carte.querySourceFeatures(s, { sourceLayer: 'poi' })); } catch { return []; }
  const vus = new Set();
  return l.map((f) => {
    const p = f.properties, s = p.subclass || p.class, [lon, lat] = f.geometry?.coordinates || [], cle = `${s}${p.name}${lon?.toFixed?.(4)}${lat?.toFixed?.(4)}`;
    if (f.geometry?.type !== 'Point' || vus.has(cle)) return null;
    vus.add(cle);
    const type = Object.keys(CLES).find((k) => CLES[k].includes(s)) || 'amenity', nom = p['name:fr'] || p.name || '';
    return { type: 'carte', id: cle.replace(/[^\w.]/g, ''), lat, lon, tags: { [type]: s, name: nom, ...(s === 'place_of_worship' && /^(église|chapelle|cathédrale|basilique|abbaye|collégiale)/i.test(nom) ? { religion: 'christian' } : {}) } };
  }).filter(Boolean);
}
const PAR_NOM = [[/^(église|chapelle|cathédrale|basilique|collégiale|abbatiale)/i, 'eglise'], [/^château/i, 'chateau'], [/^(manoir|palais)/i, 'demeure'], [/^hôtel (?!de ville|dieu|restaurant)/i, 'hotel'], [/^(lavoir)/i, 'lavoir'], [/^fontaine/i, 'fontaine'], [/^pont/i, 'pont'], [/^(moulin)/i, 'moulin'], [/^(halles?|marché couvert)/i, 'halle'], [/^(statue|buste)/i, 'statue'], [/^(monument aux morts)/i, 'memoire'], [/^musée/i, 'musee'], [/^cinéma/i, 'cinema'], [/^(théâtre|opéra)/i, 'theatre'], [/^(hôtel de ville|mairie)/i, 'mairie'], [/^(parc|jardin|square)/i, 'parc'], [/^porte\b/i, 'porte'], [/^(beffroi|clocher|campanile)\b/i, 'clocher'], [/^tour\b/i, 'tour'], [/^(enceinte|remparts?)\b/i, 'rempart'], [/^phare/i, 'phare'], [/^cadran solaire/i, 'cadran'], [/^mémorial/i, 'memorial'], [/^(écluse)/i, 'ecluse'], [/^place/i, 'place'], [/^(monument|obélisque|stèle|colonne)/i, 'monument'], [/^(croix|calvaire)/i, 'croix']];
/* Wikipédia raconte aussi ce qui a disparu : on ne fait pas chercher une église démolie */
const DISPARU = /disparu|d[ée]truit|d[ée]moli|vestige/i;
export const depuisWikipedia = (l) => l.filter((x) => !DISPARU.test(`${x.detail || ''} ${x.nom}`)).map((x) => { const genre = PAR_NOM.find(([r]) => r.test(x.nom))?.[1]; return genre && { id: `w${x.nom}`, genre, nom: x.nom.replace(/ \(.*\)$/, ''), lat: x.lat, lon: x.lon, wiki: x.nom, wikidata: '', interet: GENRES[genre].interet + 1.2 }; }).filter(Boolean);

/* Rend { lieux, secours } ; secours vaut true quand Overpass n'a pas répondu */
export async function autour(centre, rayon, carte = null) {
  try {
    const l = lieuxDepuis(await parOverpass(centre, rayon), centre, rayon);
    return { lieux: await avecArticles(l), secours: false };
  } catch (e) {
    console.warn('Overpass', e);
    const [w, c] = [await connus(centre, rayon).catch(() => []), carte ? depuisLaCarte(carte) : []];
    return { lieux: sansDoublons([...depuisWikipedia(w), ...lieuxDepuis(c, centre, rayon)]), secours: true };
  }
}
/* Beaucoup de lieux ne donnent que leur numéro Wikidata : on cherche le titre de l'article français */
async function avecArticles(l) {
  const sans = l.filter((x) => !x.wiki && x.wikidata).slice(0, 50);
  if (!sans.length) return l;
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
    const j = await fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=sitelinks&sitefilter=frwiki&ids=${sans.map((x) => x.wikidata).join('|')}`, { signal: c.signal }).then((r) => r.json());
    clearTimeout(t);
    sans.forEach((x) => { x.wiki = j.entities?.[x.wikidata]?.sitelinks?.frwiki?.title || ''; });
  } catch { /* tant pis pour les explications */ }
  return l;
}
