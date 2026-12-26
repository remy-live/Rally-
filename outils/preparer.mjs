/* À lancer avant chaque mise en ligne : npm run preparer
   Écrit sw.js (la liste des fichiers gardés hors ligne et le numéro de version) et les préchargements des pages. */
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFile(path.join(RACINE, f), 'utf8');

/* Les modules qu'une page charge d'office, en suivant les import … from '…' */
async function graphe(entree) {
  const vus = new Set(), file = [entree];
  while (file.length) {
    const f = file.pop();
    if (vus.has(f)) continue;
    vus.add(f);
    for (const m of (await lire(f)).matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*'(\.[^']+)'|^\s*import\s*'(\.[^']+)'/gm)) file.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1] || m[2])));
  }
  return [...vus];
}
async function tous(dossier) {
  const r = [];
  for (const n of await readdir(path.join(RACINE, dossier))) { const f = path.posix.join(dossier, n); if ((await stat(path.join(RACINE, f))).isDirectory()) r.push(...(await tous(f))); else r.push(f); }
  return r;
}

const joueur = await graphe('src/jeu/app.js'), atelier = await graphe('src/atelier/atelier.js'), direct = await graphe('src/direct/direct.js');
const src = await tous('src'), titres = (await tous('polices')).filter((f) => /titre-.*woff2$/.test(f)), polices = (await tous('polices')).filter((f) => f.endsWith('.woff2') && !titres.includes(f)), icones = (await tous('icones')).filter((f) => !/partage|\.txt$/.test(f));
/* Le jeu : tout ce qu'une équipe peut rencontrer dehors, sans réseau, y compris ce qui ne se charge qu'à la demande (album, épreuves…) */
const demande = (await Promise.all(src.filter((f) => /^src\/(jeu|epreuves|quetes)\//.test(f)).map(graphe))).flat();
const jeu = [...new Set(['index.html', 'css/commun.css', 'css/carte-jeu.css', 'css/jeu.css', 'config.js', 'manifeste.webmanifest', 'icones/courbes.svg', 'icones/rallye.svg', ...joueur, ...demande, 'src/noyau/langue-en.js', 'src/services/direct.js', 'lib/jsqr.js', 'lib/qrcode.js', 'demo/demo.js', 'demo/dessins.js', 'demo/demo-en.js', ...polices])];
const reste = [...new Set(['atelier.html', 'direct.html', 'catalogue.html', 'imprimer.html', 'atelier.webmanifest', ...(await tous('css')), ...src, ...icones, ...(await tous('donnees')), 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'demo/jardin.jpg', ...titres])].filter((f) => !jeu.includes(f));

const h = createHash('sha256');
for (const f of [...jeu, ...reste].sort()) if (!f.endsWith('.html')) h.update(f).update(await readFile(path.join(RACINE, f)));
for (const f of ['index.html', 'atelier.html', 'direct.html', 'catalogue.html', 'imprimer.html']) h.update((await lire(f)).replace(/<!-- modules -->[\s\S]*?<!-- \/modules -->/, ''));
const version = h.digest('hex').slice(0, 10);

/* Préchargements : la page demande tous ses modules d'un coup au lieu de les découvrir un par un */
for (const [page, l] of [['index.html', joueur], ['atelier.html', atelier], ['direct.html', direct]]) {
  const t = await lire(page), bloc = `<!-- modules -->\n${l.map((f) => `<link rel="modulepreload" href="${f}">`).join('\n')}\n<!-- /modules -->`;
  const n = /<!-- modules -->[\s\S]*?<!-- \/modules -->/.test(t) ? t.replace(/<!-- modules -->[\s\S]*?<!-- \/modules -->/, bloc) : t.replace('</head>', `${bloc}\n</head>`);
  if (n !== t) await writeFile(path.join(RACINE, page), n);
}

await writeFile(path.join(RACINE, 'sw.js'), `/* Fichier fabriqué par « npm run preparer » : ne pas modifier à la main. */
const VERSION = '${version}', CACHE = 'rallye-' + VERSION;
/* Le jeu entier, gardé dès la première visite */
const JEU = ${JSON.stringify(jeu, null, 0).replace(/","/g, '",\n  "').replace('["', '[\n  "').replace('"]', '",\n]')};
/* L'Atelier et le reste, gardés quand on ouvre l'Atelier */
const RESTE = ${JSON.stringify(reste, null, 0).replace(/","/g, '",\n  "').replace('["', '[\n  "').replace('"]', '",\n]')};

const ranger = async (liste) => { const c = await caches.open(CACHE); await Promise.all(liste.map(async (f) => { if (await c.match(f)) return; const r = await fetch(new Request(f, { cache: 'reload' })); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); })); };
self.addEventListener('install', (e) => e.waitUntil(ranger(JEU)));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('rallye-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', (e) => { if (e.data === 'activer') self.skipWaiting(); if (e.data === 'atelier') e.waitUntil(ranger(RESTE).catch(() => {})); });
/* Les fichiers de l'appli viennent de la mémoire ; le reste (parcours, relais, carte) ne passe pas par ici */
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), base = new URL('./', self.location);
  if (e.request.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const f = u.pathname.slice(base.pathname.length) || 'index.html';
  if (!JEU.includes(f) && !RESTE.includes(f)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), ici = await c.match(f);
    // Les réglages se modifient à la main, directement sur GitHub : on sert ceux qu'on a, et on rafraîchit pour la prochaine fois
    if (ici && f === 'config.js') e.waitUntil(fetch(new Request(f, { cache: 'no-cache' })).then((r) => r.ok && c.put(f, r)).catch(() => {}));
    if (ici) return ici;
    const r = await fetch(e.request);
    if (r.ok) c.put(f, r.clone());
    return r;
  })());
});
`);
const poids = async (l) => (await Promise.all(l.map((f) => stat(path.join(RACINE, f))))).reduce((s, x) => s + x.size, 0);
console.log(`Version ${version} · jeu : ${jeu.length} fichiers, ${Math.round((await poids(jeu)) / 1024)} Ko · Atelier et reste : ${reste.length} fichiers, ${Math.round((await poids(reste)) / 1024)} Ko`);
