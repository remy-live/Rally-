import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { creerZip, ouvrirZip } from '../src/noyau/zip.js';
import { lireExif, encreSur } from '../src/noyau/images.js';

test('zip : écrire puis relire, et lisible par un autre outil', async () => {
  const b = creerZip([{ nom: 'Équipe bleue/photo 1.jpg', donnees: new Uint8Array([1, 2, 3]) }, { nom: 'b.txt', donnees: new TextEncoder().encode('bonjour'.repeat(50)) }]);
  const o = new Uint8Array(await b.arrayBuffer());
  const l = ouvrirZip(o);
  assert.deepEqual(l.map((x) => x.nom), ['Équipe bleue/photo 1.jpg', 'b.txt']);
  assert.deepEqual([...(await l[0].lire())], [1, 2, 3]);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rly'));
  fs.writeFileSync(path.join(d, 'a.zip'), o);
  const r = execFileSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),z.namelist());z2=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED);z2.writestr("quiz.json","{\\"a\\":1}"*100);z2.close()', path.join(d, 'a.zip'), path.join(d, 'c.zip')]).toString();
  assert.match(r, /^None \['Équipe bleue\/photo 1\.jpg', 'b\.txt'\]/);
  const c = ouvrirZip(new Uint8Array(fs.readFileSync(path.join(d, 'c.zip'))));
  assert.equal(new TextDecoder().decode(await c[0].lire()), '{"a":1}'.repeat(100));
});

function exifFactice({ petit, lat, lon }) {
  // TIFF minimal : IFD0 (orientation, GPS) puis IFD GPS
  const b = new DataView(new ArrayBuffer(200)), l = petit;
  b.setUint8(0, l ? 0x49 : 0x4d); b.setUint8(1, l ? 0x49 : 0x4d); b.setUint16(2, 42, l); b.setUint32(4, 8, l);
  b.setUint16(8, 2, l);
  b.setUint16(10, 0x112, l); b.setUint16(12, 3, l); b.setUint32(14, 1, l); b.setUint16(18, 6, l);
  b.setUint16(22, 0x8825, l); b.setUint16(24, 4, l); b.setUint32(26, 1, l); b.setUint32(30, 40, l);
  b.setUint16(40, 4, l);
  const e = (k, tag, type, nb, val, car) => { const p = 42 + k * 12; b.setUint16(p, tag, l); b.setUint16(p + 2, type, l); b.setUint32(p + 4, nb, l); if (car) b.setUint8(p + 8, car.charCodeAt(0)); else b.setUint32(p + 8, val, l); };
  e(0, 1, 2, 2, 0, lat < 0 ? 'S' : 'N'); e(1, 2, 5, 3, 100); e(2, 3, 2, 2, 0, lon < 0 ? 'W' : 'E'); e(3, 4, 5, 3, 130);
  const dms = (p, v) => { v = Math.abs(v); const d = Math.floor(v), m = Math.floor((v - d) * 60), s = Math.round(((v - d) * 60 - m) * 60 * 1000); [[d, 1], [m, 1], [s, 1000]].forEach(([n, q], i) => { b.setUint32(p + i * 8, n, l); b.setUint32(p + i * 8 + 4, q, l); }); };
  dms(100, lat); dms(130, lon);
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 210, 0x45, 0x78, 0x69, 0x66, 0, 0, ...new Uint8Array(b.buffer)]);
}
test('position cachée dans une photo', () => {
  for (const petit of [true, false]) {
    for (const [lat, lon] of [[49.218067, 2.421895], [-33.8568, -70.6483]]) {
      const r = lireExif(exifFactice({ petit, lat, lon }));
      assert.ok(Math.abs(r.position.lat - lat) < 1e-5 && Math.abs(r.position.lon - lon) < 1e-5, JSON.stringify(r));
      assert.equal(r.orientation, 6);
    }
  }
  assert.deepEqual(lireExif(new Uint8Array(500)), {});
});
test('encre lisible', () => {
  assert.equal(encreSur('#ffd166'), '#16262b');
  assert.equal(encreSur('#8e1f74'), '#ffffff');
});

test('un PDF d’images se lit : table des objets, pages, titre accentué', async () => {
  const { pdfImages } = await import('../src/noyau/pdf.js');
  const jpeg = new Uint8Array([255, 216, 255, 217]), o = pdfImages([{ octets: jpeg, l: 10, h: 14 }, { octets: jpeg, l: 10, h: 14 }], { titre: 'Forêt 🌲', auteur: 'Rémy' }), s = Buffer.from(o).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'));
  assert.match(s, /\/Count 2/);
  assert.match(s, /FEFF0046006F007200EA00740020D83CDF32/);
  const debut = +/startxref\n(\d+)/.exec(s)[1], lignes = s.slice(debut).split('\n');
  assert.equal(lignes[0], 'xref');
  const n = +lignes[1].split(' ')[1];
  for (let k = 1; k < n; k++) assert.ok(s.startsWith(`${k} 0 obj`, +lignes[2 + k].slice(0, 10)), `objet ${k}`);
});
test('album : les photos tiennent dans la largeur', async () => {
  const { disposer } = await import('../src/noyau/album.js');
  for (const f of [[1.33], [0.75], [1.33, 0.75], [1.33, 1.33, 1.33], [0.75, 0.75, 0.75], [1.33, 1.33, 0.7, 1.9], [1, 1, 1, 1, 1, 1], [5, 0.1]]) {
    const D = disposer(f, 1000, { haut: 400 });
    assert.equal(D.cases.length, f.length);
    assert.ok(D.cases.every((c) => c.x >= -0.5 && c.x + c.l <= 1000.5 && c.h <= 400.5 && c.y + c.h <= D.h + 0.5), f.join());
  }
  assert.equal(disposer([], 1000).h, 0);
});
