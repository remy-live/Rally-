import test from 'node:test';
import assert from 'node:assert/strict';
import { synchroniser, noterSuppression } from '../src/services/synchro.js';
import { nouveauParcours } from '../src/noyau/format.js';

/* Un appareil et un espace de synchro, en mémoire */
function appareil() {
  const m = Object.fromEntries(['brouillons', 'medias', 'reglages', 'banque'].map((x) => [x, new Map()])), cle = (n) => (n === 'reglages' ? 'cle' : 'id');
  return { lire: async (n, k) => structuredClone(m[n].get(k)), lireTout: async (n) => [...m[n].values()].map((x) => structuredClone(x)), lireCles: async (n) => [...m[n].keys()], ecrire: async (n, o) => void m[n].set(o[cle(n)], structuredClone(o)), effacer: async (n, k) => void m[n].delete(k), m };
}
function espace() {
  const f = new Map();
  let n = 0;
  return { code: 'essai', f, lister: async () => [...f].map(([nom, x]) => ({ nom, rev: x.rev })), lire: async (nom) => f.get(nom)?.octets.slice() ?? null, ecrire: async (l) => { const r = {}; for (const x of l) { if (x.octets == null) f.delete(x.nom); else { f.set(x.nom, { octets: x.octets.slice(), rev: `r${++n}` }); r[x.nom] = `r${n}`; } } return r; } };
}
async function poser(a, P, maj) { P.modifie = maj; const v = (await a.lire('brouillons', P.id)) || {}; await a.ecrire('brouillons', { ...v, id: P.id, parcours: P, maj, cree: 1 }); }
function parcours(titre) { const P = nouveauParcours('fete'); P.titre = titre; P.medias = { img1: { type: 'image', mime: 'image/jpeg', nom: 'a.jpg' } }; P.image = 'img1'; return P; }

test('commencer sur l’iPhone, finir sur le Mac', async () => {
  const tel = appareil(), mac = appareil(), E = espace(), P = parcours('Chantilly');
  await tel.ecrire('medias', { id: 'img1', type: 'image', mime: 'image/jpeg', donnees: new Uint8Array([1, 2, 3]) });
  await poser(tel, P, 100);
  assert.equal((await synchroniser(E, { magasin: tel })).envoyes, 1);
  assert.equal((await synchroniser(E, { magasin: tel })).envoyes, 0, 'rien à refaire la deuxième fois');
  assert.equal((await synchroniser(E, { magasin: mac })).recus, 1);
  const b = await mac.lire('brouillons', P.id);
  assert.equal(b.parcours.titre, 'Chantilly');
  assert.deepEqual([...(await mac.lire('medias', 'img1')).donnees], [1, 2, 3]);
  b.parcours.titre = 'Chantilly à pied';
  await poser(mac, b.parcours, 200);
  assert.equal((await synchroniser(E, { magasin: mac })).envoyes, 1);
  assert.equal((await synchroniser(E, { magasin: tel })).recus, 1);
  assert.equal((await tel.lire('brouillons', P.id)).parcours.titre, 'Chantilly à pied');
});
test('changé des deux côtés : on garde les deux versions', async () => {
  const tel = appareil(), mac = appareil(), E = espace(), P = parcours('Fête');
  await poser(tel, P, 100);
  await synchroniser(E, { magasin: tel });
  await synchroniser(E, { magasin: mac });
  await poser(tel, { ...structuredClone(P), titre: 'Fête du téléphone' }, 300);
  await poser(mac, { ...structuredClone(P), titre: 'Fête du Mac' }, 310);
  await synchroniser(E, { magasin: tel });
  const r = await synchroniser(E, { magasin: mac });
  assert.equal(r.conflits.length, 1);
  await synchroniser(E, { magasin: tel });
  const titres = async (a) => (await a.lireTout('brouillons')).map((b) => b.parcours.titre.replace(/ \(autre version.*/, '')).sort();
  assert.deepEqual(await titres(mac), ['Fête du Mac', 'Fête du téléphone']);
  assert.deepEqual(await titres(tel), ['Fête du Mac', 'Fête du téléphone']);
  assert.equal((await synchroniser(E, { magasin: tel })).envoyes + (await synchroniser(E, { magasin: mac })).envoyes, 0, 'tout est calme ensuite');
});
test('supprimer ici supprime ailleurs, sauf si l’autre l’a modifié après', async () => {
  const a = appareil(), b = appareil(), E = espace(), P = parcours('À jeter'), Q = parcours('À garder');
  await poser(a, P, 100);
  await poser(a, Q, 100);
  await synchroniser(E, { magasin: a });
  await synchroniser(E, { magasin: b });
  for (const x of [P, Q]) { await a.effacer('brouillons', x.id); await noterSuppression(x.id, a); }
  await poser(b, { ...structuredClone(Q), titre: 'Finalement si' }, Date.now() + 5000);
  await synchroniser(E, { magasin: a });
  const r = await synchroniser(E, { magasin: b });
  assert.equal(r.supprimes, 1);
  assert.deepEqual((await b.lireTout('brouillons')).map((x) => x.parcours.titre), ['Finalement si']);
  await synchroniser(E, { magasin: a });
  assert.deepEqual((await a.lireTout('brouillons')).map((x) => x.parcours.titre), ['Finalement si']);
});
test('la banque d’énigmes se fusionne', async () => {
  const a = appareil(), b = appareil(), E = espace();
  await a.ecrire('banque', { id: 'x', q: 'Un ?', maj: 10 });
  await b.ecrire('banque', { id: 'y', q: 'Deux ?', maj: 20 });
  await synchroniser(E, { magasin: a, maintenant: 50 });
  await synchroniser(E, { magasin: b, maintenant: 60 });
  await synchroniser(E, { magasin: a, maintenant: 70 });
  assert.equal((await a.lireTout('banque')).length, 2);
  await a.ecrire('banque', { id: 'x', q: 'Un corrigé ?', maj: 100 });
  await synchroniser(E, { magasin: a, maintenant: 110 });
  await synchroniser(E, { magasin: b, maintenant: 120 });
  assert.equal((await b.lire('banque', 'x')).q, 'Un corrigé ?');
});
