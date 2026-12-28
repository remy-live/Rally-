/* Mettre quelque chose à faire dans les étapes encore vides : des énigmes choisies d'après l'endroit, ou un défi photo à chacune. */
import { message } from '../noyau/dom.js';
import { distance } from '../noyau/position.js';
import { autour } from '../services/osm.js';
import { GENRES } from '../../donnees/lieux.js';
import { banqueFournie } from './banque.js';
import { poserEnigme } from './convertir.js';
import { attribuer, hasard } from './composer.js';
import { SOURCES } from './questions-lieu.js';
import { lireArticles, court } from './articles.js';

const PUBLIC = { fete: 'amis', classe: 'classe', balade: 'famille' };
/* Ce qui se joue n'importe où, sans image à charger */
const PARTOUT = ['Énigmes', 'Devinettes', 'Charades', 'Énigmes de maths', 'Défis photo', 'Photos et jeux de mots', 'À inventer', 'À dessiner'];
/* Le lieu connu le plus proche d'une étape : assez près pour que l'énigme parle bien de lui */
export const lieuProche = (p, lieux) => lieux.map((x) => ({ x, d: distance(p, x) })).filter(({ x, d }) => d < Math.max(35, GENRES[x.genre].rayon)).sort((a, b) => a.d - b.d - (a.x.interet - b.x.interet) * 6)[0]?.x || null;

/* Aucune interface ni réseau : etapes à remplir, lieux connus autour. Rend une énigme et un lieu par étape. */
export function choisirEnigmes(etapes, lieux, banque, { publicVise = 'famille', quoi = 'enigmes', graine = 1, deja = [] } = {}) {
  const alea = hasard(graine), pris = new Set(deja), melanger = (l) => l.map((e) => [alea(), e]).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
  if (quoi === 'photo') { const l = melanger(banque.filter((e) => e.cat === 'Défis photo')); return etapes.map((e, i) => ({ jouer: l[i % l.length], lieu: null })); }
  const la = etapes.map((e) => (e.position ? lieuProche(e.position, lieux) : null)), connus = la.map((x, i) => x && { ...x, id: etapes[i].id }).filter(Boolean);
  const idees = new Map(attribuer(connus, banque, { publicVise, graine }).map((x, i) => [connus[i].id, x]));
  idees.forEach((x) => x.jouer && pris.add(x.jouer.q));
  // Ailleurs, on alterne : une question, une photo, une question, une chose à créer
  const reserve = melanger(banque.filter((e) => !e.lieu && !e.img && !e.pi && PARTOUT.includes(e.cat) && (publicVise === 'adultes' || e.n <= 2) && !pris.has(e.q)));
  const sorte = (e) => (e.t === 'photo' ? 'photo' : ['dessin', 'texte', 'legende', 'alphabet'].includes(e.t) ? 'creer' : 'question'), ordre = ['question', 'photo', 'question', 'creer'];
  let k = Math.floor(alea() * 4);
  return etapes.map((e, i) => {
    const x = idees.get(e.id);
    if (x?.jouer) return { ...x, lieu: la[i] };
    const veut = ordre[k++ % 4], j = Math.max(0, reserve.findIndex((r) => sorte(r) === veut));
    return { aller: null, jouer: reserve.splice(j, 1)[0] || null, observer: x?.observer || [], lieu: la[i] };
  });
}
export async function remplir(A, quoi, { devine = false } = {}) {
  const { projet } = A, vides = projet.P.etapes.filter((e) => !e.repondre.length && !e.question.trim());
  if (!vides.length) return 0;
  const banque = await banqueFournie();
  let lieux = [];
  if (quoi === 'enigmes') {
    const p = vides.map((e) => e.position).filter(Boolean);
    if (p.length) {
      const centre = { lat: p.reduce((s, x) => s + x.lat, 0) / p.length, lon: p.reduce((s, x) => s + x.lon, 0) / p.length }, rayon = Math.min(2500, Math.max(...p.map((x) => distance(centre, x))) + 90);
      const attente = message('Je regarde ce qu’il y a à chaque étape…', { duree: 60000 });
      lieux = await autour(centre, rayon, null).then((r) => r.lieux, () => []);
      await lireArticles([...new Set(vides.map((e) => (e.position ? lieuProche(e.position, lieux) : null)).filter(Boolean))]);
      attente();
    }
  }
  const l = choisirEnigmes(vides, lieux, banque, { publicVise: PUBLIC[projet.P.reglage], quoi, graine: 1 + Math.floor(Math.random() * 9999), deja: projet.P.etapes.map((e) => e.question) });
  projet.changer((P) => l.forEach((x, i) => {
    const e = P.etapes.find((y) => y.id === vides[i].id);
    if (!e || !x.jouer) return;
    poserEnigme(e, x.jouer);
    if (P.reglage !== 'fete') e.repondre.forEach((m) => { if (m.validation === 'vote') m.validation = 'honneur'; });
    if (!x.lieu) return;
    // Le nom d'un vrai lieu vaut mieux que celui de la rue, sauf s'il donne la réponse
    e.genre = x.lieu.genre;
    if (x.jouer.source) { e.averifier = true; e.note = `La question vient de ${SOURCES[x.jouer.source]} : vérifiez que la réponse se trouve bien sur place.`; }
    if (x.lieu.texte && !e.explication) e.explication = `${court(x.lieu.texte, 420)} (Wikipédia)`;
    if (x.jouer.cache) { if (e.nom === A.nomsDeRue.get(e.id)) e.nom = ''; e.nom ||= GENRES[x.lieu.genre].nom; } else if (x.lieu.nom) { if (!e.nom || e.nom === A.nomsDeRue.get(e.id)) e.nom = x.lieu.nom; e.lieu = x.lieu.nom; }
    if (devine && x.aller && !e.aller) e.aller = x.aller.q;
    if (x.observer?.length) e.note = `${e.note ? `${e.note}\n\n` : ''}À demander sur place, si la réponse s’y trouve :\n${x.observer.map((o) => `• ${o.q}`).join('\n')}`;
  }));
  A.dessiner();
  const n = l.filter((x) => x.jouer).length;
  message(`${n} étape${n > 1 ? 's' : ''} remplie${n > 1 ? 's' : ''}. Ouvrez-les : tout se change.`, { type: 'succes', duree: 4500 });
  return n;
}
