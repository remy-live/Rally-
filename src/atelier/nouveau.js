/* Par où commencer ? D'abord pour qui, puis comment créer son parcours : sur la carte, en marchant, proposé tout seul, ou sans carte. */
import { h, icone } from '../noyau/dom.js';
import { local } from '../noyau/stockage.js';
import { REGLAGES, nouveauParcours } from '../noyau/format.js';
import { MODELES, fabriquerModele } from './modeles.js';

const POUR = { fete: 'Fête', classe: 'Classe', balade: 'Balade' };
const RESUME = { fete: 'Des équipes, des défis photo, un vote et un podium.', classe: 'Des équipes numérotées, des rôles, des départs décalés.', balade: 'Seul, en famille ou pour des visiteurs, à toute heure.' };
export const FACONS = {
  carte: { icone: 'map-pin-plus', nom: 'Je dessine mon parcours sur la carte', aide: 'Touchez les endroits l’un après l’autre : le chemin se trace tout seul' },
  terrain: { icone: 'footprints', nom: 'Je le crée en marchant', aide: 'Photographiez les lieux : chaque photo devient une étape, à sa place' },
  proposer: { icone: 'wand-sparkles', nom: 'On me propose un parcours', aide: 'Un lieu, une durée : les étapes, le chemin et les énigmes arrivent ensemble' },
  sanscarte: { icone: 'scan-qr-code', nom: 'Sans carte, avec des QR à trouver', aide: 'À la maison, dans une cour, dans les couloirs' },
};
/* Le parcours de départ : dehors, c'est la position qui ouvre une étape ; sans carte, c'est le QR */
export function preparer(reglage, facon) {
  const P = nouveauParcours(reglage);
  P.options.deblocage = facon === 'sanscarte' ? { position: false, qr: true, mot: reglage === 'classe' } : { position: true, qr: false, mot: false };
  return P;
}
/* creer(parcours, facon) ; proposer() ; avant : ce qu'il faut faire avant (fermer la boîte) */
export function choixCreation({ creer, proposer, avant = () => {} }) {
  let pour = POUR[local.lire('pour')] ? local.lire('pour') : 'balade';
  const resume = h('p', { class: 'aide' }, RESUME[pour]);
  const segments = h('div', { class: 'segments', role: 'radiogroup', 'aria-label': 'C’est pour' }, Object.entries(POUR).map(([k, nom]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === pour), onclick: (e) => { pour = k; local.ecrire('pour', k); resume.textContent = RESUME[k]; [...segments.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } }, icone(REGLAGES[k].icone, 20), h('span', nom))));
  const facon = ([k, f]) => h('button', { type: 'button', class: ['voie', k === 'carte' && 'premiere'], dataset: { voie: k }, onclick: () => { avant(); if (k === 'proposer') proposer(pour); else creer(preparer(pour, k), k); } }, icone(f.icone, 30), h('span', h('b', f.nom), h('small', f.aide)), icone('chevron-right', 22));
  return h('div', { class: 'creation' }, h('section', h('h3', 'C’est pour'), segments, resume),
    h('section', h('h3', 'Mon parcours'), h('div', { class: 'voies' }, Object.entries(FACONS).map(facon))),
    h('section', h('h3', 'Ou partir d’un modèle tout prêt'), h('div', { class: 'reglages' }, Object.entries(MODELES).map(([k, m]) => h('button', { type: 'button', onclick: () => { avant(); creer(fabriquerModele(k), 'modele'); } }, icone(m.icone, 26), h('b', m.nom), h('small', m.aide))))));
}
