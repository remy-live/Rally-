/* Répétition et démo : une position simulée, qu'on promène sur la carte. */
import { h, icone, bouton } from '../noyau/dom.js';
import { simuler, simulation, distance, activerSimulation } from '../noyau/position.js';
import { cadreAuto } from './plan.js';
import { carteMarche } from './marche.js';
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

export function panneauSimulation(jeu) {
  const { P } = jeu, etapes = P.etapes.map((e, i) => ({ e, n: i + 1 })).filter((x) => x.e.position);
  let ouvert = true, marche = null;
  const corps = h('div', { class: 'simu-corps' }), dist = h('span', { role: 'status' }), panne = h('p', { class: 'aide', hidden: true }, t('La carte en ligne ne répond pas : vous marchez sur un plan simplifié.'));
  const cible = () => { const e = P.etapes.find((x) => x.id === jeu.partie?.courante), c = e?.repondre[0]?.type === 'chaud' && e.repondre[0].cible; return c || e?.position ? { id: e.id, p: c || e.position, rayon: (c ? e.repondre[0].rayon : e.position.rayon) || 20 } : null; };
  const dire = () => { const c = cible(), s = simulation(), d = c && s ? distance(s, c.p) : null; const x = d == null ? '' : d <= c.rayon ? t('Vous y êtes !') : t('à {d} de l’étape', { d: distanceTexte(d) }); if (dist.textContent !== x) dist.textContent = x; };
  const montrer = () => { const c = cible(); marche?.montrer(etapes.map(({ e, n }) => ({ id: e.id, n, p: c?.id === e.id ? c.p : e.position, rayon: c?.id === e.id ? c.rayon : e.position.rayon, fait: !!jeu.partie && jeu.finie(e.id), ici: c?.id === e.id }))); dire(); };
  if (!etapes.length) corps.append(h('p', { class: 'aide' }, t('Ce rallye n’utilise pas la position.')));
  else {
    const image = P.plan && jeu.media(P.plan.media);
    marche = carteMarche({ depart: simulation(), plan: image && { ...P.plan, image }, surPas: dire, surPanne: () => { panne.hidden = !!image; }, surCarte: () => { panne.hidden = true; if (!planCouvre(P)) photographier(jeu); } });
    corps.append(marche.el, panne, h('div', { class: 'rang bout' }, dist, bouton(t('Aller à l’étape'), { icone: 'footprints', classe: 'petit', onclick: () => { const c = cible(); if (c) marche.aller(c.p, 2600); } })));
    // Le guide occupe tout l'écran : les flèches l'accompagnent
    addEventListener('rallye-guide', (e) => { if (el.isConnected) { e.detail.classList.add('simulee'); e.detail.querySelector('.plein-pied')?.prepend(marche.croix()); } });
  }
  const el = h('section', { class: 'simu' }, h('button', { type: 'button', class: 'simu-tete', 'aria-expanded': 'true', onclick: () => { ouvert = !ouvert; el.classList.toggle('ferme', !ouvert); el.firstChild.setAttribute('aria-expanded', String(ouvert)); } }, icone('footprints', 18), h('b', t('Position simulée')), h('small', t('au doigt ou aux flèches')), icone('chevron-down', 18, 'simu-chevron')), corps);
  el.actualiser = montrer;
  montrer();
  return el;
}
const planCouvre = ({ plan: c, etapes }) => !!c && etapes.every((e) => !e.position || (e.position.lat < c.nord && e.position.lat > c.sud && e.position.lon > c.ouest && e.position.lon < c.est));
/* L'onglet Plan montre ce que les joueurs auront : la photo de la carte, prise d'habitude à la publication */
async function photographier(jeu) {
  try {
    const { photographierPlan } = await import('../atelier/carte.js'), p = await photographierPlan({ P: jeu.P });
    if (!p) return;
    const { octets, ...cadre } = p;
    jeu.medias['plan-essai'] = URL.createObjectURL(new Blob([octets], { type: 'image/jpeg' }));
    jeu.P.plan = { media: 'plan-essai', ...cadre };
  } catch (e) { console.warn('Plan', e); }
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
