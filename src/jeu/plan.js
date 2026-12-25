/* Le plan : l'image fabriquée par l'Atelier (elle marche sans réseau), ou à défaut un tracé simple, avec les étapes et la position de l'équipe. */
import { h, svg, icone, bouton } from '../noyau/dom.js';
import { t } from '../noyau/langue.js';
import { surPlan, mesurer, distance, simulation } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { zoomable } from '../noyau/zoom.js';
import { distanceTexte } from '../noyau/texte.js';

/* Étapes montrées : celles déjà vues et la prochaine, sauf si trouver l'endroit fait partie du jeu */
export function etapesDuPlan(jeu) {
  const { P, partie } = jeu, libre = P.options.ordre === 'libre';
  return P.etapes.map((e, i) => ({ e, n: i + 1 })).filter(({ e }) => {
    if (!e.position) return false;
    if (jeu.finie(e.id)) return true;
    if (e.secrete && partie.courante !== e.id) return false;
    if (e.guidage === 'aucun' || jeu.chercheur(e)) return jeu.partie.etapes[e.id]?.etat === 'epreuve' && !jeu.chercheur(e);
    return libre || partie.courante === e.id;
  }).map(({ e, n }) => ({ e, n: jeu.rang(e.id) || n }));
}
const marge = 0.0006;
export function cadreAuto(points) {
  const la = points.map((p) => p.lat), lo = points.map((p) => p.lon), mla = Math.max(marge, (Math.max(...la) - Math.min(...la)) * 0.22), mlo = Math.max(marge * 1.5, (Math.max(...lo) - Math.min(...lo)) * 0.22);
  let c = { nord: Math.max(...la) + mla, sud: Math.min(...la) - mla, ouest: Math.min(...lo) - mlo, est: Math.max(...lo) + mlo };
  // Des proportions raisonnables, même si les étapes sont alignées
  const kx = Math.cos((c.nord * Math.PI) / 180), l = (c.est - c.ouest) * kx, ha = c.nord - c.sud;
  if (l < ha * 0.8) { const d = (ha * 0.8 - l) / kx / 2; c = { ...c, ouest: c.ouest - d, est: c.est + d }; } else if (ha < l * 0.7) { const d = (l * 0.7 - ha) / 2; c = { ...c, nord: c.nord + d, sud: c.sud - d }; }
  return c;
}

/* marque : agrandir les numéros (impression) */
export function planDe(jeu, { surAppui, hauteur, marque = 1 } = {}) {
  const { P } = jeu, l = etapesDuPlan(jeu), rv = P.options.rendezVous?.position;
  const tous = [...P.etapes.map((e) => e.position), rv, jeu.demoPosition].filter(Boolean);
  if (!tous.length) return null;
  const fond = P.plan && jeu.media(P.plan.media), cadre = fond ? P.plan : cadreAuto(tous);
  const ratio = fond && P.plan.l ? P.plan.l / P.plan.h : ((cadre.est - cadre.ouest) * Math.cos((cadre.nord * Math.PI) / 180)) / (cadre.nord - cadre.sud);
  const R = 1000, H = Math.round(R / ratio), xy = (p) => { const q = surPlan(cadre, p); return [q.x * R, q.y * H]; };
  let d = '';
  const suite = jeu.ordrePlan(l.map((x) => x.e));
  suite.forEach((e, i) => {
    if (!i) return;
    const [x1, y1] = xy(suite[i - 1].position), [x2, y2] = xy(e.position), L = Math.hypot(x2 - x1, y2 - y1) || 1, r = 27;
    if (L > 2 * r) d += `<path d="M${x1 + ((x2 - x1) * r) / L} ${y1 + ((y2 - y1) * r) / L}L${x2 - ((x2 - x1) * r) / L} ${y2 - ((y2 - y1) * r) / L}"/>`;
  });
  const dessin = svg(`0 0 ${R} ${H}`, `<g fill="none" stroke="#8e1f74" stroke-width="5" opacity=".75">${d}</g><g class="etapes"></g><g class="moi"></g>`, { class: 'plan-dessus' });
  const couche = dessin.querySelector('.etapes'), moi = dessin.querySelector('.moi');
  if (rv) { const [x, y] = xy(rv); couche.append(...svg('0 0 1 1', `<g transform="translate(${x} ${y}) scale(${marque})"><path d="M0-26 24 18H-24z" fill="#fff" fill-opacity=".85" stroke="#8e1f74" stroke-width="6" stroke-linejoin="round"/></g>`).children); }
  for (const { e, n } of l) {
    const [x, y] = xy(e.position), fait = jeu.finie(e.id), ici = jeu.partie.courante === e.id;
    const g = svg('0 0 1 1', `<g transform="translate(${x} ${y}) scale(${marque})" class="point ${fait ? 'fait' : ''} ${ici ? 'ici' : ''}" ${surAppui ? 'tabindex="0" role="button"' : ''}><circle r="26" fill="${fait ? '#8e1f74' : '#fff'}" fill-opacity="${fait ? 1 : 0.88}" stroke="#8e1f74" stroke-width="6"/><text y="11" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="32" fill="${fait ? '#fff' : '#8e1f74'}">${+n}</text></g>`).firstElementChild;
    if (surAppui) g.addEventListener('click', () => surAppui(e));
    couche.append(g);
  }
  const placer = (p) => {
    if (!p) return;
    const [x, y] = xy(p), dehors = x < 0 || y < 0 || x > R || y > H;
    moi.innerHTML = dehors ? '' : `<circle cx="${x}" cy="${y}" r="${Math.max(16, ((p.precision || 0) / Math.max(1, distance({ lat: cadre.nord, lon: cadre.ouest }, { lat: cadre.nord, lon: cadre.est }))) * R)}" fill="#1e78d6" fill-opacity=".18"/><circle cx="${x}" cy="${y}" r="13" fill="#1e78d6" stroke="#fff" stroke-width="5"/>`;
    return !dehors;
  };
  const feuille = h('div', { class: `plan-feuille ${fond ? '' : 'vide'}`, style: { aspectRatio: String(ratio) } }, fond && h('img', { src: fond, alt: t('Plan du rallye'), draggable: 'false' }), dessin);
  const z = zoomable(feuille, { max: 5, classe: 'plan' });
  if (hauteur) z.style.height = hauteur; else z.style.aspectRatio = String(Math.max(0.72, Math.min(1.5, ratio)));
  placer(simulation() || jeu.dernierePosition);
  const largeurM = distance({ lat: (cadre.nord + cadre.sud) / 2, lon: cadre.ouest }, { lat: (cadre.nord + cadre.sud) / 2, lon: cadre.est }), pas = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((x) => x >= largeurM / 6) || 20000;
  return { el: z, placer, echelle: h('div', { class: 'plan-echelle' }, h('i', { style: { width: `${(pas / largeurM) * 100}%` } }), h('span', distanceTexte(pas))), xyDe: (fx, fy) => ({ lon: cadre.ouest + fx * (cadre.est - cadre.ouest), lat: latDe(cadre, fy) }), feuille, dessin };
}
const my = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const latDe = (c, fy) => ((2 * Math.atan(Math.exp(my(c.nord) - fy * (my(c.nord) - my(c.sud)))) - Math.PI / 2) * 180) / Math.PI;

/* L'onglet Plan */
export function ongletPlan(jeu, zone) {
  const p = planDe(jeu);
  if (!p) { zone.append(h('div', { class: 'vide' }, icone('map', 40), h('p', t('Ce rallye n’a pas de plan : tout se joue avec les consignes.')))); return; }
  const etat = h('p', { class: 'aide', role: 'status' });
  const b = bouton(t('Où suis-je ?'), { icone: 'focus', classe: 'secondaire', onclick: async () => {
    b.disabled = true;
    etat.textContent = t('Je cherche votre position…');
    try {
      const f = await mesurer({ duree: 7000, surProgres: p.placer });
      jeu.dernierePosition = f;
      etat.textContent = p.placer(f) ? t('Vous êtes au point bleu, à {n} m près.', { n: Math.round(f.precision) }) : t('Vous êtes en dehors du plan.');
    } catch (e) { etat.textContent = expliquerPosition(e); } finally { b.disabled = false; }
  } });
  zone.append(p.el, p.echelle, h('p', { class: 'aide' }, jeu.P.options.ordre === 'libre' ? t('Toutes les étapes, à faire dans l’ordre que vous voulez.') : t('Les étapes déjà faites, et la prochaine si elle n’est pas à deviner.')), b, etat);
  const c = jeu.P.etapes.find((e) => e.id === jeu.partie.courante);
  if (c?.position && c.guidage === 'fleche' && !jeu.chercheur(c) && !jeu.finie(c.id)) zone.append(h('a', { class: 'btn discret', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${c.position.lat},${c.position.lon}` }, icone('external-link', 20), h('span', t('Itinéraire dans Google Maps'))));
}
