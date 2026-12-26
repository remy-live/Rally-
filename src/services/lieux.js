/* Trouver un lieu : recherche d'adresse (Photon, et le service de l'IGN en secours) et lieux connus autour d'un point (Wikipédia). Repris d'À bicyclette. */
const attendre = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const json = (u, ms = 9000) => fetch(u, { signal: attendre(ms), referrerPolicy: 'strict-origin-when-cross-origin' }).then((r) => { if (!r.ok) throw new Error(`lieux ${r.status}`); return r.json(); });

const GEOPF = 'https://data.geopf.fr/geocodage', un = (x) => (Array.isArray(x) ? x[0] : x) || '';
export const chercher = (texte, pres) => parPhoton(texte, pres).catch((e) => { console.warn('Photon', e); return parIgn(texte, pres); });
/* France seulement, mais solide : adresses, communes et lieux connus */
async function parIgn(texte, pres) {
  const d = await json(`${GEOPF}/search?q=${encodeURIComponent(texte)}&index=address,poi&limit=8${pres ? `&lat=${pres.lat.toFixed(4)}&lon=${pres.lon.toFixed(4)}` : ''}`);
  return (d.features || []).map(({ properties: p, geometry: g }) => ({ nom: un(p.name) || un(p.toponym) || p.label || '', detail: p.type === 'municipality' ? [un(p.postcode), (p.context || '').split(', ')[1]].filter(Boolean).join(', ') : [un(p.postcode), un(p.city)].filter(Boolean).join(' '), lat: g.coordinates[1], lon: g.coordinates[0], score: p.score || 0, commune: p.type === 'municipality' })).filter((x) => x.nom).sort((a, b) => b.commune - a.commune || b.score - a.score).slice(0, 6);
}
async function parPhoton(texte, pres) {
  const d = await json(`https://photon.komoot.io/api/?q=${encodeURIComponent(texte)}&limit=6&lang=fr${pres ? `&lat=${pres.lat}&lon=${pres.lon}` : ''}`, 6000);
  return (d.features || []).map(({ properties: p, geometry: g }) => ({ nom: p.name || [p.housenumber, p.street].filter(Boolean).join(' '), detail: [p.name && [p.housenumber, p.street].filter(Boolean).join(' '), [p.postcode, p.city || p.town || p.village].filter(Boolean).join(' '), p.country !== 'France' && p.country].filter(Boolean).join(', '), lat: g.coordinates[1], lon: g.coordinates[0], etendue: p.extent })).filter((x) => x.nom);
}
/* Le nom de la commune et de la rue d'un point */
export async function situer({ lat, lon }) {
  const p = await json(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&lang=fr`, 6000).then((r) => r.features?.[0]?.properties).catch(async () => {
    const x = (await json(`${GEOPF}/reverse?lat=${lat}&lon=${lon}&index=address&limit=1`)).features?.[0]?.properties;
    return x && { street: x.street || x.name, housenumber: x.housenumber, city: x.city };
  });
  return p ? { nom: p.name || '', rue: [p.housenumber, p.street].filter(Boolean).join(' '), ville: p.city || p.town || p.village || p.locality || '' } : null;
}
/* Monuments et lieux connus autour d'un point, avec leur page */
export async function connus({ lat, lon }, rayon = 6000) {
  const u = `https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${lat}|${lon}&ggsradius=${Math.min(10000, Math.round(rayon))}&ggslimit=40&prop=coordinates|pageimages|description&colimit=40&pithumbsize=160&pilimit=40`;
  const l = Object.values((await json(u)).query?.pages || {}).filter((p) => p.coordinates?.[0]).map((p) => ({ nom: p.title, detail: p.description || '', lat: p.coordinates[0].lat, lon: p.coordinates[0].lon, image: p.thumbnail?.source || null }));
  return l.filter((x) => !/^(Canton|Arrondissement|Communauté|Gare de|Ligne |Liste )/i.test(x.nom));
}
/* Le début de l'article, pour écrire l'explication d'une étape */
export async function resume(titre) {
  const p = Object.values((await json(`https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=5&redirects=1&titles=${encodeURIComponent(titre)}`)).query?.pages || {})[0];
  return p?.extract ? { texte: p.extract.trim(), url: p.fullurl } : null;
}
/* Traduction automatique, par morceaux de moins de 480 caractères */
export async function traduireTexte(texte, de = 'fr', vers = 'en') {
  const bouts = String(texte).match(/[\s\S]{1,460}(?:[.!?…]\s|\n|$)|[\s\S]{1,460}/g) || [], r = [];
  for (const b of bouts) {
    if (!b.trim()) { r.push(b); continue; }
    const j = await json(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(b.trim())}&langpair=${de}|${vers}`), x = j.responseData?.translatedText;
    if (j.responseStatus && +j.responseStatus !== 200 || !x) throw new Error(j.responseDetails || 'traduction');
    r.push(x + (/\s$/.test(b) ? b.match(/\s+$/)[0] : ''));
  }
  return r.join('');
}
