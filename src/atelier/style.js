/* La rubrique « Style » : habiller le rallye selon l'événement. Une ambiance toute faite, puis ses couleurs, son écriture, ses photos. */
import { h, svg, icone, bouton, message } from '../noyau/dom.js';
import { THEMES, FAMILLES, POLICES, themeDe } from '../../donnees/themes.js';
import { habitDe, habiller, pileDe, couleurTrace, couleursDePixels } from '../noyau/theme.js';
import { encreSur, chargerImage, toile } from '../noyau/images.js';
import { logo, repere } from '../noyau/dessins.js';
import { carte } from './formulaire.js';
import { choisirMedia, vignette, importerFichier } from './medias.js';
import { musiques } from './rubriques.js';

let famille = null; // le rangement ouvert, gardé d'une visite à l'autre
export function rubriqueStyle(A) {
  const { projet } = A, P = () => projet.P, H = () => projet.P.habillage, zone = h('div', { class: 'rubrique rubrique-style' }), vue = h('div', { class: 'style-vue', 'aria-hidden': 'true' });
  const poser = (faire, g = null) => { projet.changer(faire, g); peindre(); };
  const media = (id) => projet.adresseConnue(id);

  /* ---------- L'aperçu : l'écran de départ et la carte, en petit ---------- */
  function peindre() {
    const p = P(), im = p.image && media(p.image), lg = H().logo && media(H().logo), T = habitDe(p), n = p.etapes.length;
    const ecran = (...x) => { const e = h('div', { class: 'style-ecran' }, x); habiller(p, media, e); return e; };
    const symbole = H().symbole;
    vue.replaceChildren(
      ecran(im ? h('div', { class: 'sv-couv', style: { backgroundImage: `url("${im}")` } }) : h('div', { class: 'sv-couv vide' }), h('div', { class: 'sv-logo' }, lg ? h('img', { src: lg, alt: '' }) : logo(34)), h('h1', p.titre || 'Titre du rallye'), h('p', p.sousTitre || `${n || 6} étape${n === 1 ? '' : 's'}`), h('div', { class: 'sv-btn' }, 'Lancer le rallye')),
      ecran(h('div', { class: 'sv-tete' }, h('b', 'Les Renards'), h('span', '20')), h('div', { class: 'sv-carton' }, [1, 2, 3, 4].map((k) => h('i', { class: k === 2 ? 'ici' : '' }, k))),
        h('div', { class: 'sv-carte' }, svg('0 0 170 130', `<path d="M-5 96 60 70 110 88 180 40M40 -5 62 70 50 140M110 88 120 140" stroke="#fff" stroke-width="11" fill="none"/><path d="M95 20q30-14 50 6t-6 34-40 0-4-40" fill="#cfe5bd"/><path d="M14 112 54 74 104 92 142 58" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 112 54 74 104 92 142 58" fill="none" stroke="${couleurTrace(T)}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="54" cy="74" r="7" fill="#1e78d6" stroke="#fff" stroke-width="3"/>`), h('b', { class: 'sv-cible' }, symbole || '2')),
        h('div', { class: 'sv-feuille' }, h('div', repere(2, 26), h('b', p.etapes[1]?.nom || 'La fontaine')), h('div', { class: 'sv-btn' }, 'Je suis arrivé'))));
  }

  /* ---------- Les réglages ---------- */
  const ambiances = () => {
    const grille = h('div', { class: 'themes', role: 'radiogroup', 'aria-label': 'Ambiance' }), actif = themeDe(P().theme);
    famille ??= actif.id === 'balise' ? 'fetes' : actif.famille;
    const onglets = h('div', { class: 'segments', role: 'radiogroup', 'aria-label': 'Familles' });
    const montrer = () => {
      onglets.replaceChildren(...Object.entries(FAMILLES).map(([k, nom]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === famille), onclick: () => { famille = k; montrer(); } }, nom)));
      grille.replaceChildren(...THEMES.filter((t) => t.famille === famille).map((t) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(themeDe(P().theme).id === t.id), style: { background: t.decor || t.fond, color: t.texte, fontFamily: pileDe(t.police) }, onclick: () => {
        // Une nouvelle ambiance arrive avec ses couleurs ; les photos et le logo restent
        poser((p) => { p.theme = t.id; Object.assign(p.habillage, { accent: '', vif: '', police: '', symbole: '' }); });
        dessiner();
      } }, h('i', { style: { background: t.surface, borderColor: t.trait } }, h('span', t.nom), h('b', { style: { background: t.accent, color: encreSur(t.accent) } }, t.emojis[0])))));
    };
    montrer();
    return h('section', { class: 'style-bloc' }, h('h3', 'L’ambiance'), onglets, grille);
  };

  const couleurs = () => {
    const T = habitDe(P()), touche = H().accent || H().vif;
    const champ = (label, k, valeur) => { const c = h('input', { type: 'color', value: H()[k] || valeur, 'aria-label': label, oninput: () => { poser((p) => { p.habillage[k] = c.value; }, `style.${k}`); }, onchange: () => dessiner() }); return h('label', { class: 'style-couleur' }, c, h('span', label)); };
    const zoneP = h('div', { class: 'rang' }), source = H().fond || P().image || H().logo;
    return h('section', { class: 'style-bloc' }, h('h3', 'Les couleurs'), h('div', { class: 'rang' }, champ('Boutons', 'accent', T.accent), champ('Numéros et tracé', 'vif', T.vif), touche && bouton('Celles de l’ambiance', { icone: 'rotate-ccw', classe: 'discret petit', onclick: () => { poser((p) => { Object.assign(p.habillage, { accent: '', vif: '' }); }); dessiner(); } })),
      source && bouton('Prendre celles de la photo', { icone: 'palette', classe: 'secondaire petit', onclick: async () => {
        const l = await couleursDe(await projet.adresse(source));
        if (!l.length) return message('Cette photo n’a pas de couleur assez vive.');
        zoneP.replaceChildren(...l.map((c, i) => h('button', { type: 'button', class: 'style-puce', style: { background: c }, 'aria-label': `Couleur ${i + 1} de la photo`, onclick: () => { poser((p) => { p.habillage.accent = c; p.habillage.vif = l[(i + 1) % l.length]; }); dessiner(); } })));
        poser((p) => { p.habillage.accent = l[0]; p.habillage.vif = l[1] || l[0]; });
        return undefined;
      } }), zoneP, h('p', { class: 'aide' }, 'Trop claires ou trop foncées, elles sont corrigées d’elles-mêmes : tout doit se lire en plein soleil.'));
  };

  const ecriture = () => h('section', { class: 'style-bloc' }, h('h3', 'L’écriture des titres'), h('div', { class: 'polices', role: 'radiogroup', 'aria-label': 'Écriture' }, Object.entries(POLICES).map(([k, f]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(habitDe(P()).police === k), style: { fontFamily: f.pile }, onclick: () => { poser((p) => { p.habillage.police = themeDe(p.theme).police === k ? '' : k; }); dessiner(); } }, f.nom))));

  /* Une image à choisir, à changer ou à retirer. lire et ecrire travaillent sur le parcours à jour. */
  function image({ nom, aide, lire, ecrire, ico = 'image', plus }) {
    const id = lire(), z = h('div', { class: ['style-image', !id && 'vide'] }, id ? vignette(projet, id) : icone(ico, 30));
    const changer = async (r) => { if (!r) return; await projet.adresse(r); poser((p) => ecrire(p, r)); dessiner(); };
    A.accepterDepot(z, async (f) => { const r = await importerFichier(projet, f); if (r?.type === 'image') changer(r.id); });
    return h('div', { class: 'style-photo' }, z, h('div', h('b', nom), h('p', { class: 'aide' }, aide), h('div', { class: 'rang serre' }, bouton(id ? 'Changer' : 'Choisir', { icone: ico, classe: 'secondaire petit', onclick: async () => changer(await choisirMedia(projet, 'image')) }), id && bouton('Retirer', { classe: 'discret petit', onclick: () => { poser((p) => ecrire(p, null)); dessiner(); } })), id && plus));
  }
  const photos = () => {
    const v = h('input', { type: 'range', min: 55, max: 95, value: H().voile, 'aria-label': 'Voile sur la photo de fond', oninput: () => poser((p) => { p.habillage.voile = +v.value; }, 'style.voile') });
    return h('section', { class: 'style-bloc' }, h('h3', 'Vos photos'),
      image({ nom: 'La couverture', aide: 'En grand sur l’écran de départ, sur l’affiche et dans l’image du lien.', lire: () => P().image, ecrire: (p, r) => { p.image = r; } }),
      image({ nom: 'Le fond', aide: 'Derrière toutes les pages du jeu, sous un voile pour que le texte se lise.', lire: () => H().fond, ecrire: (p, r) => { p.habillage.fond = r; }, plus: h('label', { class: 'style-voile' }, h('span', 'Plus visible'), v, h('span', 'Plus discret')) }),
      image({ nom: 'Le logo', aide: 'À la place de la balise : les mariés, la mairie, le club… Un PNG à fond transparent est idéal.', lire: () => H().logo, ecrire: (p, r) => { p.habillage.logo = r; }, ico: 'flag' }));
  };

  const symbole = () => {
    const c = h('input', { class: 'champ', maxlength: 16, value: H().symbole, placeholder: '🎈', 'aria-label': 'Un autre symbole', oninput: () => poser((p) => { p.habillage.symbole = c.value.trim(); }, 'style.symbole') });
    return h('section', { class: 'style-bloc' }, h('h3', 'Le symbole'), h('p', { class: 'aide' }, 'Il marque l’étape à atteindre sur la carte, à la place de son numéro.'), h('div', { class: 'symboles' }, h('button', { type: 'button', 'aria-pressed': String(!H().symbole), onclick: () => { poser((p) => { p.habillage.symbole = ''; }); dessiner(); } }, 'N°'), themeDe(P().theme).emojis.filter((x, i, t) => t.indexOf(x) === i).map((e) => h('button', { type: 'button', 'aria-pressed': String(H().symbole === e), 'aria-label': `Symbole ${e}`, onclick: () => { poser((p) => { p.habillage.symbole = e; }); dessiner(); } }, e)), c));
  };

  function dessiner() {
    const haut = zone.closest('.volet')?.scrollTop;
    zone.replaceChildren(h('header', { class: 'rubrique-tete' }, h('h2', 'Style'), h('p', { class: 'aide' }, 'Habillez le rallye selon l’événement. Les joueurs, l’affiche et le podium prennent ces couleurs.')),
      h('div', { class: 'style-corps' }, h('div', { class: 'style-cote' }, vue, bouton('Voir en vrai', { icone: 'play', classe: 'secondaire petit', onclick: () => A.tester() })), h('div', { class: 'style-reglages' }, ambiances(), couleurs(), ecriture(), photos(), symbole(), carte('r.musiques', 'music', 'Musiques d’ambiance', '', () => [musiques(A)]))));
    peindre();
    if (haut) zone.closest('.volet').scrollTop = haut;
  }
  dessiner();
  Promise.all([P().image, H().fond, H().logo].map((id) => projet.adresse(id))).then(peindre);
  return zone;
}
async function couleursDe(adresse) {
  const im = await chargerImage(adresse), cv = toile(64, 64), g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, 64, 64);
  return couleursDePixels(g.getImageData(0, 0, 64, 64).data);
}
