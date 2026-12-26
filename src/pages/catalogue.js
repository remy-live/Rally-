/* Le catalogue des rallyes publics : une carte, une liste, et on joue. */
import { h, $, icone, bouton, message, surveillerErreurs } from '../noyau/dom.js';
import { adressesDepot, racine, lienJouer, lireFragment } from '../noyau/liens.js';
import { logo } from '../noyau/dessins.js';
import { normaliser, distanceTexte } from '../noyau/texte.js';
import { distance, mesurer } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { garderHorsLigne } from '../noyau/version.js';
import { t, tn, choisirLangue, langueActive } from '../noyau/langue.js';
import { local } from '../noyau/stockage.js';
import { creerCarte } from '../atelier/carte.js';
import { chargerCarte } from '../noyau/carte.js';
import config from '../../config.js';

surveillerErreurs();
garderHorsLigne();
const page = $('#app');
let rallyes = [], ici = null, filtre = '', poussette = false, anglais = false;

async function chargerListe() {
  const l = await Promise.all(adressesDepot(config.depotParcours, 'parcours/catalogue.json').map((u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
  // Deux adresses pour la même liste : la plus à jour l'emporte
  const v = (x) => (x?.rallyes || []).reduce((s, r) => s + (+r.v || 1), 0);
  return l.filter(Boolean).sort((a, b) => v(b) - v(a))[0]?.rallyes || (l.every((x) => !x) ? null : []);
}
const titreDe = (r) => (langueActive() === 'en' && r.en?.titre) || r.titre;
const imageDe = (r) => adressesDepot(r.d || config.depotParcours, `parcours/${r.id}.jpg`)[1];

function visibles() {
  const q = normaliser(filtre);
  return rallyes.filter((r) => (!q || normaliser([r.titre, r.lieu, r.resume, r.auteur, r.en?.titre, r.en?.resume].join(' ')).includes(q)) && (!poussette || r.poussette) && (!anglais || r.langues?.includes('en'))).map((r) => ({ ...r, dist: ici && r.lat ? distance(ici, r) : null })).sort((a, b) => (a.dist ?? 1e12) - (b.dist ?? 1e12));
}
function carteRallye(r) {
  const en = langueActive() === 'en', x = { ...r, ...(en ? r.en : null) };
  const im = r.image ? h('img', { src: imageDe(r), alt: '', loading: 'lazy', onerror: (e) => e.target.replaceWith(h('div', { class: 'sans-image' }, logo(60))) }) : h('div', { class: 'sans-image' }, logo(60));
  return h('li', { id: `r-${r.id}` }, im, h('div', { class: 'rallye-corps' }, h('h2', x.titre), h('p', { class: 'lieu' }, icone('map-pin', 18), r.lieu, r.dist != null && h('span', { class: 'pastille' }, distanceTexte(r.dist))), x.resume && h('p', x.resume),
    h('ul', { class: 'faits' }, [tn(r.etapes, '{n} étape', '{n} étapes'), r.duree, r.distance, r.difficulte && t(r.difficulte), x.age, r.poussette && t('Poussette'), r.langues?.includes('en') && !en && 'English'].filter(Boolean).map((f) => h('li', f))),
    r.controle && h('p', { class: 'aide' }, t('Vérifié sur place le {d}', { d: new Date(r.controle).toLocaleDateString(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) })),
    h('a', { class: 'btn', href: lienJouer({ id: r.id, cle: r.k, depot: r.d }, en && r.langues?.includes('en') ? { l: 'en' } : {}) }, icone('play', 20), h('span', t('Jouer')))));
}
let carte = null, reperes = [];
async function dessinerCarte(zone) {
  const l = visibles().filter((r) => r.lat);
  if (!l.length) { zone.hidden = true; return; }
  zone.hidden = false;
  const L = await chargerCarte();
  carte ||= await creerCarte($('.carte-fond', zone));
  reperes.forEach((x) => x.remove());
  reperes = l.map((r) => { const b = h('button', { type: 'button', class: 'repere-rallye', title: titreDe(r), 'aria-label': titreDe(r), onclick: () => { const li = $(`#r-${CSS.escape(r.id)}`); document.querySelectorAll('.vise').forEach((x) => x.classList.remove('vise')); li?.classList.add('vise'); li?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, logo(40)); return new L.Marker({ element: b, anchor: 'bottom' }).setLngLat([r.lon, r.lat]).addTo(carte); });
  const b = new L.LngLatBounds();
  l.forEach((r) => b.extend([r.lon, r.lat]));
  carte.fitBounds(b, { padding: 60, maxZoom: 13, duration: 0 });
}
function dessiner() {
  const l = visibles(), ul = $('.rallyes');
  ul.replaceChildren(...l.map(carteRallye));
  $('.rien').hidden = l.length > 0;
  dessinerCarte($('.carte-zone')).catch(() => { $('.carte-zone').hidden = true; });
}
async function demarrer() {
  const l0 = lireFragment().l || local.lire('langue') || (/^fr/i.test(navigator.language) ? 'fr' : 'en');
  await choisirLangue(l0);
  document.title = `${t('À jouer librement')} · ${config.nom}`;
  const autre = langueActive() === 'en' ? ['fr', 'Français'] : ['en', 'English'];
  page.replaceChildren(h('header', { class: 'barre' }, h('a', { class: 'marque', href: racine() }, logo(34), config.nom), h('button', { type: 'button', class: 'btn discret petit', onclick: () => { local.ecrire('langue', autre[0]); if (location.hash) history.replaceState(null, '', location.pathname); demarrer(); } }, h('span', autre[1])), h('a', { class: 'btn secondaire petit', href: 'atelier.html' }, icone('pencil', 18), h('span', t('Créer le mien')))), h('main', { class: 'catalogue' }, h('h1', t('À jouer librement')), h('div', { class: 'chargement' })));
  const l = await chargerListe();
  const m = $('.catalogue');
  carte = null;
  if (!l || !l.length) {
    m.replaceChildren(h('h1', t('À jouer librement')), h('div', { class: 'vide' }, logo(80), h('h2', l ? t('Le premier rallye public arrive bientôt') : t('Le catalogue est vide pour l’instant')), h('p', t('En attendant, essayez la démonstration sans sortir de chez vous, ou créez votre propre rallye.')), h('div', { class: 'rang centre' }, h('a', { class: 'btn', href: `${racine()}#demo=1` }, icone('play', 20), h('span', t('La démonstration'))), h('a', { class: 'btn secondaire', href: 'atelier.html' }, icone('pencil', 20), h('span', t('L’Atelier'))))));
    return;
  }
  rallyes = l;
  const bascule = (texte, ico, lire, mettre) => { const b = bouton(texte, { icone: ico, classe: 'secondaire petit', onclick: () => { mettre(!lire()); b.setAttribute('aria-pressed', String(lire())); dessiner(); } }); b.setAttribute('aria-pressed', String(lire())); return b; };
  const pres = bouton(t('Près de moi'), { icone: 'focus', classe: 'secondaire petit', onclick: async () => { pres.disabled = true; try { ici = await mesurer({ duree: 5000, bonne: 100 }); pres.setAttribute('aria-pressed', 'true'); dessiner(); } catch (e) { message(expliquerPosition(e), { type: 'erreur', duree: 6000 }); } finally { pres.disabled = false; } } });
  pres.setAttribute('aria-pressed', String(!!ici));
  m.replaceChildren(h('h1', t('À jouer librement')), h('div', { class: 'filtres' }, h('input', { class: 'champ', type: 'search', value: filtre, placeholder: t('Une ville, un thème…'), 'aria-label': t('Chercher'), oninput: (e) => { filtre = e.target.value; dessiner(); } }), pres, bascule(t('Poussette'), 'user', () => poussette, (v) => { poussette = v; }), l.some((r) => r.langues?.includes('en')) ? bascule(langueActive() === 'en' ? 'In English' : 'English', 'languages', () => anglais, (v) => { anglais = v; }) : ''),
    h('div', { class: 'carte-zone' }, h('div', { class: 'carte-fond' })), h('ul', { class: 'rallyes' }), h('p', { class: 'rien vide', hidden: true }, t('Aucun rallye ne correspond.')));
  dessiner();
}
demarrer();
