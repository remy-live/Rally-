/* Relier des points par les rues et les sentiers, à pied. Le service d'OpenStreetMap d'abord, BRouter (celui d'À bicyclette) en secours. */
import { decoder, simplifier } from '../noyau/trace.js';
import { distance } from '../noyau/position.js';

const attendre = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const json = (u, ms = 12000) => fetch(u, { signal: attendre(ms), referrerPolicy: 'strict-origin-when-cross-origin' }).then((r) => { if (!r.ok) throw new Error(`chemins ${r.status}`); return r.json(); });
const ll = (p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`;
/* Le chemin s'arrête sur la rue ; si le point est plus loin que « tolerance », on finit en ligne droite */
const ajuster = (l, a, b, tolerance) => [...(distance(l[0], a) > tolerance ? [a] : []), ...l, ...(distance(l[l.length - 1], b) > tolerance ? [b] : [])];

async function parOsrm(points) {
  const r = await json(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${points.map(ll).join(';')}?overview=false&steps=true&geometries=polyline`);
  if (r.code !== 'Ok') throw new Error('chemins');
  return r.routes[0].legs.map((x) => x.steps.flatMap((s, i) => { const l = decoder(s.geometry); return i ? l.slice(1) : l; }));
}
async function parBrouter(points) {
  const r = [];
  for (let i = 1; i < points.length; i++) {
    const f = (await json(`https://brouter.de/brouter?lonlats=${ll(points[i - 1])}|${ll(points[i])}&profile=hiking-mountain&alternativeidx=0&format=geojson`)).features[0];
    r.push(f.geometry.coordinates.map(([lon, lat]) => ({ lat, lon })));
  }
  return r;
}
/* Rend un tronçon par intervalle entre deux points */
export async function cheminsEntre(points, { tolerance = 25 } = {}) {
  let l = null;
  try { l = await parOsrm(points); } catch (e) { console.warn('Itinéraire', e); l = await parBrouter(points); }
  return l.map((x, i) => (x.length > 1 ? simplifier(ajuster(x, points[i], points[i + 1], tolerance), 2) : [points[i], points[i + 1]]));
}
