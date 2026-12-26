/* Le guide : une flèche, une distance, et l'étape qui se débloque toute seule à l'arrivée. L'écran noir économise la batterie. */
import { h, svg, icone, bouton } from '../noyau/dom.js';
import { t, langueActive } from '../noyau/langue.js';
import { suivre, distance, cap, cardinal, arrive, suiteAngle, autoriserBoussole, ecouterCap, enSimulation } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { distanceTexte } from '../noyau/texte.js';
import { jingle, vibrer } from '../noyau/sons.js';
import { garderAllume } from '../noyau/ecran.js';

const FLECHE = '<path d="M50 6 84 88 50 70 16 88z" fill="#ff7a2e" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>';

/* Rend true si l'équipe est arrivée, false si elle ferme le guide */
export function guider({ cible, titre, fleche = true }) {
  return new Promise((rendre) => {
    let fini = false, pos = null, orientation = null, source = null, tourne = null, dedans = 0;
    const dessin = svg('0 0 100 100', FLECHE, { class: 'guide-fleche', 'aria-hidden': 'true' });
    const m = h('b', { class: 'guide-distance' }, '…'), info = h('p', { class: 'guide-info', role: 'status' }, t('Je cherche votre position…')), precision = h('span', { class: 'guide-precision' });
    const d = h('dialog', { class: 'plein guide', 'aria-label': t('Guide') },
      h('div', { class: 'plein-tete' }, h('b', titre), h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Fermer'), onclick: () => finir(false) }, icone('x'))),
      h('div', { class: 'guide-corps' }, fleche ? dessin : null, m, info, precision),
      h('div', { class: 'plein-pied' }, h('p', { class: 'scan-aide' }, t('Regardez la rue, pas l’écran : le téléphone sonnera à l’arrivée.')), h('div', { class: 'rang centre' }, bouton(t('Écran noir'), { icone: 'moon', classe: 'verre', onclick: () => d.classList.add('noir') }))));
    d.append(h('button', { type: 'button', class: 'guide-voile', 'aria-label': t('Rallumer l’écran'), onclick: () => d.classList.remove('noir') }, h('span', t('Touchez pour rallumer'))));
    const ecrire = (el, x) => { if (el.textContent !== x) el.textContent = x; }; // la boussole parle soixante fois par seconde
    const afficher = () => {
      if (!pos) return;
      const dist = distance(pos, cible), r = arrive(pos, cible), angle = cap(pos, cible);
      ecrire(m, r.ok ? t('Vous y êtes !') : distanceTexte(Math.max(0, dist)));
      ecrire(precision, t('Précision : {n} m', { n: Math.round(pos.precision) }));
      precision.classList.toggle('mauvaise', pos.precision > 35);
      const sens = orientation ?? (source === null && pos.vitesse > 0.7 && Number.isFinite(pos.capGps) ? pos.capGps : null);
      tourne = suiteAngle(tourne, angle - (sens ?? 0));
      dessin.style.transform = `rotate(${tourne}deg)`;
      dessin.classList.toggle('fixe', sens === null);
      ecrire(info, t(sens === null ? 'Vers {c}. Marchez quelques pas pour orienter la flèche.' : 'Vers {c}', { c: cardinal(angle, langueActive()) }));
    };
    // Au bord de la zone, une mesure isolée ne suffit pas : on en attend une deuxième
    const recevoir = (p) => {
      const r = arrive(p, cible);
      pos = p;
      afficher();
      if (!r.ok) dedans = 0;
      else if (!r.imprecis && ++dedans >= (r.distance <= (cible.rayon || 25) ? 1 : 2)) finir(true);
    };
    const lampe = garderAllume();
    const arretPos = suivre(recevoir, (e) => { info.textContent = expliquerPosition(e); });
    let arretCap = () => {};
    if (fleche && !enSimulation()) autoriserBoussole().then((ok) => { if (ok && !fini) arretCap = ecouterCap((c) => { source = 'boussole'; orientation = c; afficher(); }); });
    function finir(v) {
      if (fini) return;
      fini = true;
      arretPos();
      arretCap();
      lampe();
      if (v) { jingle('arrivee'); vibrer([90, 60, 90, 60, 220]); }
      d.classList.remove('noir');
      d.close();
      d.remove();
      rendre(v);
    }
    d.addEventListener('cancel', (e) => { e.preventDefault(); finir(false); });
    document.body.append(d);
    d.showModal();
    if (enSimulation()) d.dispatchEvent(new CustomEvent('rallye-guide', { bubbles: true }));
  });
}
