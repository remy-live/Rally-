import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { genreDe, lieuxDepuis, choisir, mesureDe, rayonDe, fabriquerRallye, enPassant, attribuer, deVille, aVille, PUBLICS, STYLES, DUREES } from '../src/atelier/composer.js';
import { GENRES } from '../donnees/lieux.js';
import { distance } from '../src/noyau/position.js';
import { nettoyer, versionJoueurs } from '../src/noyau/format.js';
import { verifierParcours } from '../src/atelier/verifier.js';
import { SENLIS, GERBEROY } from './lieux-osm.mjs';
import { depuisWikipedia, depuisLaCarte, parOverpass } from '../src/services/osm.js';

const banque = JSON.parse(readFileSync(new URL('../donnees/banque.json', import.meta.url)));
const lieux = lieuxDepuis(SENLIS.elements, SENLIS.depart, 1500), village = lieuxDepuis(GERBEROY.elements, GERBEROY.depart, 1500);
const boucle = (d, l) => l.reduce((s, x, i) => s + distance(i ? l[i - 1] : d, x), 0) + distance(l.at(-1), d);

test('reconnaître un lieu', () => {
  assert.equal(genreDe({ amenity: 'lavoir' }), 'lavoir');
  assert.equal(genreDe({ historic: 'memorial', memorial: 'war_memorial' }), 'memoire');
  assert.equal(genreDe({ historic: 'memorial', name: 'Statue de Thomas Couture' }), 'statue');
  assert.equal(genreDe({ tourism: 'artwork', artwork_type: 'mural' }), 'fresque');
  assert.equal(genreDe({ amenity: 'place_of_worship', religion: 'muslim' }), 'culte');
  for (const t of [{ historic: 'memorial', memorial: 'stolperstein' }, { leisure: 'garden' }, { leisure: 'garden', name: 'x', access: 'private' }, { leisure: 'park', access: 'no' }, { leisure: 'pitch', sport: 'tennis' }, { tourism: 'information', information: 'guidepost' }, { historic: 'roman_road' }, {}]) assert.equal(genreDe(t), null, JSON.stringify(t));
});
test('les lieux de Senlis : ni privés, ni lointains, ni en double', () => {
  const noms = lieux.map((x) => x.nom);
  assert.ok(noms.includes('Château royal de Senlis') && noms.includes('Cathédrale Notre-Dame') && lieux.some((x) => x.genre === 'fontaine'));
  for (const x of ['Jardin du roi', 'Square Gérard de Nerval', 'Chaussée Brunehaut', 'Robert Salomon Nathan']) assert.ok(!noms.includes(x), x);
  lieux.forEach((a, i) => lieux.slice(i + 1).forEach((b) => assert.ok(distance(a, b) >= 18, `${a.nom} / ${b.nom}`)));
});
test('chaque type de lieu a de quoi jouer', () => {
  for (const [k, g] of Object.entries(GENRES)) {
    const l = banque.filter((e) => [k, g.aussi].includes(e.lieu));
    assert.ok(l.some((e) => e.role === 'aller'), `${k} : devinette`);
    assert.ok(l.some((e) => e.role === 'jouer'), `${k} : épreuve`);
    assert.ok(l.some((e) => e.role === 'observer'), `${k} : à observer`);
    if (g.grave) assert.ok(l.filter((e) => e.role === 'jouer').every((e) => e.g), `${k} : rien de comique`);
  }
  for (const e of banque) if (e.lieu) assert.ok(GENRES[e.lieu], e.lieu);
});
test('une boucle de la bonne longueur, avec des lieux variés et séparés', () => {
  for (const duree of DUREES) for (const cle of Object.keys(PUBLICS)) for (const graine of [1, 2, 3]) {
    const { nombre, longueur } = mesureDe(duree, cle), l = choisir({ depart: SENLIS.depart, lieux, nombre, longueur, graine, petits: cle === 'petits' });
    assert.equal(l.length, nombre);
    assert.equal(new Set(l.map((x) => x.id)).size, nombre);
    const L = boucle(SENLIS.depart, l) * 1.3;
    if (duree <= 60) assert.ok(L < longueur * 1.35, `${duree} ${cle} : ${Math.round(L)} pour ${longueur}`);
    assert.ok(l.filter((x) => x.genre === 'eglise').length <= 3);
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => assert.ok(distance(a, b) > 35, `${a.nom} ${b.nom}`)));
  }
});
test('la même graine redonne la même boucle, une autre la change', () => {
  const o = { depart: SENLIS.depart, lieux, nombre: 6, longueur: 2200 }, ids = (g) => choisir({ ...o, graine: g }).map((x) => x.id).join();
  assert.equal(ids(4), ids(4));
  assert.ok(new Set([1, 2, 3, 4, 5, 6].map(ids)).size >= 3);
});
test('remplacer une étape garde les autres', () => {
  const o = { depart: SENLIS.depart, lieux, nombre: 6, longueur: 2200, graine: 1 }, l = choisir(o), x = l[2], m = choisir({ ...o, graine: 2, fixes: l.filter((y) => y !== x), exclus: [x.id] });
  assert.equal(m.length, 6);
  assert.ok(!m.some((y) => y.id === x.id));
  assert.equal(m.filter((y) => l.includes(y)).length, 5);
});
test('un village : moins d’étapes, mais ça marche', () => {
  const l = choisir({ depart: GERBEROY.depart, lieux: village, nombre: 8, longueur: 2000 });
  assert.ok(l.length >= 6 && l.length <= village.length);
  assert.deepEqual(choisir({ depart: { lat: 45, lon: 0 }, lieux: village, nombre: 6, longueur: 2000 }), []);
});
test('le rallye proposé est jouable tout de suite, pour chaque public et chaque genre', async () => {
  for (const publicVise of Object.keys(PUBLICS)) for (const style of Object.keys(STYLES)) for (const graine of [1, 2]) {
    const { nombre, longueur } = mesureDe(60, publicVise), l = choisir({ depart: SENLIS.depart, lieux, nombre, longueur, graine }), chemins = [SENLIS.depart, ...l].map((p, i, t) => [p, t[i + 1] || SENLIS.depart]);
    const P = fabriquerRallye({ depart: SENLIS.depart, lieux: l, chemins, banque, publicVise, style, ville: 'Senlis', graine });
    const bloque = (await verifierParcours(P)).filter((x) => x.niveau === 'bloque');
    assert.deepEqual(bloque.map((x) => x.texte), [], `${publicVise} ${style}`);
    assert.equal(P.etapes.length, nombre);
    assert.ok(P.etapes.every((e) => e.repondre.length && e.question && e.aller && e.nom && e.averifier && /Allez voir/.test(e.note)));
    assert.equal(new Set(P.etapes.map((e) => e.question)).size, nombre, 'pas deux fois la même question');
    assert.equal(new Set(P.etapes.map((e) => e.nom)).size, nombre, 'des noms distincts');
    if (publicVise === 'petits') assert.ok(P.etapes.every((e) => e.guidage === 'fleche'));
    if (publicVise !== 'amis') assert.ok(P.etapes.every((e) => e.repondre.every((m) => m.validation !== 'vote')));
    if (style === 'enigmes') assert.equal(P.trace.montrer, false);
    if (style === 'enigmes' && publicVise !== 'petits') { l.forEach((x, i) => { if (x.nom) assert.ok(!P.etapes[i].nom.includes(x.nom) && !P.etapes[i].aller.includes(x.nom), 'le nom ne vend pas la mèche'); }); }
    // Devant un monument aux morts, rien de comique
    P.etapes.forEach((e) => { if (GENRES[e.genre].grave) assert.ok(banque.find((b) => b.q === e.question).g, e.question); });
    const V = versionJoueurs(nettoyer(structuredClone(P)));
    assert.ok(V.etapes.every((e) => !('genre' in e) && !('averifier' in e) && !('note' in e)));
  }
});
test('les surprises sont près du tracé, et jamais sur une étape', () => {
  const l = choisir({ depart: SENLIS.depart, lieux, nombre: 5, longueur: 1800, graine: 3 }), t = [SENLIS.depart, ...l, SENLIS.depart], s = enPassant(lieux, l, t);
  assert.ok(s.length <= 3 && s.every((x) => x.wiki && !l.includes(x)));
});
test('les épreuves varient', () => {
  const l = choisir({ depart: SENLIS.depart, lieux, nombre: 8, longueur: 3800 }), t = attribuer(l, banque, { publicVise: 'famille', style: 'melange' }).map((x) => x.jouer.t);
  assert.ok(new Set(t).size >= 3, t.join());
  assert.ok(attribuer(l, banque, { publicVise: 'amis', style: 'photos' }).filter((x) => x.jouer.t === 'photo').length >= 5);
});
test('les noms de ville', () => {
  assert.deepEqual(['Senlis', 'Amiens', 'Le Mans', 'Les Andelys', 'Honfleur'].map(deVille), ['de Senlis', 'd’Amiens', 'du Mans', 'des Andelys', 'd’Honfleur']);
  assert.deepEqual(['Senlis', 'Le Mans', 'Les Andelys'].map(aVille), ['à Senlis', 'au Mans', 'aux Andelys']);
  assert.equal(rayonDe(100), 350);
});
test('en secours : Wikipédia et la carte affichée', () => {
  const w = depuisWikipedia([{ nom: 'Lavoir de Villebourg', lat: 1, lon: 1 }, { nom: 'Bataille de Villebourg', lat: 1, lon: 1 }, { nom: 'Porte Creil', lat: 1, lon: 1 }]);
  assert.deepEqual(w.map((x) => x.genre), ['lavoir', 'porte']);
  const point = (subclass, name, lon) => ({ properties: { class: 'x', subclass, name }, geometry: { type: 'Point', coordinates: [lon, 49] } });
  const carte = { getStyle: () => ({ sources: { omt: {}, relief: {} } }), getSource: (s) => ({ type: s === 'omt' ? 'vector' : 'raster' }), querySourceFeatures: () => [point('place_of_worship', 'Église Saint-Leu', 2.1), point('place_of_worship', 'Église Saint-Leu', 2.1), point('castle', 'Château', 2.2), point('bank', 'Crédit', 2.3), point('playground', '', 2.4)] };
  assert.deepEqual(lieuxDepuis(depuisLaCarte(carte)).map((x) => x.genre).sort(), ['chateau', 'eglise', 'jeux']);
  assert.deepEqual(depuisLaCarte({ getStyle: () => { throw new Error('pas prête'); } }), []);
});
test('plusieurs serveurs : le premier qui répond bien gagne', async () => {
  const vrai = globalThis.fetch, vus = [], rep = (corps) => ({ ok: true, json: async () => JSON.parse(corps) });
  globalThis.fetch = async (u) => { vus.push(u); if (vus.length === 1) return rep('<html>occupé'); if (vus.length === 2) return { ok: false, status: 504 }; return rep('{"elements":[{"id":1}]}'); };
  try {
    assert.equal((await parOverpass({ lat: 49, lon: 2 }, 800, { patience: 30, limite: 900 })).length, 1);
    assert.equal(vus.length, 3);
    globalThis.fetch = async () => { throw new Error('réseau'); };
    await assert.rejects(parOverpass({ lat: 49, lon: 2 }, 800, { patience: 5, limite: 300 }));
    globalThis.fetch = () => new Promise(() => {});
    await assert.rejects(parOverpass({ lat: 49, lon: 2 }, 800, { patience: 5, limite: 60 }), /lent/);
  } finally { globalThis.fetch = vrai; }
});
