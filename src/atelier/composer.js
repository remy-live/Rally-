/* Composer un rallye tout seul : reconnaître les lieux d'OpenStreetMap, choisir une belle boucle, y mettre des énigmes.
   Aucune interface ni réseau ici : tout se teste avec npm test. */
import { identifiant } from '../noyau/dom.js';
import { distance } from '../noyau/position.js';
import { nouveauParcours, nouvelleEtape } from '../noyau/format.js';
import { encoder, simplifier, surTrace } from '../noyau/trace.js';
import { GENRES } from '../../donnees/lieux.js';
import { poserEnigme } from './convertir.js';
import { detailsDe, questionsDuLieu, SOURCES } from './questions-lieu.js';

/* ---------- Reconnaître un lieu d'après ses étiquettes OpenStreetMap ---------- */
const FERME = /^(no|private|permit|customers|military|residents|delivery|employees)$/;
const nomDe = (t) => String(t['name:fr'] || t.name || '').trim();
export function genreDe(t) {
  const n = nomDe(t);
  if (FERME.test(t.access || '') || t.memorial === 'stolperstein' || t.abandoned === 'yes') return null;
  if (t.amenity === 'lavoir' || /^(lavoir|wash_?house)$/.test(t.historic || '') || /^(ancien )?lavoir\b/i.test(n)) return 'lavoir';
  const parNom = /^(statue|buste)\b/i.test(n) ? 'statue' : null;
  // Une tour à cloches n'est pas un rempart, un hôtel particulier n'est pas un château
  const tour = () => { const type = t['tower:type'] || ''; return /^(bell_tower|clock|campanile|minaret)$/.test(type) || /\b(clocher|beffroi|campanile)\b/i.test(n) ? 'clocher' : /^(defensive|watchtower)$/.test(type) ? 'rempart' : type === 'observation' ? 'vue' : /^(communication|cooling|lighting|siren|radar|hose_drying|training)$/.test(type) ? null : 'tour'; };
  const demeure = /^h[oô]tel (?!de ville|dieu)/i.test(n) ? 'hotel' : t.historic === 'manor' || t.castle_type === 'manor' || /^(manoir|maison|villa|logis|gentilhommi[eè]re|palais)\b/i.test(n) ? 'demeure' : null;
  switch (t.historic) {
    case 'memorial': case 'monument': case 'wayside_memorial':
      // Les questions du monument aux morts parlent de 1914-1918 : un mémorial qui porte un autre nom a les siennes
      if (/(monument|m[ée]morial) (aux|des) morts|morts pour la france|1914/i.test(n)) return 'memoire';
      if (t.memorial === 'war_memorial') return n ? 'memorial' : 'memoire';
      if (t.memorial === 'plaque') return 'plaque';
      return parNom || (/^(statue|bust|sculpture)$/.test(t.memorial || '') ? 'statue' : 'monument');
    case 'castle': case 'manor': case 'palace': case 'mansion': return demeure || (t.historic === 'mansion' ? 'demeure' : 'chateau');
    case 'city_gate': return 'porte';
    case 'citywalls': case 'fort': return 'rempart';
    case 'tower': return tour();
    case 'ruins': case 'archaeological_site': return n || t['ruins'] ? 'ruines' : null;
    case 'wayside_cross': case 'wayside_shrine': return 'croix';
    case 'milestone': case 'boundary_stone': return 'borne';
    case 'watermill': case 'windmill': case 'mill': return 'moulin';
    case 'bridge': return 'pont';
    case 'church': case 'chapel': return 'eglise';
    // Une maison ancienne protégée : souvent la plus belle de la rue
    case 'building': case 'house': if (demeure || (t.heritage && !t.amenity)) return demeure || 'demeure'; break;
    default:
  }
  switch (t.amenity) {
    case 'place_of_worship': return t.religion === 'christian' && (/^(church|cathedral|chapel|basilica)$/.test(t.building || '') || /^(église|chapelle|cathédrale|basilique|abbatiale|collégiale|abbaye)/i.test(n)) && !/protestant|evangelical/.test(t.denomination || '') ? 'eglise' : 'culte';
    case 'fountain': return 'fontaine';
    case 'townhall': return 'mairie';
    case 'library': return 'bibliotheque';
    case 'public_bookcase': return 'livres';
    case 'marketplace': return t.building || t.covered === 'yes' || /halle/i.test(n) ? 'halle' : 'place';
    case 'theatre': return 'theatre';
    case 'cinema': return 'cinema';
    case 'school': case 'college': return n ? 'ecole' : null;
    case 'clock': return t.display === 'sundial' || /cadran solaire/i.test(n) ? 'cadran' : 'horloge';
    case 'post_box': return 'lettres';
    default:
  }
  switch (t.tourism) {
    case 'artwork': return /^(statue|bust)$/.test(t.artwork_type || '') || parNom ? 'statue' : /^(mural|graffiti|painting|mosaic|azulejo)$/.test(t.artwork_type || '') ? 'fresque' : 'oeuvre';
    case 'viewpoint': return 'vue';
    case 'museum': return 'musee';
    case 'information': return /^(board|map|terminal)$/.test(t.information || '') ? 'panneau' : null;
    default:
  }
  switch (t.man_made) {
    case 'water_well': return 'puits';
    case 'windmill': case 'watermill': return 'moulin';
    case 'lighthouse': return 'phare';
    case 'bridge': return 'pont';
    case 'obelisk': return 'monument';
    case 'cross': return 'croix';
    case 'tower': return t['tower:type'] ? tour() : null;
    default:
  }
  switch (t.leisure) {
    case 'park': return 'parc';
    case 'garden': return n && t.fee !== 'yes' ? 'parc' : null;
    case 'playground': return 'jeux';
    case 'bandstand': return 'kiosque';
    case 'marina': return 'port';
    case 'pitch': return /soccer|basketball|multi|table_tennis|boules|handball|rugby|skateboard/.test(t.sport || '') ? 'sport' : null;
    default:
  }
  if (t.railway === 'station' && t.station !== 'subway') return 'gare';
  if (t.waterway === 'lock_gate' || t.lock === 'yes') return 'ecluse';
  if (t.waterway === 'waterfall') return 'eau';
  if (t.natural === 'tree') return n || /natural_monument|landmark/.test(t.denotation || '') ? 'arbre' : null;
  if (t.place === 'square' && n) return 'place';
  if (t.highway === 'bus_stop') return 'bus';
  return null;
}
/* Des éléments d'Overpass aux lieux : { id, genre, nom, lat, lon, interet, wiki, wikidata } */
export function lieuxDepuis(elements, centre, rayon = Infinity) {
  const l = [];
  for (const e of elements) {
    const t = e.tags || {}, p = e.center || e, genre = genreDe(t);
    if (!genre || !Number.isFinite(p.lat) || (centre && distance(centre, p) > rayon * 1.05)) continue;
    // Une gare porte souvent le seul nom de sa ville
    const brut = nomDe(t), nom = genre === 'gare' && brut && !/gare|halte/i.test(brut) ? `Gare ${deVille(brut)}` : brut, wiki = /^fr:/.test(t.wikipedia || '') ? t.wikipedia.slice(3) : '';
    l.push({ id: `${(e.type || 'x')[0]}${e.id}`, genre, nom: nom.slice(0, 90), lat: p.lat, lon: p.lon, wiki, wikidata: /^Q\d+$/.test(t.wikidata || '') ? t.wikidata : '', details: detailsDe(t, nom), interet: GENRES[genre].interet + (wiki || t.wikidata ? 0.8 : 0) + (nom ? 0.4 : 0) + (t.heritage ? 0.4 : 0) });
  }
  return sansDoublons(l);
}
/* Deux fiches pour le même endroit : on garde la plus intéressante */
export function sansDoublons(l) {
  const r = [];
  for (const x of l.slice().sort((a, b) => b.interet - a.interet)) if (!r.some((y) => distance(x, y) < (x.genre === y.genre ? Math.max(40, GENRES[x.genre].rayon) : 18))) r.push(x);
  return r;
}

/* ---------- Choisir une boucle ---------- */
export const PUBLICS = {
  petits: { nom: 'Petits, dès 6 ans', niveaux: [1], reglage: 'balade', allure: 0.62 },
  famille: { nom: 'Famille', niveaux: [1, 2], reglage: 'balade', allure: 0.85 },
  amis: { nom: 'Fête, amis', niveaux: [1, 2], reglage: 'fete', allure: 1 },
  classe: { nom: 'Classe en sortie', niveaux: [1, 2], reglage: 'classe', allure: 0.95 },
  adultes: { nom: 'Adultes', niveaux: [2, 3], reglage: 'balade', allure: 1 },
};
export const DUREES = [45, 60, 90, 120];
export const STYLES = { melange: { nom: 'Un peu de tout', aide: 'Devinettes, questions et photos' }, enigmes: { nom: 'Énigmes', aide: 'Chaque lieu se devine' }, photos: { nom: 'Photos', aide: 'Des défis à photographier' } };
/* Combien d'étapes, et quelle longueur ? 4 minutes par étape, le reste en marchant à 4 km/h, moins vite avec des petits */
export function mesureDe(duree, cle) {
  const nombre = Math.round(3.4 + duree / 21), marche = duree - nombre * 4;
  return { nombre, longueur: Math.round(marche * 67 * PUBLICS[cle].allure) };
}
export const rayonDe = (longueur) => Math.round(Math.min(1600, Math.max(350, longueur / 2.6)));

/* Un hasard qu'on peut rejouer */
export function hasard(graine) { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* depart : { lat, lon }. fixes : les lieux à garder. exclus : identifiants à ne plus proposer. detour : les rues allongent la ligne droite.
   Rend les lieux dans l'ordre de la promenade, qui revient au départ. */
export function choisir({ depart, lieux, nombre, longueur, graine = 1, fixes = [], exclus = [], detour = 1.3, petits = false }) {
  const alea = hasard(graine), non = new Set(exclus), tenus = new Set(fixes.map((x) => x.id)), rayon = rayonDe(longueur);
  const poids = new Map();
  const base = lieux.filter((x) => !non.has(x.id) && !tenus.has(x.id) && distance(depart, x) <= rayon * 1.2).map((x) => { poids.set(x.id, (x.interet + (petits && x.genre === 'jeux' ? 1.5 : 0)) * (0.78 + alea() * 0.44)); return x; }).sort((a, b) => poids.get(b.id) - poids.get(a.id)).slice(0, 70);
  fixes.forEach((x) => poids.set(x.id, 6));
  const n = Math.min(nombre, base.length + fixes.length);
  if (!n) return [];
  const boucle = (l) => l.reduce((s, x, i) => s + distance(i ? l[i - 1] : depart, x), 0) + distance(l[l.length - 1], depart);
  const valeur = (l) => {
    const vus = {};
    let s = 0;
    for (const x of l.slice().sort((a, b) => poids.get(b.id) - poids.get(a.id))) { vus[x.genre] = (vus[x.genre] || 0) + 1; s += poids.get(x.id) * [1, 0.35, 0.05][Math.min(2, vus[x.genre] - 1)]; }
    const L = boucle(l) * detour, ecart = (L - longueur) / longueur;
    s -= (ecart > 0 ? 16 : 7) * Math.abs(ecart);
    // Le GPS doit distinguer deux étapes, et on veut marcher entre les deux
    l.forEach((x, i) => l.slice(i + 1).forEach((y) => { const d = distance(x, y); if (d < 90) s -= (90 - d) / 14; }));
    return s;
  };
  /* L'ordre le plus court pour ces lieux : on démêle les croisements */
  const demeler = (l) => { let mieux = true; while (mieux) { mieux = false; for (let i = 0; i < l.length - 1; i++) for (let k = i + 1; k < l.length; k++) { const m = [...l.slice(0, i), ...l.slice(i, k + 1).reverse(), ...l.slice(k + 1)]; if (boucle(m) < boucle(l) - 0.5) { l = m; mieux = true; } } } return l; };
  let ici = demeler([...fixes, ...base.slice(0, n - fixes.length)]), v = valeur(ici), meilleur = ici, vm = v;
  const T = 1500;
  for (let i = 0; i < T && base.length; i++) {
    const libres = ici.filter((x) => !tenus.has(x.id));
    if (!libres.length) break;
    const sort = libres[Math.floor(alea() * libres.length)], dedans = new Set(ici.map((x) => x.id)), entre = base[Math.floor(alea() ** 1.5 * base.length)];
    if (dedans.has(entre.id)) continue;
    const essai = demeler(ici.map((x) => (x === sort ? entre : x))), w = valeur(essai);
    if (w > v || alea() < Math.exp((w - v) / (1.6 * (1 - i / T) + 0.02))) { ici = essai; v = w; }
    if (v > vm) { meilleur = ici; vm = v; }
  }
  // Dans le sens qui commence par le plus proche du départ
  return distance(depart, meilleur[0]) > distance(depart, meilleur[meilleur.length - 1]) + 1 ? meilleur.slice().reverse() : meilleur;
}

/* ---------- Mettre une énigme devant chaque lieu ---------- */
const FAMILLE = { photo: 'photo', dessin: 'creer', texte: 'creer', legende: 'creer', alphabet: 'creer' };
const famille = (e) => FAMILLE[e.t] || 'question';
const enigmesDe = (banque, genre, role) => { const l = [genre, GENRES[genre].aussi].filter(Boolean); return banque.filter((e) => e.role === role && l.includes(e.lieu)); };
/* « Mon tout est une petite église » ne mène qu'à une chapelle, et l'horloge du clocher qu'à un clocher */
const PRECIS = [[/^la chapelle$/i, /chapelle/i], [/^le clocher$/i, /clocher|beffroi|campanile/i], [/^le marché$/i, /march[ée]/i], [/^la balançoire$/i, /balan[çc]oire/i]];
const convient = (e, x) => { const mot = e.p?.[e.b[0]] || ''; return x.genre === 'clocher' || PRECIS.every(([m, n]) => !m.test(mot) || n.test(x.nom)); };
/* Rend, pour chaque lieu : { aller, jouer, observer: [] }. Pas deux fois la même, et des épreuves variées. evites : les questions déjà montrées. tenues : par lieu, les énigmes à ne pas changer. */
export function attribuer(lieux, banque, { publicVise = 'famille', style = 'melange', graine = 1, evites = null, tenues = null }) {
  const alea = hasard(graine * 7 + 3), { niveaux } = PUBLICS[publicVise], pris = new Set(), tirer = (l, note) => l.map((e) => [note(e) + alea() * 1.6, e]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  const envie = { melange: { question: 1.6, photo: 1.2, creer: 0.9 }, enigmes: { question: 3, photo: 0.4, creer: 0.4 }, photos: { question: 0, photo: 3, creer: 0.8 } }[style];
  let avant = null;
  const compte = {}; // un dessin de temps en temps, pas à chaque étape
  // En classe, une étape sur trois environ fait des maths : assez pour travailler, pas au point de poser toujours la même question
  let maths = Math.max(1, Math.round(lieux.length / 3));
  for (const x of lieux) { const i = tenues?.get(x.id); if (i?.aller) pris.add(i.aller.q); if (i?.jouer) { pris.add(i.jouer.q); compte[i.jouer.t] = (compte[i.jouer.t] || 0) + 1; if (i.jouer.m) maths--; } }
  return lieux.map((x) => {
    const { grave } = GENRES[x.genre], tenue = tenues?.get(x.id);
    if (tenue) { avant = tenue.jouer ? famille(tenue.jouer) : avant; return tenue; }
    const bons = (l) => { const libre = l.filter((e) => !pris.has(e.q)); return libre.filter((e) => niveaux.includes(e.n)).length ? libre.filter((e) => niveaux.includes(e.n)) : libre.filter((e) => e.n <= Math.max(...niveaux) + (publicVise === 'petits' && !grave ? 0 : 1)); };
    const aller = tirer(bons(enigmesDe(banque, x.genre, 'aller').filter((e) => convient(e, x))), (e) => (evites?.has(e.q) ? -1.5 : 0));
    if (aller) pris.add(aller.q);
    let jouer = tirer(bons(enigmesDe(banque, x.genre, 'jouer')), (e) => envie[famille(e)] - (famille(e) === avant && style === 'melange' ? 1.4 : 0) - (famille(e) === 'question' || (e.t === 'photo' && style === 'photos') ? 0 : 0.9 * (compte[e.t] || 0)) + (e.m && publicVise === 'classe' ? (maths > 0 ? 0.4 : -1) : 0) - (evites?.has(e.q) ? 1.5 : 0) - (e.m && publicVise === 'petits' ? 1 : 0));
    // Une question sur ce lieu-ci vaut mieux qu'une question sur son genre
    const propres = style === 'photos' ? [] : questionsDuLieu(x, { alea, petits: publicVise === 'petits' }).filter((e) => !pris.has(e.q));
    if (propres.length && !(publicVise === 'classe' && jouer?.m) && !(style === 'melange' && avant === 'question' && alea() < 0.3)) jouer = tirer(propres, (e) => 1 - (compte[e.source] || 0) * 1.2 - (evites?.has(e.q) ? 1 : 0) - propres.indexOf(e) * 0.3);
    if (jouer?.source) compte[jouer.source] = (compte[jouer.source] || 0) + 1;
    // Rien pour ce lieu à ce niveau : un défi qui se joue partout
    if (!jouer && !grave) jouer = tirer(banque.filter((e) => e.cat === 'Défis photo' && !pris.has(e.q)), () => 0);
    if (jouer?.m) maths--;
    if (jouer) { pris.add(jouer.q); avant = famille(jouer); compte[jouer.t] = (compte[jouer.t] || 0) + 1; }
    return { aller, jouer, observer: enigmesDe(banque, x.genre, 'observer').slice().sort((a, b) => a.n - b.n).slice(0, 3) };
  });
}

/* ---------- Les mots ---------- */
const voyelle = /^[aeiouyhâàéèêëîïôöûü]/i;
export const deVille = (v) => (/^le /i.test(v) ? `du ${v.slice(3)}` : /^les /i.test(v) ? `des ${v.slice(4)}` : voyelle.test(v) ? `d’${v}` : `de ${v}`);
export const aVille = (v) => (/^le /i.test(v) ? `au ${v.slice(3)}` : /^les /i.test(v) ? `aux ${v.slice(4)}` : `à ${v}`);
const minuscule = (x) => x.charAt(0).toLowerCase() + x.slice(1), sansArticle = (x) => x.replace(/^(l’|les? |la |une? |au |à la |à l’)/i, '');
/* « le château » + « Château royal de Senlis » → « le Château royal de Senlis » ; « une statue » + « Diane au Cerf » → « une statue : Diane au Cerf » */
export function lieuTrouve(mot, nom) {
  const m = minuscule(mot), nu = sansArticle(m);
  if (!nom) return m;
  if (!nom.toLowerCase().startsWith(nu.toLowerCase())) return `${m} : ${nom}`;
  const article = m.slice(0, m.length - nu.length).replace(/^une /, 'la ').replace(/^un /, 'le '), elision = /^(l[ea] )$/.test(article) && voyelle.test(nom);
  return `${elision ? 'l’' : article}${nom}`;
}
const majuscule = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const BINGO = ['un chat à une fenêtre', 'une porte bleue', 'une plume', 'une fleur jaune', 'un cœur, n’importe où', 'un nombre à trois chiffres', 'une très vieille pierre', 'un oiseau posé', 'une girouette'];

/* ---------- Le rallye ---------- */
/* chemins : un tronçon par intervalle (départ, étapes…, départ), ou null. idees : les énigmes déjà choisies avec attribuer. Rend un parcours complet, entièrement modifiable. */
export function fabriquerRallye({ depart, lieux, chemins, banque, publicVise = 'famille', style = 'melange', ville = '', rue = '', graine = 1, idees = attribuer(lieux, banque, { publicVise, style, graine }) }) {
  const pub = PUBLICS[publicVise], P = nouveauParcours(pub.reglage), devine = style === 'enigmes' || style === 'melange';
  const noms = { melange: ['Le grand rallye', 'de'], enigmes: ['Les mystères', 'de'], photos: ['Chasse aux images', 'à'] }[style];
  Object.assign(P, {
    titre: ville ? `${noms[0]} ${noms[1] === 'de' ? deVille(ville) : aVille(ville)}` : noms[0], sousTitre: { petits: 'Pour les petits explorateurs', famille: 'À faire en famille', amis: 'En équipes', classe: 'En équipes', adultes: 'Pour curieux de tout âge' }[publicVise],
    intro: { melange: 'Suivez la carte, devinez les lieux, répondez, photographiez. Ouvrez l’œil : la réponse est souvent plus haut que vous ne croyez.', enigmes: 'Chaque étape commence par une devinette. Trouvez l’endroit, allez-y, et la suite vous sera donnée.', photos: 'À chaque étape, une photo à inventer. Pas besoin d’être beau, il faut être drôle.' }[style],
  });
  const seul = P.options.equipes === 'aucune';
  Object.assign(P.options, { deblocage: { position: true, qr: false, mot: false }, rendezVous: { texte: rue ? `Le départ : ${rue}` : 'Le départ', position: { lat: depart.lat, lon: depart.lon, rayon: 30 } } });
  const plan = new Map();
  P.etapes = lieux.map((x, i) => {
    const G = GENRES[x.genre], { aller, jouer, observer } = idees[i], secret = devine && aller && !(style === 'melange' && i % 2), cache = !!jouer?.cache, nom = (!cache && x.nom) || majuscule(G.un); // « Statue de Jeanne d'Arc » donnerait la réponse
    let titre = secret ? G.titres[(graine + i) % G.titres.length] : nom;
    if (plan.has(titre)) titre = secret ? `${titre} (${plan.get(titre) + 1})` : titre;
    plan.set(titre, (plan.get(titre) || 0) + 1);
    const e = nouvelleEtape(P, {
      nom: titre, lieu: nom, genre: x.genre, averifier: true, position: { lat: x.lat, lon: x.lon, rayon: G.rayon },
      guidage: secret && publicVise !== 'petits' ? 'distance' : 'fleche',
      aller: secret ? aller.q : x.nom && !cache ? `Direction : ${x.nom}.` : `Cherchez ${G.un}.`,
    });
    if (jouer) poserEnigme(e, jouer);
    if (pub.reglage !== 'fete') e.repondre.forEach((m) => { if (m.validation === 'vote') m.validation = 'honneur'; });
    const mot = secret && aller.p[aller.b[0]];
    e.reussite = cache ? `Oui, c’est ${jouer.b[0]} !` : secret ? `Bien trouvé ! C’était ${lieuTrouve(mot, x.nom)}.` : '';
    e.note = ['Étape proposée automatiquement, d’après OpenStreetMap. Allez voir : est-ce ouvert, visible, sans danger ? Le repère est posé au milieu du lieu, glissez-le devant l’entrée.', jouer?.source && `La question vient de ${SOURCES[jouer.source]} : vérifiez que la réponse se trouve bien sur place.`, observer.length && `À demander sur place, si la réponse s’y trouve :\n${observer.map((o) => `• ${o.q}`).join('\n')}`].filter(Boolean).join('\n\n');
    return e;
  });
  if (chemins?.length) P.trace = { l: chemins.filter((l) => l.length > 1).map((l) => encoder(simplifier(l, 3))), origine: 'chemins', montrer: style !== 'enigmes' };
  if (publicVise !== 'adultes') P.quetes.push({ id: identifiant(5), type: 'bingo', nom: 'Bingo du promeneur', consigne: 'Ouvrez l’œil en marchant. Qui trouve tout ?', bonus: 9, apres: null, photo: false, validation: 'honneur', cases: BINGO.slice() });
  Object.assign(P.fiche, { lieu: ville, age: { petits: 'Dès 6 ans', famille: 'Dès 8 ans', adultes: 'Dès 14 ans' }[publicVise] || '', difficulte: publicVise === 'adultes' ? 'Moyen' : 'Facile' });
  if (seul) P.options.nbEquipes = 1;
  return P;
}
/* Les lieux remarquables qu'on longe sans s'y arrêter : de quoi faire des surprises */
export function enPassant(lieux, retenus, trace, max = 3) {
  if (!trace || trace.length < 2) return [];
  return lieux.filter((x) => x.wiki && !GENRES[x.genre].grave && !retenus.some((y) => y.id === x.id || distance(x, y) < 70) && surTrace(trace, x).ecart < 45).sort((a, b) => b.interet - a.interet).reduce((r, x) => (r.length < max && r.every((y) => distance(x, y) > 90) ? [...r, x] : r), []);
}
