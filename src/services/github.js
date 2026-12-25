/* GitHub : publier les parcours et garder les brouillons, dans un seul dépôt, avec un jeton limité à ce dépôt. */
import { versB64, depuisB64 } from '../noyau/paquet.js';

const API = 'https://api.github.com';
const PHRASES = {
  jeton: 'GitHub refuse le jeton : il est faux ou expiré. Créez-en un nouveau.',
  droits: 'Ce jeton n’a pas le droit d’écrire dans le dépôt. Il lui faut « Contents : Read and write ».',
  depot: 'Dépôt introuvable. Vérifiez son nom, et que le jeton y a bien accès.',
  reseau: 'GitHub ne répond pas. Vérifiez la connexion.',
  quota: 'GitHub demande d’attendre un peu avant de recommencer.',
  conflit: 'Le dépôt a changé pendant l’envoi. Recommencez.',
  lourd: 'Un fichier est trop lourd pour GitHub.',
};
export class ErreurService extends Error {
  constructor(code, detail) { super(PHRASES[code] || detail || 'GitHub ne répond pas comme prévu.'); this.code = code; this.detail = detail; }
}
/* Pages toutes prêtes pour créer le dépôt et le jeton */
export const pageNouveauDepot = (depot) => `https://github.com/new?name=${encodeURIComponent(depot.split('/')[1] || 'Rallye-parcours')}&visibility=public&description=${encodeURIComponent('Parcours chiffrés de l’appli Rallye')}`;
export const pageNouveauJeton = (depot) => `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Rallye')}&description=${encodeURIComponent('Publier les parcours de l’appli Rallye')}&target_name=${encodeURIComponent(depot.split('/')[0])}&expires_in=365&contents=write`;

export function github({ jeton, depot }) {
  async function appeler(chemin, { methode = 'GET', corps, brut = false, accepter404 = false } = {}) {
    let r;
    try {
      r = await fetch(`${API}/repos/${depot}${chemin}`, { method: methode, cache: 'no-store', headers: { Authorization: `Bearer ${jeton}`, Accept: brut ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(corps ? { 'Content-Type': 'application/json' } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
    } catch { throw new ErreurService('reseau'); }
    if (r.ok) return r.status === 204 ? null : brut ? new Uint8Array(await r.arrayBuffer()) : r.json();
    const j = await r.json().catch(() => ({})), m = j.message || '';
    if (accepter404 && (r.status === 404 || r.status === 409)) return null;
    if (r.status === 401) throw new ErreurService('jeton', m);
    if (r.status === 429 || (r.status === 403 && /rate limit/i.test(m))) throw new ErreurService('quota', m);
    if (r.status === 403) throw new ErreurService('droits', m);
    if (r.status === 404) throw new ErreurService(methode === 'GET' ? 'depot' : 'droits', m);
    if (r.status === 409) throw new ErreurService('conflit', m);
    if (r.status === 422 && /too large|exceed/i.test(m)) throw new ErreurService('lourd', m);
    throw new ErreurService('autre', `GitHub : ${m || r.status}`);
  }
  let principale = null;
  /* Le dépôt existe-t-il, et le jeton peut-il y écrire ? */
  async function verifier() {
    const d = await appeler('');
    principale = d.default_branch || 'main';
    if (d.permissions && d.permissions.push === false) throw new ErreurService('droits');
    return { branche: principale, prive: d.private, pages: d.has_pages };
  }
  const branchePrincipale = async () => principale || (await verifier()).branche;
  const tete = (branche) => appeler(`/git/ref/heads/${encodeURIComponent(branche)}`, { accepter404: true }).then((r) => r?.object?.sha || null);

  /* Un dépôt tout neuf n'a pas de branche : un premier fichier la crée */
  async function amorcer(branche) {
    const p = await branchePrincipale();
    let sha = await tete(p);
    if (!sha) {
      await appeler('/contents/.nojekyll', { methode: 'PUT', corps: { message: 'Premier dépôt', content: '' } });
      sha = await tete(p);
    }
    if (branche !== p && !(await tete(branche))) await appeler('/git/refs', { methode: 'POST', corps: { ref: `refs/heads/${branche}`, sha } });
  }

  /* fichiers : [{ chemin, octets }] ; octets null = supprimer. Tout part en un seul enregistrement.
     attendus (chemin → sha) : ce qu'on croit remplacer ; si un autre appareil a écrit entre-temps, rien ne part. */
  async function deposer(fichiers, { branche, message = 'Mise à jour', surProgres, attendus } = {}) {
    const b = branche || await branchePrincipale();
    if (!(await tete(b))) await amorcer(b);
    const arbre = [];
    for (const [i, f] of fichiers.entries()) {
      surProgres?.(i, fichiers.length);
      arbre.push({ path: f.chemin, mode: '100644', type: 'blob', sha: f.octets == null ? null : f.sha || (await appeler('/git/blobs', { methode: 'POST', corps: { content: versB64(f.octets), encoding: 'base64' } })).sha });
    }
    surProgres?.(fichiers.length, fichiers.length);
    for (let essai = 0; ; essai++) {
      const base = await tete(b), c = await appeler(`/git/commits/${base}`);
      if (attendus) {
        const la = new Map((await lister(c.tree.sha)).map((x) => [x.chemin, x.sha]));
        if (arbre.some((x) => (la.get(x.path) || null) !== (attendus.get(x.path) || null))) throw new ErreurService('conflit');
      }
      let t;
      try { t = await appeler('/git/trees', { methode: 'POST', corps: { base_tree: c.tree.sha, tree: arbre } }); } catch (e) {
        // Supprimer un fichier déjà absent est refusé en bloc : on retire ces lignes
        if (essai || !arbre.some((x) => x.sha === null)) throw e;
        const la = new Set((await lister(b)).map((x) => x.chemin));
        arbre.splice(0, arbre.length, ...arbre.filter((x) => x.sha || la.has(x.path)));
        if (!arbre.length) return {};
        continue;
      }
      const n = await appeler('/git/commits', { methode: 'POST', corps: { message, tree: t.sha, parents: [base] } });
      try {
        await appeler(`/git/refs/heads/${encodeURIComponent(b)}`, { methode: 'PATCH', corps: { sha: n.sha } });
        return Object.fromEntries(arbre.map((x) => [x.path, x.sha]));
      } catch (e) {
        // Quelqu'un d'autre vient d'écrire : on repart de sa version
        if (essai >= 3 || !['conflit', 'autre'].includes(e.code)) throw e;
        await new Promise((ok) => setTimeout(ok, 500 * (essai + 1)));
      }
    }
  }
  async function lister(branche) {
    const b = branche || await branchePrincipale(), t = await appeler(`/git/trees/${encodeURIComponent(b)}?recursive=1`, { accepter404: true });
    return (t?.tree || []).filter((x) => x.type === 'blob').map((x) => ({ chemin: x.path, sha: x.sha, taille: x.size }));
  }
  const lireSha = (sha) => appeler(`/git/blobs/${sha}`).then((b) => depuisB64(b.content));
  async function lireFichier(chemin, branche) {
    const f = (await lister(branche)).find((x) => x.chemin === chemin);
    return f ? lireSha(f.sha) : null;
  }
  return { depot, verifier, deposer, lister, lireSha, lireFichier };
}
