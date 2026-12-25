import test from 'node:test';
import assert from 'node:assert/strict';
import { scriptGoogle } from './faux-google.mjs';

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]).toString('base64');
const photo = (plus) => ({ action: 'photo', cle: 'mot-envoi', parcours: 'abcdef12', titre: 'Le parc / été', id: 'photo-0001', partie: 'p1', equipe: 'Les Lynx', o: 'e', ref: 'x1', type: 'photo', legende: 'Hop', nomFichier: 'etape-01-saut-abcd.jpg', donnees: jpeg, ...plus });

test('essai : les deux mots de passe, différents et changés', () => {
  const S = scriptGoogle();
  assert.equal(S.appeler({ action: 'essai', cle: 'mot-envoi', lecture: 'mot-lecture' }).ok, true);
  assert.equal(S.appeler({ action: 'essai', cle: 'non', lecture: 'mot-lecture' }).code, 'envoi');
  assert.equal(S.appeler({ action: 'essai', cle: 'mot-envoi', lecture: 'non' }).code, 'lecture');
  assert.match(scriptGoogle({ envoi: 'changez-moi' }).appeler({ action: 'essai', cle: 'changez-moi', lecture: 'mot-lecture' }).erreur, /changez/);
  assert.match(scriptGoogle({ envoi: 'a', lecture: 'a' }).appeler({ action: 'essai', cle: 'a', lecture: 'a' }).erreur, /différents/);
});
test('une photo se range par rallye puis par équipe, une seule fois', () => {
  const S = scriptGoogle();
  assert.equal(S.appeler(photo()).ok, true);
  assert.equal(S.appeler(photo()).deja, true);
  const r = S.racine.dossiers.get('Rallye, photos des joueurs').dossiers.get('Le parc été (abcdef)').dossiers.get('Les Lynx');
  assert.equal(r.fichiers.length, 1);
  assert.equal(r.fichiers[0].blob.nom, 'etape-01-saut-abcd.jpg');
  assert.equal(r.fichiers[0].description, 'Hop');
});
test('le mot de passe d’envoi ne permet pas de voir les photos', () => {
  const S = scriptGoogle();
  S.appeler(photo());
  assert.equal(S.appeler({ action: 'liste', cle: 'mot-envoi', parcours: 'abcdef12' }).code, 'lecture');
  assert.equal(S.appeler({ action: 'lire', cle: 'mot-envoi', parcours: 'abcdef12', id: 'photo-0001' }).code, 'lecture');
  const l = S.appeler({ action: 'liste', cle: 'mot-lecture', parcours: 'abcdef12' }).photos;
  assert.deepEqual(l.map((x) => [x.id, x.partie, x.equipe, x.o, x.ref, x.legende]), [['photo-0001', 'p1', 'Les Lynx', 'e', 'x1', 'Hop']]);
  const f = S.appeler({ action: 'lire', cle: 'mot-lecture', parcours: 'abcdef12', id: 'photo-0001' });
  assert.equal(f.donnees, jpeg);
  assert.equal(f.mime, 'image/jpeg');
  assert.equal(S.appeler({ action: 'lire', cle: 'mot-lecture', parcours: 'abcdef12', id: 'autre' }).ok, false);
  assert.deepEqual(S.appeler({ action: 'liste', cle: 'mot-lecture', parcours: 'zzzz' }).photos, []);
});
test('ce qui n’est pas une photo est refusé', () => {
  const S = scriptGoogle();
  assert.equal(S.appeler(photo({ donnees: Buffer.alloc(300, 65).toString('base64') })).ok, false);
  assert.equal(S.appeler(photo({ donnees: 'AAAA' })).ok, false);
  assert.equal(S.appeler(photo({ id: '../x' })).ok, false);
  assert.equal(S.appeler(photo({ cle: '' })).ok, false);
  assert.equal(S.appeler('pas du json').ok, false);
});
test('un petit malin ne peut pas remplir le Drive ; l’index oublie les vieilles photos', () => {
  const S = scriptGoogle();
  for (let i = 0; i < 1200; i++) S.proprietes.set(`abcdef12:v${i}`, JSON.stringify({ date: Date.now() }));
  assert.match(S.appeler(photo()).erreur, /trop/);
  S.proprietes.set('ancien:x', JSON.stringify({ date: 1 })); S.proprietes.set('à moi', 'garde');
  assert.equal(S.appeler(photo({ parcours: 'nouveau1' })).ok, true);
  assert.equal(S.proprietes.has('ancien:x'), false);
  assert.equal(S.proprietes.get('à moi'), 'garde');
});
