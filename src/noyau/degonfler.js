/* Le format « deflate » pour les navigateurs qui ne l'ont pas (iPhone restés sous iOS 15, par exemple). Ce fichier n'est chargé que chez eux. */
const LONGUEURS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const PLUS_L = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTANCES = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const PLUS_D = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDRE = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/* Un code de Huffman : combien de codes de chaque longueur, et les symboles rangés dans l'ordre des codes */
function table(longueurs) {
  const nombre = new Uint16Array(16), suivant = new Uint16Array(16), symboles = new Uint16Array(longueurs.length);
  for (const l of longueurs) nombre[l]++;
  nombre[0] = 0;
  for (let l = 1; l < 16; l++) suivant[l] = suivant[l - 1] + nombre[l - 1];
  longueurs.forEach((l, s) => { if (l) symboles[suivant[l]++] = s; });
  return { nombre, symboles };
}
const suite = (n, l) => new Array(n).fill(l);
const FIXE = [table([...suite(144, 8), ...suite(112, 9), ...suite(24, 7), ...suite(8, 8)]), table(suite(30, 5))];

export function degonfler(o) {
  let pos = 0, bit = 0, n = 0, r = new Uint8Array(Math.max(4096, o.length * 4));
  const bits = (combien) => {
    let v = 0;
    for (let i = 0; i < combien; i++) {
      if (pos >= o.length) throw new Error('Fichier coupé');
      v |= ((o[pos] >> bit) & 1) << i;
      if (++bit === 8) { bit = 0; pos++; }
    }
    return v;
  };
  const symbole = ({ nombre, symboles }) => {
    for (let l = 1, code = 0, premier = 0, rang = 0; l < 16; l++) {
      code |= bits(1);
      if (code - nombre[l] < premier) return symboles[rang + code - premier];
      rang += nombre[l];
      premier = (premier + nombre[l]) << 1;
      code <<= 1;
    }
    throw new Error('Fichier abîmé');
  };
  const place = (combien) => {
    if (n + combien <= r.length) return;
    const g = new Uint8Array(Math.max(r.length * 2, n + combien));
    g.set(r);
    r = g;
  };
  const tables = () => {
    const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, courts = suite(19, 0), l = [];
    for (let i = 0; i < nc; i++) courts[ORDRE[i]] = bits(3);
    const code = table(courts);
    while (l.length < nl + nd) {
      const s = symbole(code);
      if (s < 16) l.push(s);
      else if (s === 16) l.push(...suite(3 + bits(2), l[l.length - 1]));
      else l.push(...suite(s === 17 ? 3 + bits(3) : 11 + bits(7), 0));
    }
    return [table(l.slice(0, nl)), table(l.slice(nl))];
  };
  for (let dernier = 0; !dernier;) {
    dernier = bits(1);
    const type = bits(2);
    if (type === 3) throw new Error('Fichier abîmé');
    if (type === 0) {
      // Un bloc non compressé commence sur un octet entier : sa longueur, la même inversée, puis les octets
      if (bit) { bit = 0; pos++; }
      const combien = o[pos] | (o[pos + 1] << 8);
      place(combien);
      r.set(o.subarray(pos + 4, pos + 4 + combien), n);
      n += combien;
      pos += 4 + combien;
      continue;
    }
    const [lettres, distances] = type === 1 ? FIXE : tables();
    for (let s = symbole(lettres); s !== 256; s = symbole(lettres)) {
      if (s < 256) { place(1); r[n++] = s; continue; }
      const longueur = LONGUEURS[s - 257] + bits(PLUS_L[s - 257]), d = symbole(distances), recul = DISTANCES[d] + bits(PLUS_D[d]);
      if (recul > n) throw new Error('Fichier abîmé');
      place(longueur);
      for (let i = 0; i < longueur; i++, n++) r[n] = r[n - recul];
    }
  }
  return r.slice(0, n);
}

/* Écrire sans compresser : des blocs bruts de 65 535 octets au plus, que tous les appareils savent relire */
export function emballer(o) {
  const MAX = 65535, blocs = Math.max(1, Math.ceil(o.length / MAX)), r = new Uint8Array(o.length + blocs * 5);
  for (let i = 0; i < blocs; i++) {
    const d = i * MAX, n = Math.min(MAX, o.length - d), p = i * (MAX + 5);
    r.set([i === blocs - 1 ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255], p);
    r.set(o.subarray(d, d + n), p + 5);
  }
  return r;
}
