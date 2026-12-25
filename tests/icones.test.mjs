/* Chaque icône demandée existe, et aucune ne traîne pour rien */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ICONES from '../src/noyau/icones.js';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tous = (d) => readdirSync(path.join(RACINE, d)).flatMap((n) => { const f = path.join(d, n); return statSync(path.join(RACINE, f)).isDirectory() ? tous(f) : [f]; });
const code = tous('src').filter((f) => f.endsWith('.js') && !f.endsWith('icones.js')).map((f) => readFileSync(path.join(RACINE, f), 'utf8')).join('\n');

test('les icônes demandées existent', () => {
  const noms = new Set([...code.matchAll(/\bicone\(\s*'([\w-]+)'/g), ...code.matchAll(/\bicone:\s*'([\w-]+)'/g)].map((m) => m[1]));
  assert.ok(noms.size > 60);
  assert.deepEqual([...noms].filter((n) => !ICONES[n]), []);
});
test('aucune icône inutile', () => {
  assert.deepEqual(Object.keys(ICONES).filter((n) => !new RegExp(`['\`]${n}['\`]`).test(code)), []);
});
