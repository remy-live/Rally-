import test from 'node:test';
import assert from 'node:assert/strict';
import { partEstimation } from '../src/epreuves/estimation.js';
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
