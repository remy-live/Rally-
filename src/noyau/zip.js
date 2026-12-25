/* Archives .zip : en écrire (photos d'une partie, planches) et en lire (packs du Quiz). Rien d'autre que le strict nécessaire. */
import { decomprimer } from './paquet.js';

let table;
function crc32(o) {
  if (!table) table = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  let c = 0xffffffff;
  for (let i = 0; i < o.length; i++) c = table[(c ^ o[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* fichiers : [{ nom, donnees: Uint8Array, date }] → Blob */
export function creerZip(fichiers) {
  const enc = new TextEncoder(), morceaux = [], index = [];
  let pos = 0;
  for (const f of fichiers) {
    const nom = enc.encode(f.nom), d = f.donnees instanceof Uint8Array ? f.donnees : new Uint8Array(f.donnees), crc = crc32(d), t = new Date(f.date || Date.now());
    const heure = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), jour = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
    const e = new DataView(new ArrayBuffer(30));
    e.setUint32(0, 0x04034b50, true); e.setUint16(4, 20, true); e.setUint16(6, 0x0800, true); e.setUint16(10, heure, true); e.setUint16(12, jour, true);
    e.setUint32(14, crc, true); e.setUint32(18, d.length, true); e.setUint32(22, d.length, true); e.setUint16(26, nom.length, true);
    morceaux.push(new Uint8Array(e.buffer), nom, d);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, heure, true); c.setUint16(14, jour, true);
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nom.length, true); c.setUint32(42, pos, true);
    index.push(new Uint8Array(c.buffer), nom);
    pos += 30 + nom.length + d.length;
  }
  const taille = index.reduce((s, x) => s + x.length, 0), fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true); fin.setUint32(12, taille, true); fin.setUint32(16, pos, true);
  return new Blob([...morceaux, ...index, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/* octets → [{ nom, lire(): Promise<Uint8Array> }] */
export function ouvrirZip(octets) {
  const o = octets instanceof Uint8Array ? octets : new Uint8Array(octets), v = new DataView(o.buffer, o.byteOffset, o.byteLength), dec = new TextDecoder();
  let f = o.length - 22;
  while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw new Error('zip');
  const n = v.getUint16(f + 10, true), r = [];
  let p = v.getUint32(f + 16, true);
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const methode = v.getUint16(p + 10, true), taille = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), ou = v.getUint32(p + 42, true);
    const nom = dec.decode(o.subarray(p + 46, p + 46 + ln));
    if (!nom.endsWith('/')) {
      r.push({ nom, lire: async () => {
        const debut = ou + 30 + v.getUint16(ou + 26, true) + v.getUint16(ou + 28, true), d = o.slice(debut, debut + taille);
        return methode === 8 ? decomprimer(d) : d;
      } });
    }
    p += 46 + ln + lx + lc;
  }
  return r;
}
