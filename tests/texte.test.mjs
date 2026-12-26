import test from 'node:test';
import assert from 'node:assert/strict';
import { comparer, nombre, date, cle, fautes, distanceTexte, slug, nombreEnLettres } from '../src/noyau/texte.js';

test('réponses écrites tolérantes', () => {
  const ok = [['Le Lion', 'lion'], ['lions', 'lion'], ['LION', 'Lion'], ['l’église', 'eglise'], ['une boussole', 'Boussole'], ['bousole', 'boussole'], ['chateua', 'château'], ['œuf', 'oeuf'], ['saint nicolas', 'Saint-Nicolas'], ['les chevaux', 'chevaux']];
  ok.forEach(([r, b]) => assert.equal(comparer(r, [b]), 'juste', `${r} / ${b}`));
  assert.equal(comparer('rat', ['chat']), 'faux');
  assert.equal(comparer('chien', ['chat']), 'faux');
  assert.equal(comparer('', ['chat']), 'faux');
  assert.equal(comparer('boursoule', ['boussole']), 'presque');
  assert.equal(comparer('bousole', ['boussole'], { tolerance: false }), 'faux');
  assert.equal(comparer('Paris', ['Lyon', 'paris']), 'juste');
});
test('nombres', () => {
  assert.equal(nombre('1 081'), 1081);
  assert.equal(nombre('3,5'), 3.5);
  assert.equal(nombre('12 m'), 12);
  assert.equal(nombre('1/2'), 0.5);
  assert.equal(nombre('trois'), 3);
  assert.equal(nombre('abc'), null);
  assert.equal(nombre('12a34'), null);
  assert.equal(comparer('1081', ['1 081']), 'juste');
  assert.equal(comparer('1082', ['1081']), 'faux');
  assert.equal(comparer('0,50', ['1/2']), 'juste');
  assert.equal(comparer('deux', ['2']), 'juste');
  assert.equal(comparer('3', ['3 chats']), 'juste');
  assert.equal(comparer('3 chat', ['3 chats']), 'juste');
  assert.equal(comparer('3 vélos', ['3 chats']), 'faux');
  assert.equal(comparer('trois', ['3 chats']), 'juste');
  assert.equal(comparer('12 rue', ['rue des Lilas']), 'faux');
});
test('dates', () => {
  assert.equal(date('14/07/1789'), '1789-07-14');
  assert.equal(comparer('le 14 juillet 1789', ['14/07/1789']), 'juste');
  assert.equal(comparer('14 juil 1789', ['14 juillet 1789']), 'juste');
  assert.equal(comparer('15/07/1789', ['14/07/1789']), 'faux');
  assert.equal(comparer('1er mai 1886', ['01/05/1886']), 'juste');
});
test('divers', () => {
  assert.equal(cle('Les Écuries'), 'ecurie');
  assert.equal(fautes('ab', 'ba'), 1);
  assert.equal(distanceTexte(1240), '1,2 km');
  assert.equal(distanceTexte(237), '235 m');
  assert.equal(slug('L’Anniversaire de Zoé !'), 'l-anniversaire-de-zoe');
});
test('les nombres écrits en lettres', () => {
  for (const [m, n] of [['quarante-huit', 48], ['Vingt et un', 21], ['soixante-dix', 70], ['soixante et onze', 71], ['quatre-vingts', 80], ['quatre-vingt-dix-neuf', 99], ['cent', 100], ['deux cents', 200], ['trois cent soixante', 360], ['dix-huit', 18], ['une', 1], ['nonante', 90], ['mille', 1000]]) assert.equal(nombreEnLettres(m), n, m);
  for (const m of ['chat', 'deux trois', 'cent chats', '', 'vingt cent']) assert.equal(nombreEnLettres(m), null, m);
  assert.equal(comparer('quarante-huit', ['48']), 'juste');
  assert.equal(comparer('quarante-sept', ['48']), 'faux');
});
