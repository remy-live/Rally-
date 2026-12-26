import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/noyau/trace.js';

const JARDIN = 'ovbiHixlM@@JJJFTPA\\ECEC@^A?WLe@Td@UVM?BBLHf@H`@V~ABNPfAVvADXZhB@HNbA@F`BxJ@BOFc@TUJC@ZpBIDQHUJFXc@RVvAAD?FAD@BMFMHMF@F]P[NSJWLA^I\\AJ?DALE^_@`@_@VODB|AC}ANE^W^a@D_@@M?E@KH]@_@VMLGMFWLA^I\\AJ?DJFRKDAD@DDDF@J@J?LCLGEI@G@GDEFEFFDDEDCDCD?D@BBDD@D@F@FAHCFCFEBC?E?ECACAG?G?E@CBC@AB?B?BB@D?DADABA@A?CAAA?C???B@@B@@?@A@C@E?EAECCC?C?A@CBAB?D?F@F@BDBD?B?DCBGBG@IAGAGAEEECCEAE?EBEBEDGEDGDGFEFAHAFDBM?MAKAKEGEEEAE@SJKG?E@KH]@_@IDEEKGMCUVO?Um@STRUe@kAOSISbAuATOr@Yz@c@LGLGTMCMg@}CHG@B??@@';
const pres = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} ≈ ${b}`);

test('un itinéraire du Jardin des Plantes se lit et se réécrit à l’identique', () => {
  const l = T.decoder(JARDIN);
  pres(l[0].lat, 48.84344, 2e-5); pres(l[0].lon, 2.36437, 2e-5); pres(l.at(-1).lat, 48.84299, 3e-5); pres(l.at(-1).lon, 2.35948, 3e-5);
  pres(T.longueur(l), 1934.6, 12);
  assert.equal(T.encoder(l), JARDIN);
});
test('alléger un tracé garde sa longueur et sa forme', () => {
  const l = T.decoder(JARDIN), s = T.simplifier(l, 3);
  assert.ok(s.length < l.length * 0.6);
  assert.ok(l.every((p) => T.surTrace(s, p).ecart <= 3.1));
  pres(T.longueur(s), T.longueur(l), 80);
});
test('l’écart au tracé, et la coupe', () => {
  const l = [{ lat: 48, lon: 2 }, { lat: 48, lon: 2.01 }], r = T.surTrace(l, { lat: 48.001, lon: 2.005 });
  pres(r.ecart, 111, 1); pres(r.k, 0.5, 0.001);
  const [a, b] = T.couper(l, r);
  pres(T.longueur(a) + T.longueur(b), T.longueur(l), 0.1);
  pres(T.longueur([l[0], T.aDistance(l, 100).point]), 100, 0.5);
  assert.equal(T.aDistance(l, 1e6), null);
});
test('un tracé reçu abîmé ne casse rien', () => {
  assert.equal(T.nettoyerTrace(null), null);
  assert.equal(T.nettoyerTrace({ l: ['é<script>', 12, '', '?'] }), null);
  assert.deepEqual(T.nettoyerTrace({ l: [JARDIN], montrer: false }), { l: [JARDIN], origine: 'main', montrer: false });
  assert.equal(T.traceJoueurs({ l: [JARDIN], montrer: false }), null);
  assert.equal(T.traceJoueurs({ l: [JARDIN, JARDIN], montrer: true }).l.length, 1);
});
test('le chemin parcouru : tremblements, sauts et sommeil du téléphone', () => {
  const pas = [], t0 = 1e12, ou = (m, s, precision = 6) => T.noterPas(pas, { lat: 48 + m / 111195, lon: 2, precision, t: t0 + s * 1000 }, t0);
  assert.ok(ou(0, 0)); assert.ok(!ou(3, 2)); assert.ok(ou(8, 6)); assert.ok(!ou(20, 8, 80)); assert.ok(!ou(400, 10)); assert.ok(ou(16, 12));
  assert.equal(pas.length, 1); assert.equal(pas[0].length, 3);
  assert.ok(!ou(18, 300)); assert.ok(ou(24, 330)); assert.equal(pas.length, 1); // une longue pause sur place
  assert.ok(ou(300, 600)); assert.equal(pas.length, 2); // écran éteint pendant la marche
  pres(T.longueurPas(pas), 300, 2);
});
test('GPX : écrit puis relu, et les routes aussi', () => {
  const l = T.decoder(JARDIN).slice(0, 20), x = T.ecrireGpx({ titre: 'A & <b>', segments: [l], lieux: [{ ...l[0], nom: 'Départ' }] });
  assert.match(x, /A &amp; &lt;b&gt;/);
  assert.equal(T.encoder(T.lireGpx(x)), T.encoder(l));
  assert.equal(T.lireGpx('<rtept lon="2.5" lat="48.5"/><rtept lat=\'48.6\' lon=\'2.6\'>').length, 2);
  assert.deepEqual(T.lireGpx('rien'), []);
});
