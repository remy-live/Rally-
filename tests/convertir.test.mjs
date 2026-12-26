import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireListe, versFacons, poserEnigme, depuisEtape, lireQuiz, lireCircuit, estCircuit } from '../src/atelier/convertir.js';
import { nouveauParcours, nouvelleEtape } from '../src/noyau/format.js';
import { chargerEpreuve } from '../src/epreuves/catalogue.js';
import { traduire } from '../src/noyau/langue.js';

test('liste collée : blocs, une ligne, tableur, lettres', () => {
  const l = lireListe(`1. En quelle année le parc a-t-il ouvert ?
* 1887
- 1987
- 1787
? Levez les yeux
> C’est écrit sur la grille.

Quel animal est sculpté ?
= lion / un lion

Capitale de l’Italie ?
A) Milan
B) Rome
C) Naples
Réponse : B`);
  assert.equal(l.length, 3);
  assert.deepEqual([l[0].q, l[0].t, l[0].p, l[0].b, l[0].i, l[0].x], ['En quelle année le parc a-t-il ouvert ?', 'choix', ['1887', '1987', '1787'], [0], ['Levez les yeux'], 'C’est écrit sur la grille.']);
  assert.deepEqual(l[1].b, ['lion', 'un lion']);
  assert.deepEqual([l[2].p, l[2].b], [['Milan', 'Rome', 'Naples'], [1]]);
  const m = lireListe('Capitale de l’Espagne ? Madrid\n2) Combien de côtés a un hexagone ? = 6\nCapitale du Japon ? | Kyoto | *Tokyo | Osaka');
  assert.deepEqual(m.map((x) => [x.q, x.t, x.b]), [['Capitale de l’Espagne ?', 'libre', ['Madrid']], ['Combien de côtés a un hexagone ?', 'libre', ['6']], ['Capitale du Japon ?', 'choix', [1]]]);
  const t = lireListe('Capitale ?\tRome\tMilan\tNaples\n7 × 8 ?\t56');
  assert.deepEqual(t.map((x) => [x.t, x.p?.length || 0, x.b]), [['choix', 3, [0]], ['libre', 0, ['56']]]);
  const s = lireListe('Quel est le prénom de Hugo ?\nIndice : il a écrit Les Misérables\nRéponse : Victor\nQui a peint la Joconde ?\nRéponse : Léonard de Vinci');
  assert.equal(s.length, 2);
  assert.deepEqual([s[0].i, s[0].b, s[1].b], [['il a écrit Les Misérables'], ['Victor'], ['Léonard de Vinci']]);
  assert.deepEqual(lireListe('  '), []);
});
test('toute la banque donne des épreuves valables', async () => {
  const banque = JSON.parse(readFileSync(new URL('../donnees/banque.json', import.meta.url))), images = JSON.parse(readFileSync(new URL('../donnees/banque-images.json', import.meta.url)));
  assert.ok(banque.length > 400);
  for (const e of banque) {
    if (e.img) assert.ok(images[e.img], `image ${e.img}`);
    const x = poserEnigme(nouvelleEtape(null), e, e.img ? 'img' : null);
    for (const m of x.repondre) {
      const pb = (await chargerEpreuve(m.type)).verifier(m, x);
      if (e.vide) continue;
      assert.deepEqual(pb, [], `${e.id} ${e.q} : ${pb}`);
    }
  }
});
test('ranger une étape dans sa banque puis la ressortir', () => {
  const e = nouvelleEtape(null, { question: 'Q ?', explication: 'Parce que', repondre: versFacons({ t: 'choix', p: ['a', 'b', 'c'], b: [1], libre: 1, lb: ['b', 'bé'] }), indices: [{ texte: 'i', cout: 3 }] });
  const b = depuisEtape(e), y = poserEnigme(nouvelleEtape(null), b);
  assert.deepEqual(y.repondre.map((m) => m.type), ['libre', 'choix']);
  assert.deepEqual([y.repondre[0].bonnes, y.repondre[1].bonnes, y.indices[0].texte], [['b', 'bé'], [1], 'i']);
});
test('quiz exporté', () => {
  const z = lireQuiz({ app: 'quiz-remy', version: 1, quizzes: [{ title: 'Test', questions: [
    { type: 'choice', text: 'Q1', answers: ['a', 'b'], correct: [1], image: 'data:image/png;base64,AAEC' }, { type: 'number', text: 'Q2', answer: 12, unit: 'm' }, { type: 'order', text: 'Q3', answers: ['1', '2', '3'] },
    { type: 'circle', text: 'Q4', image: '/m/photo.jpg', targets: [{ x: 0.5, y: 0.5, r: 0.1 }], mark: 'circle' }, { type: 'curling', text: 'jeu' }, { type: 'choice', text: 'Q5', answers: ['x', 'y'], correct: [0], media: { kind: 'audio', file: 'air.mp3', start: 2, end: 9 } }] }] }, new Map([['photo.jpg', new Uint8Array([9])], ['air.mp3', new Uint8Array([7])]]));
  assert.equal(z[0].enigmes.length, 5);
  assert.equal(z[0].ignorees, 1);
  assert.deepEqual(z[0].enigmes.map((e) => e.t), ['choix', 'estimation', 'ordre', 'trouver', 'choix']);
  assert.equal(z[0].enigmes[0].image.octets.length, 3);
  assert.equal(z[0].enigmes[3].image.mime, 'image/jpeg');
  assert.deepEqual([z[0].enigmes[4].son.debut, z[0].enigmes[4].son.fin], [2, 9]);
});
test('circuit d’À bicyclette, anglais compris', () => {
  const j = { titre: 'Boucle', intro: 'Hello', etapes: [{ nom: 'Abbatiale', lat: 49.2, lon: 2.4, texte: 'Texte.', remarque: 'Remarque.', quiz: { question: 'Q ?', reponses: ['a', 'b', 'c'], bonne: 1 }, en: { nom: 'Abbey', texte: 'Text.', quiz: { question: 'Q?', reponses: ['A', 'B', 'C'] } } }], fin: { titre: 'Bravo', texte: 'Fini' }, en: { titre: 'Loop' } };
  assert.ok(estCircuit(j));
  const P = lireCircuit(j);
  assert.deepEqual([P.titre, P.etapes[0].position.lat, P.etapes[0].repondre[0].bonnes, P.fin.blocs.find((b) => b.type === 'texte').titre], ['Boucle', 49.2, [1], 'Bravo']);
  const V = traduire(P, 'en');
  assert.deepEqual([V.titre, V.etapes[0].nom, V.etapes[0].repondre[0].propositions], ['Loop', 'Abbey', ['A', 'B', 'C']]);
  assert.equal(nouveauParcours('balade').reglage, P.reglage);
});
