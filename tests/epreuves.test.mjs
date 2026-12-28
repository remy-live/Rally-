import test from 'node:test';
import assert from 'node:assert/strict';
import { partEstimation } from '../src/epreuves/estimation.js';
import alphabet, { lettresDuMot, PISTES } from '../src/epreuves/alphabet.js';
import { rangees } from '../src/noyau/affiche.js';
import { versFacons, depuisEtape } from '../src/atelier/convertir.js';
import { cibles, ferme, cercleDe } from '../src/epreuves/trouver.js';
import { chaleur } from '../src/epreuves/chaud.js';

test('estimation : la note baisse avec l’écart', () => {
  assert.equal(partEstimation(32, 32, 10), 1);
  assert.equal(partEstimation(35, 32, 10), 1);
  assert.ok(partEstimation(40, 32, 10) > 0.5 && partEstimation(40, 32, 10) < 1);
  assert.equal(partEstimation(100, 32, 10), 0);
  assert.equal(partEstimation(0, 0, 10), 1);
});
test('trouver : toucher, entourer, barrer', () => {
  const m = { geste: 'toucher', cibles: [{ x: 0.2, y: 0.3, r: 0.05 }, { x: 0.8, y: 0.7, r: 0.05 }] };
  assert.equal(cibles(m, [{ x: 0.21, y: 0.31, r: 0 }]).trouvees, 1);
  assert.equal(cibles(m, [{ x: 0.21, y: 0.31 }, { x: 0.2, y: 0.3 }]).trouvees, 1);
  assert.equal(cibles(m, [{ x: 0.5, y: 0.5 }]).trouvees, 0);
  const tour = Array.from({ length: 20 }, (_, i) => [0.8 + 0.06 * Math.cos(i / 3), 0.7 + 0.06 * Math.sin(i / 3)]);
  assert.ok(ferme(tour));
  assert.ok(!ferme([[0, 0], [0.5, 0.5], [0.6, 0.9], [0.9, 0.9]]));
  assert.deepEqual(cibles({ ...m, geste: 'entourer' }, [cercleDe(tour)]).ok, [true]);
  assert.equal(cibles({ ...m, geste: 'barrer' }, [{ pts: [[0.1, 0.3], [0.3, 0.3]] }]).trouvees, 1);
  assert.equal(cibles({ ...m, geste: 'barrer' }, [{ pts: [[0.1, 0.5], [0.3, 0.5]] }]).trouvees, 0);
});
test('chaud ou froid', () => {
  assert.equal(chaleur(5, 12), 1);
  assert.ok(chaleur(30, 12) > chaleur(100, 12));
  assert.equal(chaleur(5000, 12), 0);
});
test('le mot en photos : lettres sans accent ni espace, huit au plus, sur deux rangs au-delà de trois', () => {
  assert.deepEqual(lettresDuMot('Fête !'), ['F', 'E', 'T', 'E']);
  assert.equal(lettresDuMot('Notre-Dame de la Couture').length, 8);
  assert.deepEqual([3, 4, 5, 6, 7, 8].map(rangees), [[3], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4]]);
  assert.ok([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].every((l) => PISTES[l]));
  assert.deepEqual(alphabet.verifier({ mot: '' }), []); assert.equal(alphabet.verifier({ mot: 'é' }).length, 1);
});
test('la banque sait poser les deux jeux de photo, et les reprendre', () => {
  const [m] = versFacons({ t: 'alphabet', q: '…', mot: 'JEU' }), [l] = versFacons({ t: 'legende', q: '…', face: 'arriere' });
  assert.equal(m.type, 'alphabet'); assert.equal(m.mot, 'JEU'); assert.equal(l.type, 'legende'); assert.equal(l.face, 'arriere');
  assert.equal(depuisEtape({ question: 'x', explication: '', indices: [], repondre: [m] }).mot, 'JEU');
});
