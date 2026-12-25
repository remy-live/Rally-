import { h, t, bouton } from './commun.js';
import { mesurer, distance, cap, destination, cardinal, suiteAngle, autoriserBoussole, ecouterCap } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { langueActive } from '../noyau/langue.js';
import { svg } from '../noyau/dom.js';

const cible = (m, e) => { const d = m.depart || e.position; return d ? destination(d, +m.angle || 0, +m.distance || 40) : null; };
const ROSE = '<circle cx="100" cy="100" r="94" fill="var(--surface)" stroke="var(--trait)" stroke-width="3"/><g id="rose"><path d="M100 14l11 28H89z" fill="var(--ko)"/><path d="M100 186l11-28H89z" fill="var(--doux)"/><g fill="var(--texte)" font-size="22" font-weight="700" text-anchor="middle"><text x="100" y="66">N</text><text x="100" y="150">S</text><text x="146" y="108">E</text><text x="54" y="108">O</text></g></g>';

export default {
  defaut: () => ({ depart: null, distance: 40, angle: 45, tolerance: 12, donnerAngle: true }),

  jouer(zone, m, ctx) {
    const but = cible(m, ctx.etape), a = +m.angle || 0, d = +m.distance || 40;
    const phrase = h('p', { class: 'cap-phrase' }, t('Marchez {d} m vers {c}', { d, c: cardinal(a, langueActive()) }), m.donnerAngle !== false && h('small', ` (${Math.round(a)}°)`));
    const rose = svg('0 0 200 200', ROSE, { class: 'boussole', role: 'img', 'aria-label': t('Boussole') });
    const etat = h('p', { class: 'aide', role: 'status' });
    let arret = null, vu = false, aiguille = null;
    const allumer = bouton(t('Activer la boussole'), { icone: 'compass', classe: 'secondaire', onclick: async () => {
      if (!(await autoriserBoussole())) { etat.textContent = t('Pas de boussole sur cet appareil : repérez le nord avec le soleil ou un plan.'); allumer.hidden = true; return; }
      allumer.hidden = true;
      arret = ecouterCap((c) => { vu = true; aiguille = suiteAngle(aiguille, -c); rose.querySelector('#rose').style.transform = `rotate(${aiguille}deg)`; });
      setTimeout(() => { if (!vu) etat.textContent = t('La boussole ne répond pas : repérez le nord avec le soleil ou un plan.'); }, 2500);
    } });
    const ici = bouton(t('J’y suis'), { icone: 'flag', classe: 'grand', onclick: async () => {
      ici.disabled = true;
      etat.textContent = t('Je cherche votre position…');
      try {
        const f = await mesurer({ surProgres: (p) => { etat.textContent = t('Précision : {n} m', { n: Math.round(p.precision) }); } }), e = distance(f, but);
        etat.textContent = '';
        if (e <= (m.tolerance || 12) + Math.min(20, Math.max(0, f.precision - 4))) return ctx.juste({ detail: t('À {n} m du but', { n: Math.round(e) }) });
        if (f.precision > 60) return ctx.dire(t('Le GPS est trop imprécis ici ({n} m). Éloignez-vous des murs et recommencez.', { n: Math.round(f.precision) }));
        ctx.faux({ message: t('Le but est encore à {d} m, vers {c}.', { d: Math.round(e), c: cardinal(cap(f, but), langueActive()) }) });
      } catch (x) {
        etat.textContent = expliquerPosition(x);
      } finally {
        ici.disabled = false;
      }
    } });
    zone.append(phrase, h('div', { class: 'cap-rose' }, rose), h('div', { class: 'pile' }, allumer, ici), etat);
    return () => arret?.();
  },

  regler: (m, o) => [
    o.position('Le point de départ', 'depart', { aide: 'Vide : la position de l’étape' }),
    h('div', { class: 'deux-col' }, o.nombre('Distance', 'distance', { min: 10, max: 2000, unite: 'm' }), o.nombre('Direction', 'angle', { min: 0, max: 359, unite: '°', aide: '0 = nord, 90 = est, 180 = sud' })),
    o.nombre('Tolérance', 'tolerance', { min: 5, max: 100, unite: 'm' }),
    o.coche('Donner l’angle en degrés', 'donnerAngle'),
  ],
  verifier: (m, e) => [...(m.depart || e?.position ? [] : ['le point de départ du cap n’est pas placé']), ...((+m.distance || 0) < 25 ? ['à moins de 25 m, le GPS ne sait pas vérifier une distance'] : [])],
  solution: (m, e) => { const c = cible(m, e || {}); return `${m.distance} m vers ${cardinal(+m.angle || 0)}${c ? ` (${c.lat.toFixed(5)}, ${c.lon.toFixed(5)})` : ''}`; },
};
