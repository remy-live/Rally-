import test from 'node:test';
import assert from 'node:assert/strict';
import { nouveauParcours, nouvelleEtape, nettoyer } from '../src/noyau/format.js';
import * as J from '../src/jeu/partie.js';

function parcours(n = 4, champs = {}) {
  const P = nouveauParcours('fete');
  Object.assign(P.options, champs);
  P.etapes = Array.from({ length: n }, (_, i) => nouvelleEtape(P, { id: `e${i + 1}`, nom: `Étape ${i + 1}`, position: { lat: 49, lon: 2, rayon: 25 }, repondre: [{ id: `r${i + 1}`, type: 'libre', points: 10, bonnes: ['oui'] }], indices: [{ texte: 'a', cout: 2 }, { texte: 'b', cout: 3 }] }));
  return P;
}
const jouer = (P, p, id, erreurs = 0, indices = 0) => {
  J.ouvrir(P, p, id);
  J.arriver(p, id, 'position');
  for (let i = 0; i < erreurs; i++) J.repondreFaux(p, id);
  for (let i = 0; i < indices; i++) J.prendreIndice(P, p, id);
  return J.repondreJuste(P, p, id, etape(P, id).repondre[0].id);
};
const etape = (P, id) => J.etapeDe(P, id);

test('ordre imposé : du début à la fin', () => {
  const P = parcours(), p = J.nouvellePartie(P, {});
  assert.equal(J.commencer(P, p), 'e1');
  assert.equal(p.etapes.e1.etat, 'aller');
  for (const [i, id] of ['e1', 'e2', 'e3', 'e4'].entries()) {
    assert.ok(jouer(P, p, id));
    assert.equal(J.apres(P, p, id), i < 3 ? `e${i + 2}` : 'fin');
  }
  assert.equal(J.bilan(P, p).total, 40);
});
test('départs décalés : chacun fait tout, en partant ailleurs', () => {
  const P = parcours(8, { ordre: 'rotation', nbEquipes: 4 });
  const departs = [1, 2, 3, 4].map((n) => J.ordreDe(P, n, 4));
  assert.deepEqual(departs.map((o) => o[0]), ['e1', 'e3', 'e5', 'e7']);
  departs.forEach((o) => assert.equal(new Set(o).size, 8));
  const p = J.nouvellePartie(P, { numero: 3 });
  J.commencer(P, p);
  let id = p.courante;
  const vus = [];
  while (id !== 'fin') { vus.push(id); jouer(P, p, id); id = J.apres(P, p, id); }
  assert.deepEqual(vus, ['e5', 'e6', 'e7', 'e8', 'e1', 'e2', 'e3', 'e4']);
  // Plus d'équipes que d'étapes : personne n'est oublié
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => J.ordreDe(P, i + 1, 12)[0])).size, 8);
});
test('points : erreurs, indices, minimum de 1', () => {
  const P = parcours(), p = J.nouvellePartie(P, {});
  jouer(P, p, 'e1', 1, 1);
  assert.equal(p.etapes.e1.points, 10 - 2 - 2);
  jouer(P, p, 'e2', 9, 2);
  assert.equal(p.etapes.e2.points, 1);
  J.ouvrir(P, p, 'e3');
  J.terminer(P, p, 'e3', 'passee');
  assert.equal(p.etapes.e3.points, 0);
  J.terminer(P, p, 'e4', 'impossible');
  assert.equal(p.etapes.e4.points, 0, 'en équipes, déclarer une étape impossible ne rapporte rien');
  assert.equal(J.bilan(P, p).total, 6 + 1);
  P.options.equipes = 'aucune';
  J.terminer(P, p, 'e4', 'impossible');
  assert.equal(p.etapes.e4.points, 5, 'seul en promenade, la moitié');
});
test('plusieurs façons de répondre, au choix ou à la suite', () => {
  const P = parcours(1);
  P.etapes[0].repondre = [{ id: 'a', type: 'libre', points: 10 }, { id: 'b', type: 'choix', points: 5 }];
  let p = J.nouvellePartie(P, {});
  assert.equal(J.maxEtape(P.etapes[0]), 10);
  assert.ok(J.repondreJuste(P, p, 'e1', 'b'));
  assert.equal(p.etapes.e1.points, 5);
  P.etapes[0].enchainer = true;
  p = J.nouvellePartie(P, {});
  assert.equal(J.repondreJuste(P, p, 'e1', 'a'), false);
  assert.equal(J.estFinie(p, 'e1'), false);
  assert.ok(J.repondreJuste(P, p, 'e1', 'b', { part: 0.5, sansPenalite: true }));
  assert.equal(p.etapes.e1.points, 13);
});
test('scénario : une réponse mène ailleurs, étape secrète, fin directe', () => {
  const P = parcours(4);
  P.etapes[3].secrete = true;
  P.etapes[0].repondre = [{ id: 'c', type: 'choix', points: 10, propositions: ['gauche', 'droite'], tousBons: true, bonnes: [] }];
  P.etapes[0].scenario = { parChoix: { 0: 'e4', 1: 'e3' }, suiteReussie: '', suiteRatee: 'fin' };
  let p = J.nouvellePartie(P, {});
  assert.deepEqual(p.ordre, ['e1', 'e2', 'e3']);
  J.repondreJuste(P, p, 'e1', 'c', { choix: 0 });
  assert.equal(J.apres(P, p, 'e1'), 'e4');
  jouer(P, p, 'e4');
  assert.equal(J.apres(P, p, 'e4'), 'e2');
  p = J.nouvellePartie(P, {});
  J.repondreJuste(P, p, 'e1', 'c', { choix: 1 });
  assert.equal(J.apres(P, p, 'e1'), 'e3');
  jouer(P, p, 'e3');
  assert.equal(J.apres(P, p, 'e3'), 'fin', 'l’étape sautée par le scénario ne revient pas');
  p = J.nouvellePartie(P, {});
  J.terminer(P, p, 'e1', 'passee');
  assert.equal(J.apres(P, p, 'e1'), 'fin');
});
test('ordre libre', () => {
  const P = parcours(3, { ordre: 'libre' }), p = J.nouvellePartie(P, {});
  assert.equal(J.commencer(P, p), null);
  jouer(P, p, 'e2');
  assert.equal(J.apres(P, p, 'e2'), null);
  jouer(P, p, 'e1');
  jouer(P, p, 'e3');
  assert.equal(J.apres(P, p, 'e3'), 'fin');
});
test('objet demandé, sac et lettres', () => {
  const P = parcours(3);
  P.etapes[0].recompense = { objet: { emoji: '🗝️', nom: 'Clé' }, lettre: 'r', morceau: '7', indice: 'Sous le pont' };
  P.etapes[1].scenario = { objetRequis: 'clé' };
  const p = J.nouvellePartie(P, {});
  assert.equal(J.objetManquant(P, p, P.etapes[1]), 'clé');
  jouer(P, p, 'e1');
  assert.equal(J.objetManquant(P, p, P.etapes[1]), null);
  const s = J.sac(P, p);
  assert.deepEqual([s.lettres, s.morceaux[0].texte, s.indices.length], [['R'], '7', 1]);
});
test('une étape passée donne sa récompense, sauf si le scénario prévoit un rattrapage', () => {
  const P = parcours(3), don = { objet: { emoji: '🗝️', nom: 'Clé' }, lettre: 'r', morceau: '7', indice: '' };
  P.etapes[0].recompense = don;
  P.etapes[1].recompense = don;
  P.etapes[1].scenario = { suiteRatee: 'e3' };
  const p = J.nouvellePartie(P, {});
  J.ouvrir(P, p, 'e1');
  J.terminer(P, p, 'e1', 'passee');
  assert.deepEqual([J.sac(P, p).objets.length, p.etapes.e1.points], [1, 0]);
  J.ouvrir(P, p, 'e2');
  J.terminer(P, p, 'e2', 'passee');
  assert.equal(J.sac(P, p).objets.length, 1);
});
test('quêtes : bonus plafonné, progression partielle, surprise', () => {
  const P = parcours(2, { plafondQuetes: 12 });
  P.quetes = [{ id: 'q1', type: 'bingo', bonus: 9, cases: [] }, { id: 'q2', type: 'calembour', bonus: 10, apres: 'e1' }];
  const p = J.nouvellePartie(P, {});
  assert.deepEqual(J.quetesVisibles(P, p).map((q) => q.id), ['q1']);
  J.avancerQuete(P, p, 'q1', 1 / 3);
  assert.equal(J.pointsQuetes(P, p).points, 3);
  assert.equal(p.quetes.q1.etat, 'commencee');
  jouer(P, p, 'e1');
  assert.equal(J.quetesVisibles(P, p).length, 2);
  J.avancerQuete(P, p, 'q1', 1);
  J.avancerQuete(P, p, 'q2', 1, { fini: true });
  assert.deepEqual(J.pointsQuetes(P, p), { brut: 19, points: 12 });
});
test('corriger le parcours en pleine partie ne perd rien', () => {
  const P = parcours(4), p = J.nouvellePartie(P, {});
  J.commencer(P, p);
  jouer(P, p, 'e1');
  J.ouvrir(P, p, 'e2');
  const N = structuredClone(P);
  N.etapes = [N.etapes[0], { ...nouvelleEtape(N), id: 'neuve' }, N.etapes[1], N.etapes[3]];
  N.etapes[2].nom = 'Corrigée';
  J.mettreAJour(N, p);
  assert.equal(p.etapes.e1.points, 10);
  assert.equal(p.courante, 'e2');
  assert.deepEqual(p.ordre, ['e1', 'neuve', 'e2', 'e4']);
  assert.ok(!p.ordre.includes('e3'));
});
test('reprendre sur un autre téléphone', () => {
  const P = parcours(5, { ordre: 'rotation', nbEquipes: 3 }), p = J.nouvellePartie(P, { nom: 'Les Hiboux', couleur: 3, numero: 2 });
  P.quetes = [{ id: 'q1', type: 'bingo', bonus: 9, cases: [] }];
  J.commencer(P, p);
  const un = p.courante;
  jouer(P, p, un, 1);
  J.ouvrir(P, p, J.apres(P, p, un));
  J.avancerQuete(P, p, 'q1', 0.5);
  p.ajustements.push({ points: 3 });
  const r = JSON.parse(JSON.stringify(J.resumer(P, p))), n = J.restaurer(P, r);
  assert.deepEqual([n.id, n.equipe, n.ordre, n.courante], [p.id, p.equipe, p.ordre, p.courante]);
  assert.equal(J.bilan(P, n).total, J.bilan(P, p).total);
  assert.equal(J.resultat(P, n).p, J.resultat(P, p).p);
  assert.ok(JSON.stringify(r).length < 420);
});
test('heure limite', () => {
  const P = parcours(1, { heureLimite: '16:30' });
  const d = new Date(2026, 5, 6, 16, 10);
  assert.equal(J.minutesRestantes(P, { debut: +new Date(2026, 5, 6, 15, 0) }, d), 20);
  assert.equal(J.minutesRestantes(P, { debut: +new Date(2026, 5, 6, 15, 0) }, new Date(2026, 5, 6, 16, 45)), -15);
  // Partis après l'heure ; puis une fête du soir qui finit après minuit
  assert.equal(J.minutesRestantes(P, { debut: +new Date(2026, 5, 6, 16, 40) }, new Date(2026, 5, 6, 16, 45)), -15);
  P.options.heureLimite = '00:30';
  assert.equal(J.minutesRestantes(P, { debut: +new Date(2026, 5, 6, 21, 0) }, new Date(2026, 5, 7, 0, 20)), 10);
  P.options.heureLimite = '';
  assert.equal(J.minutesRestantes(P, {}, d), null);
});
test('un fichier abîmé est nettoyé, jamais refusé', () => {
  const P = nettoyer({ titre: 42, etapes: [{ id: 'a b', nom: null, repondre: [{ type: 'libre' }, 'x'], position: { lat: 'x' } }, null, { id: 'z' }, { id: 'z' }], options: { nbEquipes: 900 }, quetes: 'non', fin: { blocs: [{}] } });
  assert.equal(P.titre, '42');
  assert.equal(P.etapes.length, 3);
  assert.equal(new Set(P.etapes.map((e) => e.id)).size, 3);
  assert.equal(P.etapes[0].position, null);
  assert.equal(P.options.nbEquipes, 30);
  assert.deepEqual(P.quetes, []);
});
