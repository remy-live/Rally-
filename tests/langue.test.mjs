/* Aucun texte de la page des joueurs ne doit rester sans version anglaise. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EN from '../src/noyau/langue-en.js';
import { COULEURS_EQUIPE, ROLES, titreObtenu } from '../src/jeu/partie.js';
import { EPREUVES } from '../src/epreuves/catalogue.js';
import { QUETES } from '../src/quetes/catalogue.js';
import { PISTES } from '../src/epreuves/alphabet.js';
import { LOOKS } from '../src/noyau/affiche.js';
import { REGLAGES, nouveauParcours, nouvelleEtape } from '../src/noyau/format.js';
import { textes, traduire } from '../src/noyau/langue.js';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tous = (d) => readdirSync(path.join(RACINE, d)).flatMap((n) => { const f = path.join(d, n); return statSync(path.join(RACINE, f)).isDirectory() ? tous(f) : [f]; });
export function clesDuCode() {
  const cles = new Set(), S = "'((?:[^'\\\\]|\\\\.)*)'", nue = (x) => x.replace(/\\'/g, "'").replace(/\\n/g, '\n');
  // L'Atelier et le tableau de bord restent en français : seule la page des joueurs est traduite
  for (const f of tous('src').filter((x) => x.endsWith('.js') && !/langue|^src.(atelier|direct)/.test(x))) {
    const s = readFileSync(path.join(RACINE, f), 'utf8');
    for (const m of s.matchAll(new RegExp(`\\bt\\(\\s*${S}`, 'g'))) cles.add(nue(m[1]));
    for (const m of s.matchAll(new RegExp(`\\bt\\([^()']*(?:\\([^()]*\\))?[^()']*\\? ${S} : ${S}`, 'g'))) { cles.add(nue(m[1])); cles.add(nue(m[2])); }
    for (const m of s.matchAll(new RegExp(`\\btn\\([^']*?,\\s*${S},\\s*${S}`, 'g'))) { cles.add(nue(m[1])); cles.add(nue(m[2])); }
  }
  // Ceux qui viennent d'une liste
  for (const x of [...COULEURS_EQUIPE.map((c) => c[1]), ...ROLES.flat(), ...Object.values(EPREUVES).map((e) => e.nom), ...Object.values(QUETES).map((q) => q.nom), ...Object.values(PISTES), ...Object.values(LOOKS), 'Facile', 'Moyen', 'Difficile', 'Étape', 'Plan', 'Quêtes', 'Sac', 'Aide', 'Bilan', 'Quête', 'Touchez', 'Entourez', 'Barrez', 'Entourez avec le doigt.', 'Barrez d’un trait.', 'Touchez l’endroit.', 'ROUGE', 'BLEU', 'JAUNE', 'VERT']) cles.add(x);
  for (const k of [1, 0.9, 0.75, 0.6, 0.4, 0]) cles.add(titreObtenu({ max: 100, total: k * 100, quetes: 0 }));
  for (const m of readFileSync(path.join(RACINE, 'src/epreuves/minijeu.js'), 'utf8').matchAll(/nom: '([^']+)'/g)) cles.add(m[1]);
  // « RIFF » et compagnie : des en-têtes de fichiers son, pas des textes
  return [...cles].filter((k) => !/^(RIFF|WAVEfmt |data)$/.test(k));
}

test('chaque texte de l’interface a sa version anglaise', () => {
  assert.deepEqual(clesDuCode().filter((k) => !EN[k]), []);
});
test('aucune traduction orpheline, aucune valeur oubliée', () => {
  const cles = new Set(clesDuCode());
  assert.deepEqual(Object.keys(EN).filter((k) => !cles.has(k)), []);
  const v = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  assert.deepEqual(Object.entries(EN).filter(([k, x]) => v(k) !== v(x)).map(([k]) => k), []);
});
test('traduire un parcours : objets, réponses et mots', () => {
  const P = nouveauParcours('fete');
  P.titre = 'Le parc';
  const a = nouvelleEtape(P, { nom: 'La grille' }), b = nouvelleEtape(P, { nom: 'La serre' });
  a.repondre = [{ id: 'r', type: 'libre', bonnes: ['mairie'], points: 10 }]; a.recompense = { indice: '', objet: { emoji: '🗝️', nom: 'Clé rouillée' }, morceau: '', lettre: 'S' };
  b.scenario = { personnage: '', replique: '', objetRequis: 'clé rouillée', suiteReussie: '', suiteRatee: '', parChoix: {} };
  P.etapes = [a, b];
  P.quetes = [{ id: 'q', type: 'lettres', nom: 'Le mot', consigne: '', mot: 'TISON', bonus: 5 }];
  const l = textes(P), cle = (n) => l.find((x) => x.nom.includes(n)).cle;
  P.traductions = { en: { titre: 'The park', [cle('objet gagné')]: 'Rusty key', [cle('réponses acceptées')]: 'town hall | city hall', [cle('mot à trouver')]: 'STONE' } };
  const V = traduire(P, 'en');
  assert.equal(V.titre, 'The park');
  assert.equal(V.etapes[0].recompense.objet.nom, 'Rusty key');
  assert.equal(V.etapes[1].scenario.objetRequis, 'Rusty key');
  assert.deepEqual(V.etapes[0].repondre[0].bonnes, ['town hall', 'city hall', 'mairie']);
  assert.equal(V.quetes[0].mot, 'STONE');
  assert.equal(P.etapes[0].recompense.objet.nom, 'Clé rouillée');
  assert.equal(l.find((x) => x.nom.includes('mot à trouver')).manuel, true);
});
