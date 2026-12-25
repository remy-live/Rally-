import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, inflateRawSync, constants } from 'node:zlib';
import { empaqueter, depaqueter, cleNouvelle, compacter, decompacter, chiffrerTexte, dechiffrerTexte, versB64url, depuisB64 } from '../src/noyau/paquet.js';
import { degonfler, emballer } from '../src/noyau/degonfler.js';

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
test('un vieux téléphone, sans la compression du navigateur, lit et écrit les mêmes fichiers', async () => {
  const objet = { long: 'étape '.repeat(30000) }, publie = await empaqueter({ parcours, medias }), lien = await compacter(objet), garde = globalThis.CompressionStream;
  globalThis.CompressionStream = undefined;
  let ecrit, lienEcrit;
  try {
    assert.deepEqual((await depaqueter(publie)).parcours, parcours);
    assert.deepEqual(await decompacter(lien), objet);
    ecrit = await empaqueter({ parcours, medias });
    lienEcrit = await compacter(objet);
    assert.deepEqual((await depaqueter(ecrit)).parcours, parcours);
  } finally {
    globalThis.CompressionStream = garde;
  }
  assert.deepEqual((await depaqueter(ecrit)).parcours, parcours);
  assert.deepEqual(await decompacter(lienEcrit), objet);
});
test('décompresser : blocs bruts, fixes et dynamiques, fichiers abîmés', () => {
  let graine = 7;
  const alea = (n) => (graine = (graine * 48271) % 2147483647) % n;
  const essais = [new Uint8Array(0), new Uint8Array(100000), Uint8Array.from({ length: 70000 }, () => alea(256)), ...Array.from({ length: 60 }, () => { const lettres = 1 + alea(60); return Uint8Array.from({ length: alea(4000) }, () => alea(lettres)); })];
  for (const x of essais) {
    for (const level of [0, 1, 9]) for (const strategy of [constants.Z_DEFAULT_STRATEGY, constants.Z_FIXED, constants.Z_HUFFMAN_ONLY]) assert.deepEqual(Buffer.from(degonfler(new Uint8Array(deflateRawSync(x, { level, strategy })))), Buffer.from(x));
    assert.deepEqual(inflateRawSync(emballer(x)), Buffer.from(x));
  }
  for (const x of [[], [7], [255, 255, 255]]) assert.throws(() => degonfler(new Uint8Array(x)), /coupé|abîmé/);
});
