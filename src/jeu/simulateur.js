/* Répétition et démo : on se déplace sur le plan avec le doigt, sans bouger du canapé. */
import { h, icone, bouton, borner } from '../noyau/dom.js';
import { simuler, simulation, distance, activerSimulation, destination, cap } from '../noyau/position.js';
import { planDe, cadreAuto } from './plan.js';
import { t } from '../noyau/langue.js';
import { distanceTexte } from '../noyau/texte.js';
import { toile, enBlob } from '../noyau/images.js';
import { prendrePhoto } from '../noyau/camera.js';

export function lancerSimulation(jeu) {
  activerSimulation();
  const pts = jeu.P.etapes.map((e) => e.position).filter(Boolean);
  if (!simulation() && pts.length) {
    const c = cadreAuto(pts), d = jeu.P.options.rendezVous?.position || jeu.demoPosition || { lat: c.sud + (c.nord - c.sud) * 0.06, lon: c.ouest + (c.est - c.ouest) * 0.08 };
    simuler({ ...d, precision: 6 });
  }
}
let marche = null;
/* Avancer tout seul jusqu'à un point, en quelques secondes */
export function marcherVers(but, surPas, ms = 2600) {
  clearInterval(marche);
  const a = simulation() || but, total = distance(a, but), angle = cap(a, but), t0 = Date.now();
  return new Promise((ok) => {
    marche = setInterval(() => {
      const k = borner((Date.now() - t0) / ms, 0, 1);
      simuler({ ...(k >= 1 ? { lat: but.lat, lon: but.lon } : destination(a, angle, total * k)), precision: 6, capGps: angle, vitesse: 1.4 });
      surPas?.();
      if (k >= 1) { clearInterval(marche); ok(); }
    }, 90);
  });
}

export function panneauSimulation(jeu) {
  let ouvert = true;
  const corps = h('div', { class: 'simu-corps' }), dist = h('span');
  const cible = () => { const e = jeu.P.etapes.find((x) => x.id === jeu.partie?.courante); return e && (e.repondre[0]?.type === 'chaud' && e.repondre[0].cible ? { nom: e.nom, p: e.repondre[0].cible } : e.position ? { nom: e.nom, p: e.position } : null); };
  const dire = () => { const c = cible(), s = simulation(); dist.textContent = c && s ? t('à {d} de l’étape', { d: distanceTexte(distance(s, c.p)) }) : ''; };
  const dessiner = () => {
    corps.replaceChildren();
    if (!jeu.P.etapes.some((e) => e.position)) return corps.append(h('p', { class: 'aide' }, t('Ce rallye n’utilise pas la position.')));
    const p = planDe({ ...jeu, finie: () => false, chercheur: () => false, partie: jeu.partie || { etapes: {}, courante: null }, P: { ...jeu.P, options: { ...jeu.P.options, ordre: 'libre' }, etapes: jeu.P.etapes.map((e) => ({ ...e, secrete: false, guidage: 'fleche' })) }, rang: (id) => jeu.P.etapes.findIndex((e) => e.id === id) + 1, ordrePlan: () => [] }, { hauteur: '190px' });
    p.feuille.style.width = `min(100%, ${Math.round(190 * (parseFloat(p.feuille.style.aspectRatio) || 1.4))}px)`;
    p.feuille.addEventListener('click', (e) => { const r = p.feuille.getBoundingClientRect(); clearInterval(marche); simuler({ ...p.xyDe((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height), precision: 6 }); p.placer(simulation()); dire(); });
    p.placer(simulation());
    corps.append(p.el, h('div', { class: 'rang bout' }, dist, bouton(t('Aller à l’étape'), { icone: 'footprints', classe: 'petit', onclick: () => { const c = cible(); if (c) marcherVers(c.p, () => { p.placer(simulation()); dire(); }); } })));
    dire();
  };
  const el = h('section', { class: 'simu' }, h('button', { type: 'button', class: 'simu-tete', 'aria-expanded': 'true', onclick: () => { ouvert = !ouvert; el.classList.toggle('ferme', !ouvert); el.firstChild.setAttribute('aria-expanded', String(ouvert)); if (ouvert) dessiner(); } }, icone('footprints', 18), h('b', t('Position simulée')), h('small', t('touchez le plan pour marcher')), icone('chevron-down', 18, 'simu-chevron')), corps);
  el.actualiser = () => { if (ouvert) dessiner(); };
  dessiner();
  return el;
}

/* Avec un appareil photo, on s'en sert ; sans, une image d'essai fait l'affaire */
export async function photoSansCamera(opts) {
  const l = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) || [];
  return l.some((d) => d.kind === 'videoinput') ? prendrePhoto(opts) : photoDEssai(opts.titre);
}
async function photoDEssai(titre) {
  const cv = toile(900, 1200), g = cv.getContext('2d'), h0 = Math.floor(Math.random() * 360), d = g.createLinearGradient(0, 0, 900, 1200);
  d.addColorStop(0, `hsl(${h0} 55% 62%)`); d.addColorStop(1, `hsl(${(h0 + 60) % 360} 55% 38%)`);
  g.fillStyle = d; g.fillRect(0, 0, 900, 1200);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.textAlign = 'center'; g.font = '700 74px "Barlow Condensed", sans-serif'; g.fillText(t('Photo d’essai'), 450, 580);
  g.font = '400 40px Barlow, sans-serif'; g.fillText(String(titre || '').slice(0, 40), 450, 650);
  return { blob: await enBlob(cv, 'image/jpeg', 0.8), l: 900, h: 1200 };
}
