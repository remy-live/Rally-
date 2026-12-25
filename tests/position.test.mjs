import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, cap, destination, cardinal, arrive, surPlan, suiteAngle } from '../src/noyau/position.js';

const A = { lat: 49.218067, lon: 2.421895 };
test('distances et caps', () => {
  const B = destination(A, 45, 40);
  assert.ok(Math.abs(distance(A, B) - 40) < 0.01);
  assert.ok(Math.abs(cap(A, B) - 45) < 0.01);
  assert.equal(cardinal(45), 'le nord-est');
  assert.equal(cardinal(359), 'le nord');
  assert.equal(cardinal(-90), 'l’ouest');
  assert.ok(Math.abs(distance({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) - 391500) < 1500);
});
test('une aiguille passe le nord par le plus court chemin', () => {
  assert.equal(suiteAngle(null, 359), 359);
  assert.equal(suiteAngle(359, 1), 361);
  assert.equal(suiteAngle(1, 359), -1);
  assert.equal(suiteAngle(730, 350), 710);
  let a = null;
  for (let c = 0; c < 1500; c += 7) { const b = suiteAngle(a, -(c % 360)); if (a != null) assert.ok(Math.abs(b - a) < 8); a = b; }
});
test('arrivée : la tolérance suit la précision', () => {
  const cible = { ...A, rayon: 25 };
  assert.equal(arrive({ ...destination(A, 10, 20), precision: 5 }, cible).ok, true);
  assert.equal(arrive({ ...destination(A, 10, 45), precision: 5 }, cible).ok, false);
  assert.equal(arrive({ ...destination(A, 10, 45), precision: 30 }, cible).ok, true);
  assert.equal(arrive({ ...destination(A, 10, 300), precision: 2000 }, cible).ok, false);
  assert.equal(arrive({ ...destination(A, 10, 300), precision: 2000 }, cible).imprecis, true);
});
test('plan', () => {
  const plan = { ouest: 2.4, est: 2.5, nord: 49.25, sud: 49.15 };
  const c = surPlan(plan, { lat: 49.25, lon: 2.4 });
  assert.ok(Math.abs(c.x) < 1e-9 && Math.abs(c.y) < 1e-9);
  const m = surPlan(plan, { lat: 49.2, lon: 2.45 });
  assert.ok(Math.abs(m.x - 0.5) < 1e-6 && Math.abs(m.y - 0.5) < 0.01);
});
test('la première mesure attend que le joueur ait autorisé la position', async () => {
  const { mesurer } = await import('../src/noyau/position.js');
  const vrai = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), poser = (accord, delai) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    permissions: { query: async () => ({ state: accord }) },
    geolocation: { watchPosition: (ok) => { setTimeout(() => ok({ coords: { latitude: 49, longitude: 2, accuracy: 8 } }), delai); return 1; }, clearWatch() {} },
  } });
  try {
    poser('prompt', 90);
    assert.equal((await mesurer({ duree: 30, bonne: 1 })).precision, 8); // l'accord arrive bien après la durée normale
    poser('granted', 90);
    await assert.rejects(mesurer({ duree: 30, bonne: 1 }), (e) => e.code === 'lent');
  } finally { if (vrai) Object.defineProperty(globalThis, 'navigator', vrai); else delete globalThis.navigator; }
});
