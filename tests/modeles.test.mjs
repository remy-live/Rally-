import test from 'node:test';
import assert from 'node:assert/strict';
import { MODELES, fabriquerModele } from '../src/atelier/modeles.js';
import { verifierParcours } from '../src/atelier/verifier.js';
import { nettoyer } from '../src/noyau/format.js';

test('les modèles s’ouvrent sans erreur ; anniversaire et classe sont jouables tels quels', async () => {
  for (const k of Object.keys(MODELES)) {
    const P = fabriquerModele(k), r = (await verifierParcours(P)).filter((x) => x.niveau === 'bloque').map((x) => x.texte);
    assert.equal(nettoyer(structuredClone(P)).etapes.length, P.etapes.length);
    if (k !== 'balade') assert.deepEqual(r, [], k);
    else assert.ok(r.length > 0, 'le village reste à compléter');
  }
});
