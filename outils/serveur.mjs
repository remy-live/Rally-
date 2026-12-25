/* Petit serveur pour essayer l'appli sur son ordinateur : npm start, puis http://localhost:8080 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', ico: 'image/x-icon', woff2: 'font/woff2', rallye: 'application/octet-stream', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8' };

export function serveur(racine = RACINE) {
  return http.createServer(async (req, res) => {
    try {
      let chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (chemin.endsWith('/')) chemin += 'index.html';
      const f = path.normalize(path.join(racine, chemin));
      if (!f.startsWith(racine)) throw new Error('interdit');
      if ((await stat(f)).isDirectory()) { res.writeHead(302, { location: `${chemin}/` }); return res.end(); }
      const corps = await readFile(f);
      res.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(corps);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Introuvable');
    }
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = +process.env.PORT || +process.argv[2] || 8080;
  serveur().listen(port, () => console.log(`Rallye : http://localhost:${port}/`));
}
