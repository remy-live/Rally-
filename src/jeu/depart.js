/* L'écran de départ : présentation du rallye, équipe, consentement, bouton « Lancer ». */
import { h, icone, bouton, texteRiche, message } from '../noyau/dom.js';
import { t, tn, langueActive } from '../noyau/langue.js';
import { nbFr } from '../noyau/texte.js';
import { boutonLire } from './medias.js';
import { COULEURS_EQUIPE, etapesPrincipales } from './partie.js';
import { REGLAGES } from '../noyau/format.js';
import { logo } from '../noyau/dessins.js';
import { suiviPrevu } from './suivi.js';

const NOMS_EN = ['The Foxes', 'The Owls', 'The Compasses', 'The Gazelles', 'The Pirates', 'The Squirrels', 'The Lynxes', 'The Explorers', 'The Pathfinders', 'The Beavers'];
const NOMS = ['Les Renards', 'Les Hiboux', 'Les Boussoles', 'Les Gazelles', 'Les Pirates', 'Les Écureuils', 'Les Corsaires', 'Les Lynx', 'Les Explorateurs', 'Les Pieds nus', 'Les Éclaireurs', 'Les Castors'];
const hasard = (l) => l[Math.floor(Math.random() * l.length)];

/* Le logo de l'organisateur, ou la balise de Rallye */
export function emblemeDe(jeu, taille) {
  const u = jeu.media(jeu.P.habillage?.logo);
  return u ? h('img', { class: 'logo embleme', src: u, alt: '', style: { height: `${taille}px` } }) : logo(taille);
}
export function ecranDepart(jeu, zone, { frag, lancer }) {
  const { P } = jeu, o = P.options, n = etapesPrincipales(P).length, image = jeu.media(P.image) || null, defi = /^(\d+)~(.*)$/.exec(frag.b || '');
  const infos = [[`flag`, tn(n, '{n} étape', '{n} étapes')], (P.fiche.duree || REGLAGES[P.reglage].duree !== 'libre') && ['clock', P.fiche.duree || t(REGLAGES[P.reglage].duree)], P.fiche.distance && ['footprints', P.fiche.distance], P.quetes.length && ['sparkles', tn(P.quetes.length, '{n} quête', '{n} quêtes')], P.fiche.difficulte && P.fiche.public && ['star', t(P.fiche.difficulte)], P.fiche.age && ['user', P.fiche.age]].filter(Boolean);
  const choix = { nom: '', couleur: Math.floor(Math.random() * 8), numero: Math.min(o.nbEquipes, Math.max(1, +frag.n || 1)), membres: 4 };
  const parNumero = o.equipes === 'numero' || o.ordre === 'rotation', equipes = o.equipes !== 'aucune';

  const nom = h('input', { class: 'champ', maxlength: 24, autocomplete: 'off', placeholder: hasard(langueActive() === 'en' ? NOMS_EN : NOMS), 'aria-label': t('Nom de l’équipe') });
  const couleurs = h('div', { class: 'couleurs', role: 'radiogroup', 'aria-label': t('Couleur') }, COULEURS_EQUIPE.map(([c, x], i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === choix.couleur), 'aria-label': t(x), style: { background: c }, onclick: (e) => { choix.couleur = i; [...couleurs.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } }, icone('check', 20))));
  const numeros = h('div', { class: 'numeros', role: 'radiogroup', 'aria-label': t('Numéro de l’équipe') }, Array.from({ length: o.nbEquipes }, (_, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(frag.n ? i + 1 === choix.numero : false), onclick: (e) => { choix.numero = i + 1; choix.numeroChoisi = true; if (o.equipes === 'numero') choix.couleur = i % COULEURS_EQUIPE.length; [...numeros.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } }, i + 1)));
  if (frag.n) { choix.numeroChoisi = true; if (o.equipes === 'numero') choix.couleur = (choix.numero - 1) % COULEURS_EQUIPE.length; }
  const membres = h('input', { class: 'champ', type: 'number', inputmode: 'numeric', min: 1, max: 8, value: 4, 'aria-label': t('Nombre de joueurs') });

  /* Être vu sur la carte : une vraie question, avec un vrai « non » */
  const suivi = suiviPrevu(jeu), reponses = h('div', { class: 'segments', role: 'radiogroup', 'aria-label': t('Être vus sur la carte de l’organisateur') }, [[true, t('D’accord')], [false, t('Non merci')]].map(([v, x]) => h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', onclick: (e) => { choix.suivi = v; [...reponses.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } }, x)));
  const envoi = o.photos === 'organisateur';
  const infosVie = [envoi ? t('Les photos prises pour les épreuves sont envoyées à l’organisateur{o}.', { o: o.organisateur ? ` (${o.organisateur})` : '' }) : t('Vos photos restent dans ce téléphone.'), suivi ? t('Votre position n’est montrée à l’organisateur que si vous l’acceptez, pendant le jeu seulement. Rien n’est gardé. Le chemin parcouru reste dans ce téléphone.') : P.etapes.some((e) => e.position) && t('Votre position et le chemin parcouru restent dans ce téléphone, et ne sont envoyés à personne.'), o.direct && equipes && t('L’organisateur voit le nom de l’équipe, ses points et l’étape en cours.')].filter(Boolean);

  const go = bouton(t('Lancer le rallye'), { icone: 'flag', classe: 'grand', onclick: () => {
    if (parNumero && equipes && o.nbEquipes > 1 && !choix.numeroChoisi) { message(t('Choisissez le numéro de votre équipe.'), { type: 'erreur' }); numeros.scrollIntoView({ block: 'center' }); return; }
    if (suivi && choix.suivi == null) { message(t('Dites d’abord si l’organisateur peut vous voir sur sa carte.'), { type: 'erreur' }); reponses.scrollIntoView({ block: 'center' }); return; }
    const v = nom.value.trim();
    lancer({ ...choix, nom: !equipes ? '' : o.equipes === 'numero' ? t('Équipe {n}', { n: choix.numero }) : v || nom.placeholder, membres: Math.min(8, Math.max(1, +membres.value || 4)) });
  } });

  zone.append(
    h('div', { class: ['couverture', !image && 'sans'] }, image && h('img', { src: image, alt: '' }), emblemeDe(jeu, 64)),
    h('div', { class: 'depart' },
      h('h1', { class: 'titre-rallye' }, P.titre || t('Rallye sans titre')), P.sousTitre && h('p', { class: 'sous-titre' }, P.sousTitre),
      h('ul', { class: 'infos' }, infos.map(([i, x]) => h('li', icone(i, 18), x))),
      defi && h('p', { class: 'note' }, icone('trophy', 22), defi[2] ? t('Score à battre : {n} points, par {q}.', { n: nbFr(+defi[1]), q: defi[2] }) : t('Score à battre : {n} points.', { n: nbFr(+defi[1]) })),
      P.intro && h('div', { class: 'consigne' }, boutonLire(P.intro), texteRiche(P.intro)),
      equipes && h('section', { class: 'carte equipe' }, h('h2', t('Votre équipe')),
        o.equipes !== 'numero' && [h('label', { class: 'etiquette' }, t('Son nom')), nom, h('p', { class: 'etiquette' }, t('Sa couleur')), couleurs],
        parNumero && o.nbEquipes > 1 && [h('p', { class: 'etiquette' }, t('Son numéro (donné par l’organisateur)')), numeros],
        o.roles && [h('label', { class: 'etiquette' }, t('Combien êtes-vous ?')), membres]),
      suivi && h('section', { class: 'carte suivi' }, h('h2', t('Peut-on vous voir sur la carte ?')), h('p', o.organisateur ? t('{o} peut suivre votre équipe sur sa carte, pour venir vous aider. Seulement pendant le jeu, et vous pourrez arrêter quand vous voudrez.', { o: o.organisateur }) : t('L’organisateur peut suivre votre équipe sur sa carte, pour venir vous aider. Seulement pendant le jeu, et vous pourrez arrêter quand vous voudrez.')), reponses),
      h('details', { class: 'repli vie-privee' }, h('summary', icone('lock', 18), suivi ? t('Ce qui est envoyé, et ce qui reste ici') : envoi ? t('Photos envoyées à l’organisateur, position gardée ici') : t('Rien ne quitte ce téléphone')), h('ul', infosVie.map((x) => h('li', x)))),
      (jeu.brut.traductions?.en || jeu.brut.langue === 'en') && h('button', { type: 'button', class: 'lien', onclick: () => jeu.changerLangue(langueActive() === 'en' ? 'fr' : 'en') }, icone('languages', 18), langueActive() === 'en' ? ' Jouer en français' : ' Play in English'),
      (jeu.demo || jeu.discret) && h('p', { class: 'note' }, icone('footprints', 20), jeu.demo ? t('Démonstration : votre position est simulée.') : jeu.source.v ? t('Essai sur place : vraie position, et rien n’est envoyé à l’organisateur.') : t('Répétition : votre position est simulée, rien n’est envoyé.')),
      go, h('p', { class: 'aide centre' }, t('Tout est déjà chargé : le réseau peut disparaître, la partie continue.')),
      P.auteur && h('p', { class: 'aide centre' }, t('Un rallye de {a}', { a: P.auteur }))));
}
