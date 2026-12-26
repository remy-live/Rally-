/* Les équipes sur la carte, pour l'organisateur. Les positions ne vivent que dans la mémoire de cette page : rien n'est enregistré. */
import { h, icone } from '../noyau/dom.js';
import { distance } from '../noyau/position.js';
import { distanceTexte, quand } from '../noyau/texte.js';
import { pointsDe } from '../noyau/trace.js';
import { cadreAuto } from '../jeu/plan.js';
import { carteJeu } from '../jeu/carte-jeu.js';
import { COULEURS_EQUIPE } from '../jeu/partie.js';

const VIEUX = 10 * 60000, OUBLI = 45 * 60000;
const sigle = (n) => { const m = String(n || '').replace(/^(les?|la|l’|l'|équipe)\s*/i, '').trim() || '?'; return /^\d+$/.test(m) ? m : m.slice(0, 2).toUpperCase(); };

export function carteEquipes(T, { toucher }) {
  const { P } = T, positions = new Map(), points = [...P.etapes.map((e) => e.position), P.options.rendezVous?.position, ...pointsDe(P.trace)].filter(Boolean);
  let carte = null, liste = null, zone = null, cadree = false;
  const nom = (i) => T.D.equipes[i]?.r.n || positions.get(i)?.n || 'Équipe';
  const fabriquer = () => {
    const c = cadreAuto(points.length ? points : [...positions.values()].map((x) => x.p)), image = P.plan && T.media(P.plan.media);
    carte = carteJeu({ depart: { lat: (c.nord + c.sud) / 2, lon: (c.ouest + c.est) / 2 }, plan: image && { ...P.plan, image }, ecouter: () => () => {}, surEquipe: (i) => toucher(i) });
    carte.regler({ geste: 'bouger' });
    carte.montrer({ trace: pointsDe(P.trace), etapes: P.etapes.map((e, k) => e.position && { id: e.id, nom: e.nom, p: e.position, n: k + 1 }).filter(Boolean) });
    liste = h('ul', { class: 'liste-equipes' });
    zone = h('div', { class: 'carte-equipes' }, carte.el, h('p', { class: 'aide' }, 'Seulement les équipes qui ont accepté, et seulement pendant qu’elles jouent, écran allumé. Rien n’est enregistré : en fermant cette page, vous oubliez tout.'), liste);
  };
  return {
    /* Un point reçu, ou « x » : l'équipe a fini, ou ne veut plus */
    recevoir(m, t) {
      if (m.x) positions.delete(m.i);
      else if (Array.isArray(m.g) && m.g.every(Number.isFinite) && Math.abs(m.g[0]) <= 9e6 && Math.abs(m.g[1]) <= 18e6 && (positions.get(m.i)?.t || 0) <= t) positions.set(m.i, { p: { lat: m.g[0] / 1e5, lon: m.g[1] / 1e5 }, precision: m.g[2] || 0, n: String(m.n || '').slice(0, 40), c: m.c, t });
    },
    oublier: (i) => (i ? positions.delete(i) : positions.clear()),
    get nombre() { return positions.size; },
    dessiner(parent) {
      if (!zone) fabriquer();
      if (zone.parentNode !== parent || parent.children.length > 1) parent.replaceChildren(zone);
      const maintenant = Date.now();
      for (const [i, x] of positions) if (maintenant - x.t > OUBLI || T.D.equipes[i]?.r.z || T.D.equipes[i]?.retiree) positions.delete(i);
      const l = [...positions].sort((a, b) => nom(a[0]).localeCompare(nom(b[0]), 'fr', { numeric: true }));
      carte.montrer({ equipes: l.map(([i, x]) => ({ id: i, nom: nom(i), sigle: sigle(nom(i)), couleur: COULEURS_EQUIPE[x.c]?.[0] || '#526268', p: x.p, vieux: maintenant - x.t > VIEUX })) });
      if (!cadree) { cadree = true; queueMicrotask(() => carte.cadrer([...points, ...l.map(([, x]) => x.p)], false)); }
      const muettes = T.tri().filter((i) => !positions.has(i) && !T.D.equipes[i].r.z);
      liste.replaceChildren(...l.map(([i, x]) => { const e = T.D.equipes[i], etape = e && P.etapes[e.x]; return h('li', h('button', { type: 'button', style: { '--equipe': COULEURS_EQUIPE[x.c]?.[0] || '#526268' }, onclick: () => { carte.cadrer([x.p, ...(etape?.position ? [etape.position] : [])]); } }, h('i'), h('span', h('b', nom(i)), h('small', [etape && `étape ${e.x + 1}${etape.nom ? `, ${etape.nom}` : ''}`, etape?.position && `à ${distanceTexte(distance(x.p, etape.position))}`, `vue ${quand(x.t)}`].filter(Boolean).join(' · '))), icone('focus', 20))); }),
        ...muettes.map((i) => h('li', { class: 'muette' }, h('i'), h('span', h('b', nom(i)), h('small', 'pas sur la carte')))));
      if (!l.length && !muettes.length) liste.append(h('li', { class: 'aide' }, 'Aucune équipe n’a encore envoyé sa position.'));
    },
    fermer() { carte?.fermer(); positions.clear(); },
  };
}
