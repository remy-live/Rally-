import test from 'node:test';
import assert from 'node:assert/strict';
import { preparer } from '../src/atelier/nouveau.js';
import { sansPlace, traceAJour } from '../src/atelier/pose.js';
import { nouvelleEtape, situerEtape } from '../src/noyau/format.js';
import { encoder } from '../src/noyau/trace.js';

test('dehors, la position ouvre l’étape ; sans carte, c’est le QR', () => {
  for (const r of ['fete', 'classe', 'balade']) for (const f of ['carte', 'terrain']) assert.deepEqual(preparer(r, f).options.deblocage, { position: true, qr: false, mot: false });
  assert.equal(preparer('fete', 'sanscarte').options.deblocage.qr, true);
});
test('une étape sans rien s’ouvre avec sa position dès qu’on la place', () => {
  const P = preparer('balade', 'carte'), e = nouvelleEtape(P, { deblocage: { position: false, qr: false, mot: false } });
  assert.equal(sansPlace(e), false); situerEtape(e, { lat: 49, lon: 0.6 }); assert.equal(e.deblocage.position, true); assert.equal(e.position.rayon, 25);
  const q = nouvelleEtape(P, { deblocage: { position: false, qr: true, mot: false } }); situerEtape(q, { lat: 49, lon: 0.6 }); assert.equal(q.deblocage.position, false);
  assert.equal(sansPlace(nouvelleEtape(P)), true);
});
test('le tracé passe-t-il encore par toutes les étapes ?', () => {
  const P = preparer('balade', 'carte'), a = { lat: 49.09, lon: 0.6 }, b = { lat: 49.092, lon: 0.603 };
  P.etapes = [nouvelleEtape(P, { position: a }), nouvelleEtape(P, { position: b })];
  assert.equal(traceAJour(P), false); P.trace = { l: [encoder([a, b])], origine: 'auto', montrer: true }; assert.equal(traceAJour(P), true);
  P.etapes[1].position = { lat: 49.095, lon: 0.603 }; assert.equal(traceAJour(P), false);
});
