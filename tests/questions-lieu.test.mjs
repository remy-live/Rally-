import test from 'node:test';
import assert from 'node:assert/strict';
import { detailsDe, trou, naissance, questionsDuLieu, ce } from '../src/atelier/questions-lieu.js';
import { attribuer, fabriquerRallye, lieuxDepuis } from '../src/atelier/composer.js';
import { choisirEnigmes, lieuProche } from '../src/atelier/remplir.js';
import { readFileSync } from 'node:fs';

const banque = JSON.parse(readFileSync(new URL('../donnees/banque.json', import.meta.url)));
test('une inscription : un vrai mot manque, et l’extrait reste court', () => {
  const t = trou('Dans cette maison est né le 24 août 1787 le docteur Auguste Mannoury chirurgien et bienfaiteur de la ville', 'Plaque');
  assert.ok(!t.extrait.includes(t.mot)); assert.ok(t.extrait.includes('……')); assert.ok(t.mot.length >= 5); assert.ok(t.extrait.split(' ').length <= 18);
  assert.equal(trou('À nos morts', ''), null);
  // Le mot n'est pas dans le nom de l'étape
  assert.notEqual(trou('Ici vécut le peintre Boudinot pendant dix ans', 'Maison Boudinot').mot, 'Boudinot');
});
test('la date de naissance, dans l’article', () => {
  assert.deepEqual(naissance('L’abbaye est un monastère bénédictin. Elle fut fondée en 1010 par Judith de Bretagne.'), { annee: 1010 });
  assert.deepEqual(naissance('La basilique Notre-Dame est une église construite au XIVe siècle à Bernay.'), { siecle: 14 });
  assert.deepEqual(naissance('L’hôtel de ville date du XVIIᵉ siècle.'), { siecle: 17 });
  assert.deepEqual(naissance('C’est un beffroi édifié en 1448. Il sonne encore.'), { annee: 1448 });
  assert.deepEqual(naissance('Une halle élevée dans la seconde moitié du XVIe siècle.'), { siecle: 16 });
  assert.equal(naissance('Le pont a été détruit en 1944 puis reconstruit en 1950.'), null);
  assert.equal(naissance('La commune compte 10 000 habitants en 2019.'), null);
  assert.equal(naissance(''), null);
});
test('les questions du lieu : justes, et sans la réponse dans le nom', () => {
  assert.equal(ce('un hôtel particulier'), 'cet hôtel particulier'); assert.equal(ce('un lavoir'), 'ce lavoir'); assert.equal(ce('la mairie'), 'la mairie');
  const d = detailsDe({ historic: 'memorial', artist_name: 'Auguste Rodin; atelier', start_date: '1892', height: '7,5 m' }, 'Statue de Jeanne d’Arc');
  assert.deepEqual(d, { annee: 1892, artiste: 'Auguste Rodin', sujet: 'Jeanne d’Arc', hauteur: 7.5 });
  const l = questionsDuLieu({ genre: 'statue', nom: 'Statue de Jeanne d’Arc', details: d }, { alea: () => 0.4 });
  assert.deepEqual(l.map((q) => q.source), ['sujet', 'artiste', 'date', 'hauteur']);
  const date = l[2]; assert.equal(date.p[0], '1892'); assert.equal(new Set(date.p).size, 4);
  // Un mémorial : ni hauteur ni signature
  assert.deepEqual(questionsDuLieu({ genre: 'memoire', nom: '', details: { artiste: 'X Y', hauteur: 9 } }), []);
  assert.deepEqual(detailsDe({ start_date: 'C12' }), { siecle: 12 }); assert.equal(detailsDe({ start_date: 'before 1900' }), null);
});
test('dans un rallye proposé : la question du lieu passe devant, le nom ne la trahit pas', () => {
  const el = { type: 'node', id: 1, lat: 49.09, lon: 0.598, tags: { tourism: 'artwork', artwork_type: 'statue', name: 'Statue de Jacques Daviel' } }, [x] = lieuxDepuis([el]);
  assert.equal(x.details.sujet, 'Jacques Daviel');
  const V = { publicVise: 'famille', style: 'enigmes', graine: 3 }, idees = attribuer([x], banque, V);
  assert.equal(idees[0].jouer.source, 'sujet');
  const e = fabriquerRallye({ ...V, depart: { lat: 49.09, lon: 0.6 }, lieux: [x], banque, idees }).etapes[0];
  assert.ok(![e.nom, e.lieu, e.aller].some((s) => /Daviel/.test(s))); assert.match(e.reussite, /Daviel/); assert.equal(e.repondre[0].type, 'libre'); assert.ok(e.repondre[0].bonnes.includes('Daviel'));
  assert.match(e.note, /OpenStreetMap/);
});
test('remplir un parcours dessiné : le lieu proche décide, ailleurs c’est varié', () => {
  const x = { id: 'n1', genre: 'lavoir', nom: 'Lavoir', lat: 49.09, lon: 0.6, interet: 3 };
  assert.equal(lieuProche({ lat: 49.0901, lon: 0.6 }, [x]), x); assert.equal(lieuProche({ lat: 49.092, lon: 0.6 }, [x]), null);
  const etapes = [{ id: 'a', position: { lat: 49.09, lon: 0.6 } }, ...Array.from({ length: 8 }, (_, i) => ({ id: `v${i}`, position: { lat: 49.2 + i / 100, lon: 0.6 } }))], l = choisirEnigmes(etapes, [x], banque, { graine: 5 });
  assert.equal(l[0].lieu, x); assert.equal(l[0].jouer.lieu, 'lavoir');
  assert.ok(l.every((y) => y.jouer)); assert.equal(new Set(l.map((y) => y.jouer.q)).size, 9); assert.ok(new Set(l.slice(1).map((y) => y.jouer.t)).size >= 3);
  assert.ok(choisirEnigmes(etapes, [], banque, { quoi: 'photo' }).every((y) => y.jouer.t === 'photo'));
});
test('à Bernay, pour de vrai : chaque question parle de l’endroit', async () => {
  const { BERNAY } = await import('./bernay-osm.mjs'), l = lieuxDepuis(BERNAY), par = (nom) => l.find((x) => x.nom === nom), Q = (nom) => questionsDuLieu(par(nom), { alea: () => 0.3 });
  assert.equal(l.filter((x) => x.genre === 'eglise').length, 2); // l'abbatiale n'est comptée qu'une fois
  assert.ok(!l.some((x) => /Lévy/.test(x.nom)));
  assert.equal(lieuxDepuis([{ type: 'node', id: 9, lat: 49.08, lon: 0.59, tags: { railway: 'station', name: 'Bernay' } }])[0].nom, 'Gare de Bernay');
  assert.equal(Q('Jacques Daviel')[0].source, 'sujet'); assert.ok(Q('Jacques Daviel')[0].b.includes('Daviel'));
  assert.equal(par('Hôtel de la Gabelle').genre, 'hotel'); assert.equal(Q('Hôtel de la Gabelle')[0].q, 'De quelle année date cet hôtel particulier ?'); assert.equal(Q('Hôtel de la Gabelle')[0].p[0], '1750');
  assert.equal(par('Maison à pans de bois').genre, 'demeure'); assert.equal(Q('Maison à pans de bois')[0].p[0], 'Le XVIe siècle');
  // Un lieu de mémoire : on demande le prénom, pas « abattu » ni « victime »
  assert.deepEqual(Q('Plaque commémorative Jean HOUARD')[0].b, ['Roger']);
  assert.deepEqual(Q('Stèle commémorative des agents S.N.C.F.'), []);
  const V = { publicVise: 'famille', style: 'melange', graine: 4 }, idees = attribuer(l, banque, V);
  assert.ok(idees.filter((i) => i.jouer?.propre).length >= 4, String(idees.filter((i) => i.jouer?.propre).length));
  assert.equal(new Set(idees.map((i) => i.jouer?.q)).size, l.length);
});
