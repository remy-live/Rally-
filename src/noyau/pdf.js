/* Un PDF A4 fait d'images JPEG, une par page. Aucune bibliothèque : le format le permet en quelques lignes. */
const L = 595.28, H = 841.89, enc = new TextEncoder();
/* Le titre s'écrit en UTF-16, le seul moyen sûr pour les accents */
const hexa = (s) => `<FEFF${[...String(s)].flatMap((c) => { const p = c.codePointAt(0); return p > 0xffff ? [0xd800 + ((p - 0x10000) >> 10), 0xdc00 + ((p - 0x10000) & 0x3ff)] : [p]; }).map((x) => x.toString(16).padStart(4, '0')).join('').toUpperCase()}>`;
/* pages : [{ octets: Uint8Array (JPEG), l, h }] */
export function pdfImages(pages, { titre = '', auteur = '' } = {}) {
  const morceaux = [], debut = [];
  let n = 0;
  const poser = (x) => { const o = typeof x === 'string' ? enc.encode(x) : x; morceaux.push(o); n += o.length; }, objet = (k, corps, flux) => { debut[k] = n; poser(`${k} 0 obj\n${corps}\n`); if (flux) { poser('stream\n'); poser(flux); poser('\nendstream\n'); } poser('endobj\n'); };
  poser('%PDF-1.4\n');
  poser(new Uint8Array([37, 226, 227, 207, 211, 10])); // annonce un fichier binaire
  objet(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objet(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  objet(3, `<< /Title ${hexa(titre)} /Author ${hexa(auteur)} /Creator ${hexa('Rallye')} >>`);
  pages.forEach((p, i) => {
    const k = 4 + i * 3, dessin = enc.encode(`q ${L} 0 0 ${H} 0 0 cm /I Do Q`);
    objet(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /XObject << /I ${k + 2} 0 R >> >> /Contents ${k + 1} 0 R >>`);
    objet(k + 1, `<< /Length ${dessin.length} >>`, dessin);
    objet(k + 2, `<< /Type /XObject /Subtype /Image /Width ${p.l} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.octets.length} >>`, p.octets);
  });
  const table = n, total = debut.length;
  poser(`xref\n0 ${total}\n0000000000 65535 f \n${debut.slice(1).map((d) => `${String(d).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const r = new Uint8Array(n);
  let k = 0;
  for (const m of morceaux) { r.set(m, k); k += m.length; }
  return r;
}
