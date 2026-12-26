import test from 'node:test';
import assert from 'node:assert/strict';
import { analyser, mediane } from '../src/direct/bilan.js';
import { nouveauParcours, nouvelleEtape, nettoyer, versionJoueurs, nouvelleSurprise } from '../src/noyau/format.js';
import * as M from '../src/jeu/partie.js';

const etape = (P, nom, type = 'libre') => { const e = nouvelleEtape(P, { nom, position: { lat: 49, lon: 2, rayon: 25 }, question: '?', repondre: [{ id: 'x', type, points: 10, bonnes: ['1'] }] }); P.etapes.push(e); return e; };
test('médiane : sans les zéros', () => { assert.equal(mediane([0, 3, 1, 2]), 2); assert.equal(mediane([4, 2]), 3); assert.equal(mediane([]), 0); });
test('les temps partent avec le résultat', () => {
  const P = nouveauParcours('fete'), e = etape(P, 'A'), f = etape(P, 'B'), t0 = 1e12, partie = M.nouvellePartie(P, { nom: 'X', maintenant: t0 });
  M.commencer(P, partie, t0);
  M.arriver(partie, e.id, 'position', t0 + 120000);
  M.repondreFaux(partie, e.id);
  M.repondreJuste(P, partie, e.id, 'x', {}, t0 + 180000);
  M.ouvrir(P, partie, f.id, t0 + 200000);
  const r = M.resultat(P, partie);
  assert.deepEqual(r.r[0], ['f', 8, 1, 0, 120, 60]);
  assert.deepEqual(r.r[1], ['a', 0, 0, 0, 0, 0]);
});
test('le bilan montre ce qui a bloqué', () => {
  const P = nouveauParcours('fete');
  for (const n of ['Facile', 'Dure', 'Introuvable', 'Fermée', 'Ratée', 'Longue', 'Bien']) etape(P, n);
  const l = Array.from({ length: 4 }, (_, i) => ({ z: 1, p: 40 + i, m: 70, d: 3600, r: [['f', 10, 0, 0, 100, 12], i < 2 ? ['p', 0, 1, 2, 90, 100] : ['f', 8, 1, 1, 95, 80], ['f', 10, 0, 0, 900, 60], i ? ['f', 10, 0, 0, 110, 60] : ['i', 5, 0, 0, 100, 0], ['f', 4, 3, 0, 90, 60], ['f', 10, 0, 1, 90, 700], ['f', 10, 1, 0, 80, 60]] }));
  const B = analyser(P, l), avis = B.etapes.map((x) => x.avis.map((a) => a.texte).join(' '));
  assert.match(avis[0], /trop facile/); assert.match(avis[1], /Trop dure : 2 équipes sur 4/); assert.match(avis[2], /Longue à trouver/); assert.match(avis[3], /impossible par 1 équipe sur 4/); assert.match(avis[4], /essais ratés : 3 par équipe/); assert.match(avis[5], /On y reste/); assert.match(avis[6], /Bien dosée/);
  assert.equal(B.aRevoir.length, 5);
  assert.equal(B.duree, 3600);
});
test('le bilan ne casse ni sans équipe, ni avec un ancien résultat', () => {
  const P = nouveauParcours('fete'); etape(P, 'A'); etape(P, 'B');
  assert.equal(analyser(P, []).equipes, 0);
  const B = analyser(P, [{ p: 10, m: 20, d: 100, r: [['f', 10, 0], 0] }]);
  assert.equal(B.etapes[0].faites, 1);
  assert.equal(B.etapes[1].avis[0].niveau, 'rien');
});
test('surprises : nettoyées, traduisibles, retrouvées sur un autre téléphone', async () => {
  const { textes } = await import('../src/noyau/langue.js');
  const P = nettoyer({ ...nouveauParcours('fete'), surprises: [nouvelleSurprise({ id: 'a', nom: 'Le chat', texte: 'Sous la gouttière', position: { lat: 49, lon: 2 } }), nouvelleSurprise({ id: 'b', nom: 'Vide', position: { lat: 49, lon: 2 } }), nouvelleSurprise({ id: 'c', texte: 'Nulle part' }), 'n’importe quoi'] });
  assert.equal(P.surprises.length, 3);
  assert.deepEqual(versionJoueurs(P).surprises.map((s) => s.id), ['a']);
  assert.ok(textes(P).some((x) => x.cle === 's.a.texte'));
  const partie = M.nouvellePartie(P, {}); partie.surprises = { a: 5 };
  assert.deepEqual(Object.keys(M.restaurer(P, M.resumer(P, partie)).surprises), ['a']);
});
test('jamais de suivi dans un rallye public', () => {
  const P = nouveauParcours('fete'); P.options.suivi = true;
  assert.equal(nettoyer(P).options.suivi, true);
  P.fiche.public = true;
  assert.equal(nettoyer(P).options.suivi, false);
  assert.equal(nouveauParcours('classe').options.suivi, false);
});
