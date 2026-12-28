/* Tout ce qui se colle, s'affiche ou se tient à la main : affiche, planche de QR, fiche organisateur, version papier. */
import { h, $, icone, bouton, surveillerErreurs, message } from '../noyau/dom.js';
import { lire, adresseMedia, local } from '../noyau/stockage.js';
import { nettoyer } from '../noyau/format.js';
import { lireFragment, lienJouer, lienEtape } from '../noyau/liens.js';
import { qrSvg } from '../noyau/qr.js';
import { repere, logo } from '../noyau/dessins.js';
import { habitDe, pileDe } from '../noyau/theme.js';
import { EPREUVES, chargerEpreuve } from '../epreuves/catalogue.js';
import { lettresDuMot } from '../epreuves/alphabet.js';
import { QUETES, chargerQuete } from '../quetes/catalogue.js';
import { pubDe, modifieDepuis } from '../atelier/publier.js';
import { dureePrevue } from '../noyau/trace.js';
import { planDe } from '../jeu/plan.js';

surveillerErreurs();
const page = $('#app'), DOCS = [['affiche', 'Affiche'], ['planche', 'Planche de QR'], ['equipes', 'Un QR par équipe'], ['orga', 'Fiche organisateur'], ['papier', 'Version papier']];
let P = null, pub = null, images = {};

async function demarrer() {
  const f = lireFragment(), b = f.id && (await lire('brouillons', f.id));
  if (!b) return void page.replaceChildren(h('div', { class: 'feuille' }, h('h1', 'Rien à imprimer'), h('p', 'Ouvrez cette page depuis l’Atelier, sur l’appareil où se trouve le rallye.'), h('a', { class: 'btn', href: 'atelier.html' }, 'Aller à l’Atelier')));
  P = nettoyer(b.parcours);
  pub = pubDe(P);
  for (const id of Object.keys(P.medias)) if (P.medias[id].type === 'image') images[id] = await adresseMedia(id);
  document.title = `${P.titre || 'Rallye'} · à imprimer`;
  const aQr = P.etapes.some((e) => e.deblocage.qr || e.repondre.some((m) => m.type === 'qr' || m.qr)), utiles = DOCS.filter(([k]) => (k !== 'equipes' || (P.options.ordre === 'rotation' || P.options.equipes === 'numero')) && (k !== 'planche' || aQr));
  const choisis = new Set((local.lire('imprimer') || ['affiche', 'planche', 'orga']).filter((k) => utiles.some(([x]) => x === k)));
  const feuilles = h('div', { class: 'feuilles' }), grand = h('input', { type: 'checkbox', onchange: () => dessiner() });
  const dessiner = async () => {
    local.ecrire('imprimer', [...choisis]);
    const l = [];
    for (const [k] of utiles) if (choisis.has(k)) l.push(...(await FAIRE[k]({ grand: grand.checked })));
    feuilles.replaceChildren(...(l.length ? l : [h('div', { class: 'feuille' }, h('p', 'Cochez ce que vous voulez imprimer.'))]));
  };
  page.replaceChildren(h('header', { class: 'outils' }, h('a', { class: 'btn rond discret', href: `atelier.html#id=${P.id}`, 'aria-label': 'Retour à l’Atelier' }, icone('chevron-left', 24)), h('h1', P.titre || 'Sans titre'), utiles.map(([k, x]) => h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: choisis.has(k), onchange: (e) => { e.target.checked ? choisis.add(k) : choisis.delete(k); dessiner(); } }), h('span', x))), aQr && h('label', { class: 'case' }, grand, h('span', 'Grands QR')), bouton('Imprimer', { icone: 'printer', onclick: () => window.print() }),
    !pub && h('p', { class: 'note' }, 'Le rallye n’est pas encore publié : l’affiche n’a pas de QR de départ, et les QR d’étape ne marcheront qu’avec le lecteur de la page. Publiez-le avant d’imprimer pour de bon.'), pub && modifieDepuis(P) && h('p', { class: 'note' }, 'Vous avez modifié le rallye depuis la publication. Les QR restent bons, mais republiez pour que les joueurs aient la dernière version.')), feuilles);
  await dessiner();
}
const editable = (balise, texte, vide, classe) => h(balise, { contenteditable: 'true', spellcheck: 'false', 'data-vide': vide, class: classe }, texte);

const FAIRE = {
  async affiche() {
    const im = images[P.image];
    const T = habitDe(P), lg = images[P.habillage?.logo];
    return [h('section', { class: 'feuille affiche', style: { '--accent': T.accent, '--vif': T.vif, '--police-titre': pileDe(T.police) } }, h('div', lg ? h('img', { class: 'affiche-logo', src: lg, alt: '' }) : logo(70)), h('div', editable('h1', P.titre || 'Rallye', 'Titre'), editable('p', P.sousTitre, 'Sous-titre', 'sous')), im && h('img', { src: im, alt: '' }), pub ? h('div', { class: 'qr-grand' }, await qrSvg(lienJouer(pub))) : h('p', '(QR de départ après publication)'),
      h('div', h('p', { class: 'marche' }, 'Scannez avec l’appareil photo du téléphone'), editable('p', [`${P.etapes.length} étape${P.etapes.length > 1 ? 's' : ''}`, P.fiche.duree || `environ ${dureePrevue(P)}`, P.options.rendezVous?.texte && `Rendez-vous : ${P.options.rendezVous.texte}`].filter(Boolean).join(' · '), 'Date, heure, rendez-vous', 'infos-aff')), h('p', { class: 'pied-aff' }, 'Rien à installer. Prévoyez un téléphone chargé par équipe, et ouvrez le rallye avant de partir.'))];
  },
  async planche({ grand }) {
    // En départs décalés, l'étape 3 du parcours est la première d'une autre équipe : on écrit le nom, que toutes voient à l'écran
    const l = [], enTete = (e, i, x) => (P.options.ordre === 'rotation' ? h('b', e.nom || e.lieu || x) : [repere(i + 1, 44), x]);
    for (const [i, e] of P.etapes.entries()) {
      if (e.deblocage.qr || e.repondre.some((m) => m.type === 'lieu' && m.qr)) l.push(h('div', { class: 'etiquette-qr' }, h('div', { class: 'haut' }, enTete(e, i, P.titre)), await qrSvg(lienEtape(pub, e.code)), h('p', { class: 'mot' }, e.mot), h('small', 'Scannez ce QR dans le rallye. S’il est abîmé, tapez le mot.')));
      for (const m of e.repondre) if (m.type === 'qr') l.push(h('div', { class: 'etiquette-qr' }, h('div', { class: 'haut' }, enTete(e, i, 'Preuve')), await qrSvg(lienEtape(pub, m.code)), h('p', { class: 'mot' }, m.mot), h('small', `À cacher à l’étape ${i + 1}${e.nom ? ` (${e.nom})` : ''}. S’il est abîmé, tapez le mot.`)));
    }
    const n = grand ? 2 : 6, r = [];
    for (let k = 0; k < l.length; k += n) r.push(h('section', { class: `feuille planche ${grand ? 'un' : ''}` }, l.slice(k, k + n)));
    return r;
  },
  async equipes() {
    if (!pub) return [h('section', { class: 'feuille' }, h('h2', 'Un QR par équipe'), h('p', 'Disponible après la publication.'))];
    const l = [];
    for (let n = 1; n <= P.options.nbEquipes; n++) l.push(h('div', { class: 'etiquette-qr' }, h('div', { class: 'haut' }, `Équipe ${n}`), await qrSvg(lienJouer(pub, { n })), h('p', { class: 'mot' }, P.titre), h('small', 'QR de départ de cette équipe : son numéro est déjà choisi.')));
    const r = [];
    for (let k = 0; k < l.length; k += 6) r.push(h('section', { class: 'feuille planche' }, l.slice(k, k + 6)));
    return r;
  },
  async orga() {
    const O = P.options, lignes = [], num = (id) => P.etapes.findIndex((e) => e.id === id) + 1;
    for (const [i, e] of P.etapes.entries()) {
      const s = [];
      for (const m of e.repondre) s.push(`${EPREUVES[m.type]?.nom} : ${(await chargerEpreuve(m.type)).solution(m, e)}`);
      const dons = [e.recompense.objet?.nom && `${e.recompense.objet.emoji} ${e.recompense.objet.nom}`, e.recompense.morceau && `morceau ${e.recompense.morceau}`, e.recompense.lettre && `lettre ${e.recompense.lettre}`, e.recompense.indice && `indice : ${e.recompense.indice}`].filter(Boolean);
      lignes.push(h('tr', h('td', i + 1), h('td', h('b', e.nom), h('br'), e.lieu, e.position && h('div', { class: 'code' }, `${e.position.lat.toFixed(5)}, ${e.position.lon.toFixed(5)}`)), h('td', h('p', e.question), s.map((x) => h('p', h('b', x)))), h('td', [e.deblocage.position && 'GPS', e.deblocage.qr && 'QR', (e.deblocage.qr || e.deblocage.mot) && h('span', 'mot : ', h('b', e.mot))].filter(Boolean).flatMap((x, k) => (k ? [h('br'), x] : [x])), h('br'), 'secours : ', h('span', { class: 'code' }, e.secours)), h('td', dons.map((x) => h('p', x)))));
    }
    const quetes = [];
    for (const q of P.quetes) quetes.push(h('li', h('b', q.nom), ` (+${q.bonus}${q.apres ? `, après l’étape ${num(q.apres)}` : ''}) : ${(await chargerQuete(q.type)).solution(q)}`));
    const surprises = P.surprises.filter((s) => s.position).map((s) => h('li', h('b', s.nom || 'Sans nom'), ` : ${s.texte || (s.son ? 'un son' : 'une image')}`));
    const F = P.fin.enigme, sol = F ? (await chargerEpreuve(F.epreuve.type)).solution(F.epreuve, {}) : '';
    const plan = P.etapes.some((e) => e.position) ? dessinPlan() : '';
    return [h('section', { class: 'feuille orga' }, h('h1', P.titre), h('p', h('b', 'Fiche organisateur'), ' : elle contient toutes les réponses, ne la laissez pas traîner.'), h('div', { class: 'cles' }, h('div', 'Code organisateur', h('b', { class: 'code' }, O.codeOrga)), h('div', 'Rendez-vous', h('b', O.rendezVous?.texte || '…')), h('div', 'Heure limite', h('b', O.heureLimite || '…'))),
      h('table', h('colgroup', ['9mm', '32mm', 'auto', '34mm', '25mm'].map((width) => h('col', { style: { width } }))), h('thead', h('tr', ['N°', 'Lieu', 'Épreuve et réponse', 'Déblocage', 'Gagne'].map((x) => h('th', x)))), h('tbody', lignes)), F && h('p', { style: { marginTop: '4mm' } }, h('b', `${F.titre || 'Énigme finale'} : `), F.question, ' ', h('b', sol)), quetes.length > 0 && [h('h2', { style: { marginTop: '5mm' } }, 'Quêtes'), h('ul', quetes)], surprises.length > 0 && [h('h2', { style: { marginTop: '5mm' } }, 'Surprises en passant'), h('ul', surprises)], plan,
      h('div', { class: 'secours' }, h('h2', 'Si quelque chose casse'), h('ul', h('li', 'QR abîmé : le mot écrit dessous, ou le code de secours de l’étape.'), h('li', 'GPS perdu : dans Aide, « Code de secours ». Votre code à 4 chiffres marche aussi.'), h('li', `Lieu fermé : dans Aide, « Cette étape est impossible ». ${P.options.equipes === 'aucune' ? 'On continue avec la moitié des points.' : 'L’équipe continue sans points pour cette étape ; à vous de lui en rendre, depuis le tableau de bord ou l’espace organisateur de son téléphone.'}`), h('li', 'Téléphone à plat : dans Aide, « Continuer sur un autre téléphone » ; sinon, démarrez une partie et utilisez l’espace organisateur pour l’avancer.'), h('li', 'Tout en panne : la version papier.'))))];
  },
  async papier() {
    const l = [];
    for (const [i, e] of P.etapes.entries()) {
      const m = e.repondre.find((x) => x.type === 'choix') || e.repondre[0], im = images[m?.image || e.photo];
      l.push(h('div', { class: 'question' }, h('h3', repere(i + 1, 34), e.nom || `Étape ${i + 1}`), im && h('img', { src: im, alt: '', class: m?.type === 'trouver' && 'grande' }), e.aller && h('p', h('i', e.aller)), h('p', e.question || EPREUVES[m?.type]?.nom || 'Passez par ici.'), reponsePapier(m)));
    }
    const q = P.quetes.map((x) => h('div', { class: 'question' }, h('h3', x.nom || QUETES[x.type]?.nom), h('p', x.consigne), x.type === 'bingo' ? h('ul', x.cases.filter(Boolean).map((c) => h('li', c))) : h('div', { class: 'ligne-reponse' })));
    return [h('section', { class: 'feuille papier' }, h('h1', P.titre), P.sousTitre && h('p', P.sousTitre), h('div', { class: 'noms' }, h('div', 'Équipe', h('div', { class: 'ligne-reponse' })), h('div', 'Points', h('div', { class: 'ligne-reponse' }))), P.intro && h('p', P.intro), P.options.telephone && h('p', h('b', 'En cas de problème : '), P.options.telephone, P.options.rendezVous?.texte ? `. Rendez-vous : ${P.options.rendezVous.texte}` : ''), P.etapes.some((e) => e.position) && dessinPlan(), l, q.length > 0 && [h('h2', { style: { marginTop: '6mm' } }, 'Quêtes en plus'), q])];
  },
};
/* Sur papier, chaque épreuve garde un moyen de répondre */
function reponsePapier(m) {
  const ligne = () => h('div', { class: 'ligne-reponse' });
  switch (m?.type) {
    case 'choix': return h('ul', m.propositions.filter((x) => x.trim()).map((x) => h('li', x)));
    case 'ordre': return [h('p', h('small', 'Numérotez dans l’ordre.')), h('ul', { class: 'numeros' }, m.elements.filter((x) => x.trim()).sort((a, b) => a.localeCompare(b, 'fr')).map((x) => h('li', x)))];
    case 'dessin': case 'photo': case 'refaire': return h('div', { class: 'carre' });
    case 'legende': return [h('div', { class: 'carre' }), ligne()];
    case 'alphabet': return [h('p', h('small', 'Dessinez ce qui vous a servi de lettre, une case par lettre :')), h('div', { class: 'cases-lettres' }, (lettresDuMot(m.mot || '').length ? lettresDuMot(m.mot) : Array(6).fill('')).map((x) => h('div', h('b', x))))];
    case 'texte': return [ligne(), ligne(), ligne()];
    case 'trouver': return h('p', h('small', 'Entourez votre réponse sur l’image.'));
    case 'qr': return [h('p', h('small', 'Le mot écrit sous le QR :')), ligne()];
    case 'lieu': case 'chaud': case 'cap': return [h('p', h('small', 'Sur place, notez l’heure et un détail que vous voyez :')), ligne()];
    case 'puzzle': return [h('p', h('small', 'Décrivez ce que montre cette image, puis retrouvez-le autour de vous :')), ligne()];
    case 'minijeu': return m.jeu === 'calcul' ? h('ul', { class: 'calculs' }, calculsDe(m)) : h('p', h('small', 'Ce mini-jeu se joue sur un téléphone. Sans téléphone, l’organisateur propose un défi et donne les points :'), ligne());
    default: return ligne();
  }
}
/* Toujours les mêmes calculs pour une même épreuve : la fiche d'une équipe se compare à celle d'une autre */
function calculsDe(m) {
  let g = [...m.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7);
  const de = (n, d = 2) => d + ((g = (g * 137 + 41) % 9973) % n);
  return Array.from({ length: Math.min(12, m.objectif || 8) }, (_, i) => { const a = de(8), b = de(8); return h('li', i % 3 === 0 ? `${a * 3} + ${b * 4} = ` : i % 3 === 1 ? `${a} × ${b} = ` : `${a * b + 13} − ${a + 4} = `, h('i')); });
}
function dessinPlan() {
  const jeu = { P: { ...P, etapes: P.etapes.map((e) => ({ ...e, secrete: false, guidage: 'fleche' })), options: { ...P.options, ordre: 'libre' } }, partie: { etapes: {}, courante: null }, media: (id) => images[id] || null, finie: () => false, chercheur: () => false, rang: (id) => P.etapes.findIndex((e) => e.id === id) + 1, ordrePlan: () => [] }, p = planDe(jeu, { marque: 1.5 });
  return p ? h('div', { class: 'plan-papier', style: { width: `${Math.min(168, 105 * (parseFloat(p.feuille.style.aspectRatio) || 1.4))}mm` } }, p.feuille) : '';
}
demarrer().catch((e) => { console.error(e); message('La mise en page a échoué.', { type: 'erreur' }); });
