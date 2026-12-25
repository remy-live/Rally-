import { h, t, bouton } from './commun.js';
import { suivre, distance } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { jingle, vibrer } from '../noyau/sons.js';

/* Du bleu glacé au rouge brûlant ; k = 0 loin, 1 arrivé */
export function chaleur(d, rayon, portee = 250) {
  return Math.max(0, Math.min(1, 1 - Math.log(Math.max(1, d / rayon)) / Math.log(Math.max(2, portee / rayon))));
}
const TONS = [[30, 96, 170], [64, 150, 200], [240, 190, 70], [236, 110, 40], [205, 30, 40]];
export function couleurChaleur(k) {
  const x = k * (TONS.length - 1), i = Math.min(TONS.length - 2, Math.floor(x)), f = x - i;
  return `rgb(${TONS[i].map((v, c) => Math.round(v + (TONS[i + 1][c] - v) * f)).join(',')})`;
}
const mot = (k) => (k >= 1 ? t('Trouvé !') : k > 0.85 ? t('Ça brûle !') : k > 0.65 ? t('Très chaud') : k > 0.45 ? t('Chaud') : k > 0.28 ? t('Tiède') : k > 0.12 ? t('Froid') : t('Glacial'));

export default {
  defaut: () => ({ cible: null, rayon: 12, portee: 250 }),

  jouer(zone, m, ctx) {
    const cible = m.cible || ctx.etape.position, rayon = m.rayon || 12;
    const texte = h('b', '…'), info = h('span', t('Je cherche votre position…')), boite = h('div', { class: 'chaud' }, texte, info);
    let arret = null, avant = null, bip = 0, proche = 0;
    const lancer = () => {
      depart.hidden = true;
      boite.hidden = false;
      arret = suivre((p) => {
        const d = distance(p, cible), utile = Math.max(0, d - Math.min(15, p.precision / 2)), k = utile <= rayon ? 1 : chaleur(utile, rayon, m.portee || 250) * 0.99;
        boite.style.background = couleurChaleur(k);
        texte.textContent = mot(k);
        info.textContent = avant == null || Math.abs(d - avant) < 2 ? t('Marchez pour sentir la différence.') : d < avant ? t('Vous vous rapprochez.') : t('Vous vous éloignez.');
        if (avant == null || Math.abs(d - avant) >= 2) avant = d;
        if (k > 0.4 && Date.now() - bip > 2600 * (1 - k) + 350) { bip = Date.now(); jingle('chaud', { hauteur: 0.6 + k * 0.8 }); if (k > 0.8) vibrer(30); }
        proche = k >= 1 && p.precision <= 45 ? proche + 1 : 0;
        if (proche >= 1) { arret?.(); arret = null; ctx.juste({ detail: t('Point trouvé') }); }
      }, (e) => { info.textContent = expliquerPosition(e); });
    };
    const depart = h('div', { class: 'pile' }, bouton(t('Commencer à chercher'), { icone: 'thermometer', classe: 'grand', onclick: lancer }), h('p', { class: 'aide' }, t('Gardez l’écran allumé et marchez : plus c’est rouge, plus vous êtes près.')));
    boite.hidden = true;
    zone.append(depart, boite);
    return () => arret?.();
  },

  regler: (m, o) => [
    o.position('Le point caché', 'cible', { aide: 'Vide : la position de l’étape' }),
    h('div', { class: 'deux-col' }, o.nombre('Trouvé à moins de', 'rayon', { min: 6, max: 60, unite: 'm' }), o.nombre('Glacial au-delà de', 'portee', { min: 60, max: 3000, unite: 'm' })),
  ],
  verifier: (m, e) => (m.cible || e?.position ? [] : ['le point caché n’est pas placé sur la carte']),
  solution: (m, e) => { const c = m.cible || e?.position; return c ? `Point caché : ${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}` : ''; },
};
