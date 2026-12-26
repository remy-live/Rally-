import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { THEMES, FAMILLES, POLICES } from '../donnees/themes.js';
import { contraste, lisible, habitDe, couleurTrace, couleursDePixels } from '../src/noyau/theme.js';
import { nettoyer, mediasUtiles } from '../src/noyau/format.js';

test('chaque ambiance est rangée, lisible, et son écriture existe', () => {
  const css = readFileSync(new URL('../css/commun.css', import.meta.url), 'utf8');
  for (const T of THEMES) {
    assert.ok(FAMILLES[T.famille], T.id);
    assert.ok(POLICES[T.police], `${T.id} : ${T.police}`);
    for (const [a, b, v] of [[T.texte, T.surface, 4.5], [T.texte, T.fond, 4.5], [T.doux, T.surface, 4.5], [T.vif, T.surface, 3], [couleurTrace(T), '#e6ebe0', 3.9]]) assert.ok(contraste(a, b) >= v, `${T.id} : ${a} sur ${b} = ${contraste(a, b).toFixed(2)}`);
  }
  for (const f of css.matchAll(/polices\/([\w-]+\.woff2)/g)) assert.ok(existsSync(new URL(`../polices/${f[1]}`, import.meta.url)), f[1]);
  assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
});
test('une couleur choisie trop pâle est foncée, sans changer de teinte', () => {
  const x = lisible('#ffe14d', '#ffffff', 4.5);
  assert.ok(contraste(x, '#ffffff') >= 4.5);
  assert.equal(lisible('#123456', '#ffffff', 4.5), '#123456');
  const T = habitDe({ theme: 'mariage', habillage: { accent: '#ffee00', vif: '#ffc0cb', police: 'ronde' } });
  assert.ok(contraste(T.accent, T.surface) >= 3 && contraste(T.vif, T.surface) >= 4.5);
  assert.equal(T.police, 'ronde');
});
test('les couleurs dominantes d’une photo', () => {
  const px = [...Array(300).fill([200, 30, 40, 255]), ...Array(200).fill([20, 90, 190, 255]), ...Array(900).fill([240, 240, 238, 255])].flat();
  const [a, b, c] = couleursDePixels(px);
  assert.equal(a, '#c81e28'); assert.equal(b, '#145abe'); assert.equal(c, undefined);
});
test('l’habillage reçu est nettoyé, et ses photos partent avec le rallye', () => {
  const P = nettoyer({ medias: { a: {}, b: {} }, habillage: { accent: 'url(x)', vif: '#ABCDEF', police: 'inconnue', fond: 'a', logo: 'b', voile: 5, symbole: '🏴‍☠️🏴‍☠️🏴‍☠️🏴‍☠️🏴‍☠️🏴‍☠️🏴‍☠️🏴‍☠️🏴‍☠️' } });
  assert.deepEqual({ ...P.habillage, symbole: '' }, { accent: '', vif: '#abcdef', police: '', fond: 'a', voile: 55, logo: 'b', symbole: '' });
  assert.ok(P.habillage.symbole.length <= 16);
  assert.deepEqual(mediasUtiles(P).sort(), ['a', 'b']);
  assert.equal(nettoyer({}).habillage.voile, 82);
});
test('le décor ne mange jamais le texte', () => {
  for (const T of THEMES) {
    // Les aplats et les dégradés passent sous le texte ; les pois et les étoiles, non
    const aplats = (T.decor || '').split(/,(?=(?:repeating-)?(?:linear|radial)-gradient|#[0-9a-f]{6}$)/i).filter((x) => !/^radial-gradient\(circle/.test(x)).flatMap((x) => x.match(/#[0-9a-f]{6}/gi) || []);
    for (const c of aplats) {
      assert.ok(contraste(T.texte, c) >= 4.5, `${T.id} : texte sur ${c} = ${contraste(T.texte, c).toFixed(1)}`);
      assert.ok(contraste(T.doux, c) >= 3.2, `${T.id} : texte doux sur ${c} = ${contraste(T.doux, c).toFixed(1)}`);
      assert.ok(contraste(T.vif, c) >= 2.6, `${T.id} : titre sur ${c} = ${contraste(T.vif, c).toFixed(1)}`);
    }
  }
});
