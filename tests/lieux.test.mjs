import test from 'node:test';
import assert from 'node:assert/strict';
import { chercher, situer } from '../src/services/lieux.js';

const geo = (properties, lon = 2.58, lat = 49.2) => ({ type: 'Feature', geometry: { coordinates: [lon, lat] }, properties });
test('la recherche passe par l’IGN quand Photon ne répond pas', async () => {
  const vrai = globalThis.fetch, vus = [];
  globalThis.fetch = async (u) => { vus.push(new URL(u).host); if (u.includes('photon')) throw new Error('coupé'); return { ok: true, json: async () => ({ features: u.includes('reverse') ? [geo({ street: 'Rue aux Flageards', housenumber: '10', name: '10 Rue aux Flageards', city: 'Senlis' })] : [geo({ name: 'Rue de Senlis', type: 'street', city: 'Tours', postcode: '37100', score: 0.9 }), geo({ name: 'Senlis', type: 'municipality', city: 'Senlis', postcode: '60300', context: '60, Oise, Hauts-de-France', score: 0.8 }), geo({ name: ['Cathédrale Notre-Dame'], city: ['Senlis'], postcode: ['60300'], score: 0.4 })] }) }; };
  try {
    const l = await chercher('Senlis', { lat: 49, lon: 2 });
    assert.deepEqual(l.map((x) => x.nom), ['Senlis', 'Rue de Senlis', 'Cathédrale Notre-Dame']);
    assert.equal(l[0].detail, '60300, Oise');
    assert.equal(l[2].detail, '60300 Senlis');
    assert.deepEqual(await situer({ lat: 49, lon: 2 }), { nom: '', rue: '10 Rue aux Flageards', ville: 'Senlis' });
    assert.deepEqual([...new Set(vus)], ['photon.komoot.io', 'data.geopf.fr']);
  } finally { globalThis.fetch = vrai; }
});
