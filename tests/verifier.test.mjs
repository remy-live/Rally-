import test from 'node:test';
import assert from 'node:assert/strict';
import { nouveauParcours, nouvelleEtape } from '../src/noyau/format.js';
import { verifierParcours, mesures, objetsTropTard } from '../src/atelier/verifier.js';

const avec = (P, champs) => { const e = nouvelleEtape(P, champs); P.etapes.push(e); return e; };
const textes = async (P, niveau) => (await verifierParcours(P)).filter((x) => !niveau || x.niveau === niveau).map((x) => x.texte);

test('un parcours vide est bloqué', async () => {
  const r = await textes(nouveauParcours('fete'), 'bloque');
  assert.ok(r.some((x) => /titre/.test(x)) && r.some((x) => /aucune étape/.test(x)));
});
test('un parcours correct ne bloque rien', async () => {
  const P = nouveauParcours('fete');
  P.titre = 'Test';
  P.securite = { route: true, eau: true, prive: true, horaires: true, acces: true };
  avec(P, { nom: 'A', position: { lat: 49, lon: 2, rayon: 25 }, aller: 'là', question: 'Q ?', repondre: [{ id: 'a', type: 'libre', points: 10, bonnes: ['x'] }] });
  avec(P, { nom: 'B', position: { lat: 49.002, lon: 2, rayon: 25 }, aller: 'ici', question: 'Q ?', repondre: [{ id: 'b', type: 'choix', points: 5, propositions: ['a', 'b'], images: [], bonnes: [1] }] });
  assert.deepEqual(await textes(P, 'bloque'), []);
  assert.deepEqual(await textes(P, 'attention'), []);
  assert.ok(Math.abs(mesures(P).distance - 278) < 5);
});
test('les pièges sont signalés', async () => {
  const P = nouveauParcours('classe');
  P.titre = 'Test';
  P.options.photos = 'organisateur';
  P.options.deblocage = { position: true, qr: false, mot: false };
  const a = avec(P, { nom: 'A', repondre: [{ id: 'a', type: 'libre', points: 10, bonnes: [''] }] });
  avec(P, { nom: 'B', position: { lat: 49, lon: 2, rayon: 25, precision: 60 }, question: 'Q', repondre: [{ id: 'b', type: 'choix', points: 5, propositions: ['a', 'b'], images: [], bonnes: [] }] });
  avec(P, { nom: 'C', position: { lat: 49.0001, lon: 2, rayon: 25 }, secrete: true, question: 'Q', scenario: { objetRequis: 'Clé' } });
  a.scenario = { suiteReussie: 'disparue' };
  const r = (await textes(P)).join('\n');
  for (const x of [/n’est pas placée sur la carte, et rien/, /pas de solution/, /aucune bonne réponse/, /60 m près/, /11 m l’une de l’autre/, /est secrète, mais/, /demande « Clé »/, /étape supprimée/, /photos des élèves/, /sécurité/]) assert.match(r, x);
});
test('un objet demandé avant d’être trouvé est signalé', async () => {
  const P = nouveauParcours('fete'), cle = { emoji: '🗝️', nom: 'Clé' }, etape = (nom, objetRequis, objet) => { const e = avec(P, { nom, question: 'Q ?' }); if (objetRequis) e.scenario = { objetRequis }; if (objet) e.recompense.objet = objet; return e; };
  const [a, b, c] = [etape('A'), etape('B', 'clé'), etape('C')], qui = () => objetsTropTard(P).map((x) => x.e.nom + (x.jamais ? '!' : ''));
  a.recompense.objet = cle;
  assert.deepEqual(qui(), [], 'donné avant');
  Object.assign(P.options, { ordre: 'rotation', nbEquipes: 3 });
  assert.deepEqual(qui(), ['B'], 'la deuxième équipe commence par B');
  P.options.ordre = 'libre';
  assert.deepEqual(qui(), [], 'on peut aller chercher la clé');
  P.options.ordre = 'impose';
  a.recompense.objet = null;
  c.recompense.objet = cle;
  assert.deepEqual(qui(), ['B'], 'donné après');
  assert.match((await textes(P, 'bloque')).join(), /B » demande « clé », mais l’étape qui le donne vient après/);
  c.secrete = true;
  a.scenario = { suiteReussie: c.id };
  assert.deepEqual(qui(), [], 'une étape secrète peut le donner avant');
  c.secrete = false;
  a.scenario = null;
  c.scenario = { objetRequis: 'Lampe' };
  b.recompense.objet = { emoji: '🔦', nom: 'Lampe' };
  P.options.ordre = 'libre';
  assert.deepEqual(qui(), ['B!', 'C!'], 'la clé attend la lampe, qui attend la clé');
});
test('la version anglaise est relue aussi', async () => {
  const { nouveauParcours, nouvelleEtape } = await import('../src/noyau/format.js'), { verifierParcours } = await import('../src/atelier/verifier.js');
  const P = nouveauParcours('fete');
  P.titre = 'Le parc'; P.etapes = [...'TISON'].map((l) => { const e = nouvelleEtape(P, { nom: `Étape ${l}`, question: '1887 ?' }); e.recompense.lettre = l; return e; });
  P.quetes = [{ id: 'q', type: 'lettres', nom: 'Le mot', consigne: 'Trouvez.', mot: 'TISON', bonus: 5, apres: null }];
  const dit = async (T) => { P.traductions = { en: T }; return (await verifierParcours(P)).map((x) => x.texte).filter((x) => x.startsWith('Version anglaise')); };
  assert.deepEqual(await dit({}), []);
  assert.equal((await dit({ titre: 'The park' })).length, 2);
  assert.match((await dit({ titre: 'The park', 'q.q.mot': 'STONE' })).join(), /la lettre E/);
  assert.equal((await dit({ titre: 'The park', 'q.q.mot': 'SNIT' })).length, 1);
});
