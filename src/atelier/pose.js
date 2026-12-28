/* Dessiner son parcours : on touche la carte, chaque endroit devient une étape, et le chemin à pied suit tout seul. */
import { h, icone, bouton, message, menu, dialogue, differer } from '../noyau/dom.js';
import { distanceTexte } from '../noyau/texte.js';
import { distance } from '../noyau/position.js';
import { marche, dureePrevue, encoder, simplifier, pointsDe, surTrace } from '../noyau/trace.js';
import { cheminsEntre } from '../services/chemins.js';
import { pointsARelier } from './trace.js';
import { remplir } from './remplir.js';
import { aVille } from './composer.js';

/* ---------- Un tracé « auto » suit les étapes : on les déplace, il se refait ---------- */
const connus = new Map();
let muet = 0; // le service ne répond pas : des lignes droites pendant une minute, sans insister
const cle = (a, b) => [a, b].map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join('>');
async function troncon(a, b) {
  const k = cle(a, b);
  if (connus.has(k)) return connus.get(k);
  if (Date.now() < muet) return [a, b];
  try { const [l] = await cheminsEntre([a, b]); connus.set(k, l); return l; } catch (e) { console.warn(e); muet = Date.now() + 60000; message('Le service d’itinéraires ne répond pas : lignes droites pour l’instant.', { duree: 4500 }); return [a, b]; }
}
const signature = (P) => pointsARelier(P).map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join('|');
/* Une étape qui attend sa place : elle s'ouvre avec la position, et n'en a pas */
export const sansPlace = (e) => !e.position && e.deblocage.position && !e.deblocage.qr && !e.deblocage.mot && !['lieu', 'chaud', 'cap'].includes(e.repondre[0]?.type);
export const enAuto = (P) => P.trace?.origine === 'auto';
/* Le tracé passe-t-il encore par toutes les étapes ? */
export const traceAJour = (P) => { const l = pointsDe(P.trace), p = pointsARelier(P); return p.length < 2 ? !l.length : l.length > 1 && p.every((x) => surTrace(l, x).ecart < 45); };
export async function accorderTrace(projet, { continuer = () => true } = {}) {
  const pts = pointsARelier(projet.P), l = [];
  for (let i = 1; i < pts.length; i++) { l.push(await troncon(pts[i - 1], pts[i])); if (!continuer()) return false; }
  projet.noter((P) => { P.trace = l.length ? { l: l.map((x) => encoder(simplifier(x, 3))), origine: 'auto', montrer: P.trace?.montrer ?? P.reglage === 'balade' } : null; });
  return true;
}

/* ---------- L'outil sur la carte ---------- */
export function outilPose(A, { carte, zone, surMode, chercherMoi }) {
  const { projet } = A;
  let mode = false, tour = 0, faite = signature(projet.P), enCalcul = false;
  const pastille = h('button', { type: 'button', class: 'btn pose-pastille', onclick: () => editer(true) }, icone('map-pin-plus', 20), h('span', 'Ajouter des étapes'));
  const etat = h('p', { role: 'status' }), annuler = bouton('', { icone: 'undo-2', classe: 'rond petit secondaire', titre: 'Annuler', onclick: () => projet.annuler() });
  const fini = bouton('Terminé', { icone: 'check', classe: 'petit', onclick: () => terminer() });
  const barre = h('div', { class: 'trace-barre pose-barre', hidden: true }, etat, h('div', { class: 'rang' }, annuler, fini));
  zone.append(pastille, barre);

  const relier = differer(async () => {
    const moi = ++tour;
    enCalcul = true;
    dire();
    if (await accorderTrace(projet, { continuer: () => moi === tour })) { enCalcul = false; A.retracer?.(); dire(); }
  }, 250);
  function dire() {
    const P = projet.P, n = P.etapes.filter((e) => e.position).length, M = marche(P);
    annuler.hidden = !n || !projet.peutAnnuler();
    fini.hidden = !P.etapes.length;
    const attend = n || carte.getZoom() >= 13 ? P.etapes.find(sansPlace) : null;
    if (attend) return etat.replaceChildren(h('b', `Où est l’étape ${P.etapes.indexOf(attend) + 1} ? `), attend.nom ? `« ${attend.nom} » : touchez` : 'Touchez', ' son endroit sur la carte.');
    if (!n && carte.getZoom() < 13) return etat.replaceChildren(h('b', 'D’abord, votre coin. '), 'Cherchez la ville en haut, ou ', h('button', { type: 'button', class: 'lien', onclick: () => chercherMoi() }, 'allez où vous êtes'), '.');
    if (!n) return etat.replaceChildren(h('b', 'Touchez la carte'), ' là où commence le parcours.');
    if (n === 1) return etat.replaceChildren(h('b', '1 étape. '), 'Touchez l’endroit suivant.');
    return etat.replaceChildren(h('b', `${n} étapes · ${distanceTexte(M.distance)} · ${dureePrevue(P)}`), ...(enCalcul ? [h('br'), 'Je cherche le chemin…'] : n < 4 ? [h('br'), 'Continuez. Un repère se glisse pour le déplacer.'] : []));
  }
  /* Appelé quand la carte change : le tracé suit, s'il est à nous */
  function dessiner() {
    const P = projet.P, s = signature(P);
    if (s !== faite && (enAuto(P) || (mode && !P.trace))) { faite = s; relier(); } else if (s !== faite && P.trace) {
      // Un tracé fait à la main ou en marchant : on n'y touche pas sans demander
      faite = s;
      if (!traceAJour(P)) message('Le tracé ne passe plus par toutes les étapes.', { action: 'Le refaire', surAction: relier, duree: 7000 });
    }
    dire();
  }
  function toucher(p, etape = null) {
    if (!mode) return false;
    if (etape) {
      const n = projet.P.etapes.indexOf(etape) + 1;
      menu(etape.nom || `Étape ${n}`, [
        { icone: 'pencil', texte: 'Ouvrir sa fiche', faire: () => { editer(false); A.ouvrirEtape(etape.id); } },
        n > 1 && { icone: 'chevron-up', texte: `La faire avant l’étape ${n - 1}`, faire: () => { projet.changer((P) => P.etapes.splice(n - 2, 0, P.etapes.splice(n - 1, 1)[0])); A.dessiner(); } },
        n < projet.P.etapes.length && { icone: 'chevron-down', texte: `La faire après l’étape ${n + 1}`, faire: () => { projet.changer((P) => P.etapes.splice(n, 0, P.etapes.splice(n - 1, 1)[0])); A.dessiner(); } },
        { icone: 'trash-2', texte: 'L’enlever', danger: true, faire: () => A.enleverEtape(etape.id) },
      ].filter(Boolean));
      return true;
    }
    // Vue de trop loin, une étape tomberait n'importe où : on s'approche d'abord
    if (carte.getZoom() < 13.5) { carte.easeTo({ center: [p.lon, p.lat], zoom: Math.min(15.5, carte.getZoom() + 4) }); return true; }
    const proche = projet.P.etapes.find((e) => e.position && distance(e.position, p) < 12);
    if (proche) return toucher(p, proche);
    A.poserEtape({ lat: p.lat, lon: p.lon }, {}, projet.P.etapes.find(sansPlace)?.id);
    return true;
  }
  function editer(oui) {
    if (oui === mode) return;
    mode = oui;
    barre.hidden = !oui;
    pastille.hidden = oui;
    zone.classList.toggle('en-pose', oui);
    A.surPose(oui);
    surMode?.(oui);
    if (oui) { faite = projet.P.trace ? signature(projet.P) : ''; if (projet.P.etapes.length) A.cadrerCarte?.(); }
    dessiner();
  }
  /* « Terminé » : ce que verront les joueurs, et ce qu'on fait à chaque étape */
  async function terminer() {
    editer(false);
    const P = projet.P, vides = P.etapes.filter((e) => !e.repondre.length && !e.question.trim());
    if (P.etapes.length && vides.length) await suite(A, vides.length);
    A.versEtapes();
  }
  carte.on('zoomend', () => mode && dire());
  dire();
  return { dessiner, toucher, editer, get mode() { return mode; } };
}

const VOIR = { chemin: ['Le chemin à suivre', 'Une balade ou un rallye photo'], etape: ['L’étape suivante', 'À eux de choisir leur chemin'], distance: ['Seulement la distance', 'Une chasse au trésor : ils cherchent'] };
const FAIRE = { enigmes: ['Des énigmes proposées', 'Choisies d’après l’endroit, à changer si elles ne vous plaisent pas'], photo: ['Une photo à faire', 'Un défi différent à chaque fois'], moi: ['Je m’en occupe', 'Étape par étape'] };
async function suite(A, vides) {
  const { projet } = A, P = projet.P, M = marche(P), V = { voir: P.trace ? (P.reglage === 'balade' ? 'chemin' : 'etape') : 'etape', faire: 'enigmes' };
  const choix = (nom, k, options) => h('fieldset', { class: 'grands-choix' }, h('legend', nom), Object.entries(options).filter(([v]) => v !== 'chemin' || P.trace).map(([v, [t, a]]) => h('label', h('input', { type: 'radio', name: k, value: v, checked: V[k] === v, onchange: () => { V[k] = v; } }), h('span', h('b', t), h('small', a)))));
  // Un titre tout fait, d'après la commune : à changer, mais jamais « Sans titre »
  const villes = P.etapes.map((e) => e.lieu).filter(Boolean), ville = villes.sort((a, b) => villes.filter((x) => x === b).length - villes.filter((x) => x === a).length)[0] || '';
  const nom = h('input', { class: 'champ', id: 'titre-parcours', maxlength: 120, value: P.titre || (ville && villes.length > 1 ? `Rallye ${aVille(ville)}` : ''), placeholder: 'Le titre du rallye' });
  const n = P.etapes.length, r = await dialogue({
    titre: 'Votre parcours est tracé', corps: h('div', { class: 'pile' }, h('p', { class: 'chiffres-parcours' }, h('b', `${n} étape${n > 1 ? 's' : ''}`), n > 1 && h('b', distanceTexte(M.distance)), h('b', `environ ${dureePrevue(P)}`)), h('div', { class: 'bloc' }, h('label', { class: 'etiquette', for: 'titre-parcours' }, 'Son titre'), nom),
      choix('Sur leur carte, les joueurs voient', 'voir', VOIR), choix(vides < n ? `Aux ${vides} étapes encore vides` : 'À chaque étape', 'faire', FAIRE), h('p', { class: 'aide' }, 'Tout se change ensuite, étape par étape.')),
    boutons: [{ texte: 'Continuer', valeur: 'oui' }],
  });
  if (!r) return;
  projet.changer((p) => { p.titre = nom.value.trim(); if (p.trace) p.trace.montrer = V.voir === 'chemin'; p.etapes.forEach((e) => { if (e.position && !e.secrete) e.guidage = V.voir === 'distance' ? 'distance' : 'fleche'; }); });
  if (V.faire !== 'moi') await remplir(A, V.faire, { devine: V.voir === 'distance' });
}
