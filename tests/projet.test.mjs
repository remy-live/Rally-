import test from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirProjet, creerProjet } from '../src/atelier/projet.js';
import { nouveauParcours } from '../src/noyau/format.js';
import { lire, lireTout, ecrire } from '../src/noyau/stockage.js';

console.warn = () => {}; // sans navigateur, le stockage se fait en mémoire et le dit
let n = 0;
async function neuf(titre) { const P = nouveauParcours('fete'); P.id = `essai${++n}`; P.titre = titre; await creerProjet(P); return ouvrirProjet(P.id); }
/* Ce que ferait une synchro ou un autre onglet : écrire une autre version du même brouillon */
async function ailleurs(id, faire) { const v = structuredClone(await lire('brouillons', id)); faire(v.parcours); v.maj += 1000; await ecrire('brouillons', v); }
const titres = async (id) => (await lireTout('brouillons')).filter((b) => b.id === id || !/^essai/.test(b.id)).map((b) => b.parcours.titre.replace(/ \(autre version.*/, ''));

test('tout s’enregistre, même une frappe pendant l’enregistrement', async () => {
  const p = await neuf('Un');
  p.changer((P) => { P.titre = 'Deux'; });
  const premier = p.sauver();
  p.changer((P) => { P.titre = 'Trois'; });
  await premier;
  await p.sauver();
  assert.equal(p.change, false);
  assert.equal((await lire('brouillons', p.id)).parcours.titre, 'Trois');
});
test('le même rallye changé dans un autre onglet : les deux versions restent', async () => {
  const p = await neuf('Commun'), dit = [];
  p.surChange((x) => dit.push(x));
  await ailleurs(p.id, (P) => { P.titre = 'De l’autre'; });
  p.changer((P) => { P.titre = 'D’ici'; });
  await p.sauver();
  assert.deepEqual((await titres(p.id)).sort(), ['De l’autre', 'D’ici'].sort());
  assert.ok(dit.includes('deux'));
  p.changer((P) => { P.titre = 'D’ici encore'; });
  await p.sauver();
  assert.equal((await titres(p.id)).length, 2, 'une seule copie, pas une à chaque frappe');
});
test('reçu d’un autre appareil : on recharge, sauf si on est en train d’écrire', async () => {
  const p = await neuf('Avant');
  await ailleurs(p.id, (P) => { P.titre = 'Reçu'; });
  assert.equal(await p.recharger(), true);
  assert.equal(p.P.titre, 'Reçu');
  assert.equal(await p.recharger(), false, 'rien de neuf');
  await ailleurs(p.id, (P) => { P.titre = 'Reçu encore'; });
  p.changer((P) => { P.titre = 'En train d’écrire'; });
  assert.equal(await p.recharger(), false);
  assert.equal(p.P.titre, 'En train d’écrire');
  await p.sauver();
});
test('la publication survit à « Annuler » et à une version venue d’ailleurs', async () => {
  const p = await neuf('Parc');
  p.changer((P) => { P.titre = 'Le parc'; });
  p.noter((P) => { P.publication = { version: 1, cle: 'abc' }; });
  p.annuler();
  assert.deepEqual([p.P.titre, p.P.publication?.cle], ['Parc', 'abc']);
  p.retablir();
  assert.deepEqual([p.P.titre, p.P.publication?.cle], ['Le parc', 'abc']);
  await p.sauver();
  const avant = (await lireTout('brouillons')).length;
  await ailleurs(p.id, (P) => { P.publication = { version: 2, cle: 'def' }; });
  p.noter(() => {});
  await p.sauver();
  assert.equal(p.P.publication.cle, 'def');
  assert.equal((await lireTout('brouillons')).length, avant, 'même contenu : pas de copie');
});
