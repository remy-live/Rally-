/* Le début de l'article Wikipédia de quelques lieux, sans les redemander deux fois */
import { resume } from '../services/lieux.js';

const lus = new Map();
export const article = (titre) => { if (!lus.has(titre)) lus.set(titre, resume(titre).catch(() => { lus.delete(titre); return null; })); return lus.get(titre); };
/* Pose « texte » sur les lieux qui ont un article. Trop lent : tant pis, on fera sans. */
export async function lireArticles(lieux, patience = 3500) {
  const l = lieux.filter((x) => x.wiki && !x.texte);
  await Promise.race([Promise.all(l.map(async (x) => { x.texte = (await article(x.wiki))?.texte || ''; })), new Promise((ok) => { setTimeout(ok, patience); })]);
  return lieux;
}
/* Des phrases entières, sans dépasser */
export function court(t, max) { const p = t.replace(/\s*\([^()]*\)/g, (m) => (m.length > 40 ? '' : m)).match(/[^.!?]+(?:\.(?=\d)[^.!?]+)*[.!?]+(?:\s|$)|.+$/g) || [t]; let r = ''; for (const x of p) { if (r && (r + x).length > max) break; r += x; } return r.trim(); }
