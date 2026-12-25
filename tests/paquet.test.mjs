import test from 'node:test';
import assert from 'node:assert/strict';
import { empaqueter, depaqueter, cleNouvelle, compacter, decompacter, chiffrerTexte, dechiffrerTexte, versB64url, depuisB64 } from '../src/noyau/paquet.js';

const parcours = { titre: 'Été à Saint-Leu 🧭', etapes: [{ id: 'a', nom: 'Départ' }] };
const medias = [{ id: 'm1', type: 'image', mime: 'image/jpeg', nom: 'a.jpg', donnees: new Uint8Array([1, 2, 3, 250]) }, { id: 'm2', type: 'son', mime: 'audio/mpeg', nom: 'b.mp3', donnees: new Uint8Array(70000).fill(7) }];

test('aller-retour en clair et chiffré', async () => {
  for (const cle of [null, cleNouvelle()]) {
    const f = await empaqueter({ parcours, medias }, cle);
    const r = await depaqueter(f, cle);
    assert.deepEqual(r.parcours, parcours);
    assert.deepEqual([...r.medias[0].donnees], [1, 2, 3, 250]);
    assert.equal(r.medias[1].donnees.length, 70000);
    assert.equal(r.medias[1].mime, 'audio/mpeg');
  }
});
test('chiffré : illisible sans la clé', async () => {
  const f = await empaqueter({ parcours, medias }, cleNouvelle());
  await assert.rejects(depaqueter(f), /cle/);
  await assert.rejects(depaqueter(f, cleNouvelle()), /cle/);
  assert.ok(!new TextDecoder('latin1').decode(f).includes('Saint-Leu'));
  await assert.rejects(depaqueter(new Uint8Array([1, 2, 3, 4, 5, 6])), /format/);
});
test('liens et messages', async () => {
  const o = { a: 1, t: 'é à 🧭', l: Array(50).fill('abc') };
  const c = await compacter(o);
  assert.match(c, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decompacter(c), o);
  const k = cleNouvelle();
  assert.equal(k.length, 22);
  assert.deepEqual(await dechiffrerTexte(await chiffrerTexte(o, k), k), o);
  assert.deepEqual([...depuisB64(versB64url(new Uint8Array([255, 254, 0, 1])))], [255, 254, 0, 1]);
});
