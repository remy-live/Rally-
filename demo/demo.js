/* Le rallye de démonstration : une histoire inventée dans un vrai parc, le Jardin des Plantes à Paris, où l'on se promène du doigt. Il montre l'essentiel sans rien demander. */
import { nouveauParcours, nouvelleEtape, nouveauMedia } from '../src/noyau/format.js';
import { anglais } from './demo-en.js';
import * as D from './dessins.js';

/* L'image jardin.jpg : un extrait d'OpenStreetMap, et ses bords */
const PLAN = { nord: 48.8468207, sud: 48.8411297, ouest: 2.3541819, est: 2.3657262 };
const ici = (lat, lon, rayon) => ({ lat, lon, rayon });

/* « Au clair de la lune », fabriqué note par note */
function melodie() {
  const F = 11025, notes = [[523, 1], [523, 1], [523, 1], [587, 1], [659, 2], [587, 2], [523, 1], [659, 1], [587, 1], [587, 1], [523, 2]], temps = 0.34, n = Math.ceil(notes.reduce((s, x) => s + x[1], 0) * temps * F) + 2000;
  const v = new DataView(new ArrayBuffer(44 + n * 2)), t = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, F, true); v.setUint32(28, F * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 2, true);
  let p = 0;
  for (const [f, d] of notes) {
    const l = Math.round(d * temps * F);
    for (let i = 0; i < l; i++) { const s = i / F, env = Math.exp(-3.2 * s) * Math.min(1, i / 60); v.setInt16(44 + (p + i) * 2, env * 9500 * (Math.sin(2 * Math.PI * f * s) + 0.35 * Math.sin(4 * Math.PI * f * s) + 0.12 * Math.sin(6 * Math.PI * f * s)), true); }
    p += l;
  }
  return v.buffer;
}

export async function demonstration() {
  const P = nouveauParcours('fete'), medias = {}, dessin = (id, svg, l, h) => { P.medias[id] = { type: 'image', mime: 'image/svg+xml', nom: id, l, h }; medias[id] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); return id; };
  dessin('grille', D.grille, 800, 560); dessin('kiosque', D.kiosque, 800, 560); dessin('lion', D.lion, 800, 600); dessin('fontaine', D.fontaine, 800, 600); dessin('serre', D.serre, 800, 600); dessin('chene', D.chene, 800, 600);
  P.medias.plan = { type: 'image', mime: 'image/jpeg', nom: 'plan', l: 1076, h: 806 };
  medias.plan = new URL('./jardin.jpg', import.meta.url).href;
  P.medias.air = { type: 'son', mime: 'audio/wav', nom: 'air' };
  medias.air = URL.createObjectURL(new Blob([melodie()], { type: 'audio/wav' }));
  Object.assign(P, {
    id: 'demonstration', titre: 'Le secret du jardinier', sousTitre: 'Démonstration, sans quitter son canapé', image: 'grille', auteur: 'Rémy DEVODDERE',
    intro: 'Le vieux jardinier du parc a caché une boîte avant de partir à la retraite. Il a laissé des énigmes un peu partout, et quatre chiffres.\n\nLe parc est vrai : c’est le Jardin des Plantes, à Paris. L’histoire est inventée. Promenez-vous sur la carte avec le doigt ou les flèches, ou touchez « Aller à l’étape ».',
    // Par les allées du jardin : un itinéraire à pied calculé sur les données d'OpenStreetMap
    trace: { l: ['ovbiHixlM@@JJJFTPA\\ECEC@^A?WLe@Td@UVM?BBLHf@H`@V~ABNPfAVvADXZhB@HNbA@F`BxJ@BOFc@TUJC@ZpBIDQHUJFXc@RVvAAD?FAD@BMFMHMF@F]P[NSJWLA^I\\AJ?DALE^_@`@_@VODB|AC}ANE^W^a@D_@@M?E@KH]@_@VMLGMFWLA^I\\AJ?DJFRKDAD@DDDF@J@J?LCLGEI@G@GDEFEFFDDEDCDCD?D@BBDD@D@F@FAHCFCFEBC?E?ECACAG?G?E@CBC@AB?B?BB@D?DADABA@A?CAAA?C???B@@B@@?@A@C@E?EAECCC?C?A@CBAB?D?F@F@BDBD?B?DCBGBG@IAGAGAEEECCEAE?EBEBEDGEDGDGFEFAHAFDBM?MAKAKEGEEEAE@SJKG?E@KH]@_@IDEEKGMCUVO?Um@STRUe@kAOSISbAuATOr@Yz@c@LGLGTMCMg@}CHG@B??@@'], origine: 'chemins', montrer: true },
    plan: { media: 'plan', ...PLAN, l: 1076, h: 806, credit: '© OpenStreetMap' }, personnages: [{ id: 'jardinier', nom: 'Le jardinier', emoji: '👨‍🌾', image: null }, { id: 'chouette', nom: 'La chouette', emoji: '🦉', image: null }],
  });
  Object.assign(P.options, { equipes: 'nom', nbEquipes: 1, photos: 'telephone', direct: false, penaliteErreur: 2, plafondQuetes: 20, codeOrga: '1234', rendezVous: { texte: 'La grille du parc', position: ici(48.843420, 2.364420, 20) } });
  Object.assign(P.fiche, { duree: '10 min' });
  const e = (o) => { const x = nouvelleEtape(P, o); x.deblocage = { position: true, qr: false, mot: false, ...(o.deblocage || {}) }; P.etapes.push(x); return x; };

  e({ id: 'grille', nom: 'La grille', position: ici(48.843587, 2.363731, 24), photo: 'grille', aller: 'Rendez-vous devant la grande grille du parc.', question: 'En quelle année le parc a-t-il ouvert ?',
    repondre: [{ id: 'g1', type: 'libre', points: 10, bonnes: ['1887'], tolerance: true }, { id: 'g2', type: 'choix', points: 5, propositions: ['1787', '1878', '1887', '1987'], images: [], bonnes: [2], multiple: false, melanger: true }],
    indices: [{ texte: 'Levez les yeux : c’est écrit au-dessus de la grille, sur la photo.', cout: 2 }], recompense: { indice: '', objet: null, morceau: '4', lettre: 'N' },
    scenario: { personnage: 'jardinier', replique: 'Ah, vous voilà ! Avant d’entrer, prouvez-moi que vous savez observer.' }, reussite: 'Bien vu. La grille s’ouvre en grinçant.', explication: 'Les grilles des parcs du XIXe siècle portaient souvent leur date en fronton : c’était la fierté de la ville.' });
  e({ id: 'lion', nom: 'Le gardien de pierre', position: ici(48.843668, 2.355482, 24), photo: 'lion', aller: 'Traversez le parc jusqu’au gardien qui ne dort jamais.', question: 'Quelqu’un s’est posé sur le gardien. Touchez-le.',
    repondre: [{ id: 'l1', type: 'trouver', points: 10, image: null, geste: 'toucher', cibles: [{ x: 0.475, y: 0.215, r: 0.06 }] }], indices: [{ texte: 'Il a des plumes et un bec.', cout: 2 }],
    recompense: { indice: '', objet: { emoji: '🗝️', nom: 'Clé rouillée' }, morceau: '', lettre: 'O' }, reussite: 'L’oiseau s’envole… et laisse tomber une clé !' });
  e({ id: 'serre', nom: 'La serre', position: ici(48.843121, 2.357143, 24), photo: 'serre', aller: 'La clé rouillée doit bien ouvrir quelque chose. Cherchez une maison de verre.', question: 'Remettez la serre en ordre : quelqu’un a tout mélangé.',
    repondre: [{ id: 's1', type: 'puzzle', points: 10, image: null, taille: 3 }], scenario: { personnage: '', replique: '', objetRequis: 'Clé rouillée' }, recompense: { indice: '', objet: null, morceau: '7', lettre: 'I' }, reussite: 'Tout est à sa place. Un chiffre est gravé dans la vitre.' });
  e({ id: 'kiosque', nom: 'Le kiosque', position: ici(48.84314, 2.35593, 24), photo: 'kiosque', aller: 'On y jouait de la musique le dimanche.', question: 'Quel est cet air ?', medias: [nouveauMedia('son', { id: 'k0', media: 'air', moment: 'consigne', texte: 'Écouter l’air', auto: true })],
    repondre: [{ id: 'k1', type: 'libre', points: 10, bonnes: ['Au clair de la lune'], tolerance: true }, { id: 'k2', type: 'choix', points: 6, propositions: ['Frère Jacques', 'Au clair de la lune', 'Sur le pont d’Avignon', 'À la claire fontaine'], images: [], bonnes: [1], multiple: false, melanger: true }],
    indices: [{ texte: 'Pierrot prête sa plume.', cout: 3 }], recompense: { indice: '', objet: null, morceau: '', lettre: 'S' }, explication: 'La chanson date du XVIIIe siècle. Son enregistrement de 1860, par Édouard-Léon Scott de Martinville, est l’un des plus anciens sons conservés au monde.' });
  e({ id: 'chene', nom: 'Le grand chêne', position: ici(48.843912, 2.357014, 24), photo: 'chene', aller: 'Le plus vieil habitant du parc a la tête dans les nuages.', question: 'Quelle est la circonférence du tronc, à hauteur d’enfant ?',
    repondre: [{ id: 'c1', type: 'estimation', points: 10, bonne: '320', unite: 'cm', marge: 15 }], indices: [{ texte: 'Il faut presque deux adultes, bras écartés, pour en faire le tour.', cout: 2 }], recompense: { indice: '', objet: { emoji: '🌰', nom: 'Gland doré' }, morceau: '2', lettre: 'E' },
    scenario: { personnage: 'chouette', replique: 'Hou, hou ! J’habite ici depuis longtemps, mais lui, il était là avant moi.' }, explication: 'Le tour d’un chêne isolé grandit d’environ deux centimètres par an : celui-ci aurait à peu près 160 ans.' });
  e({ id: 'fontaine', nom: 'Chaud ou froid', position: ici(48.842994, 2.359439, 20), photo: 'fontaine', aller: 'Le jardinier a noyé son dernier chiffre. Trouvez l’eau qui chante : l’écran chauffe quand vous approchez.', guidage: 'aucun',
    repondre: [{ id: 'f1', type: 'chaud', points: 10, cible: null, rayon: 14, portee: 280 }], recompense: { indice: 'Les chiffres se lisent dans l’ordre où vous les avez trouvés.', objet: null, morceau: '9', lettre: 'T' }, reussite: 'Au fond du bassin, une pièce brille : le chiffre 9.' });

  P.quetes = [
    { id: 'bingo', type: 'bingo', nom: 'Bingo du salon', consigne: 'Regardez autour de vous, là où vous êtes. Qui trouve tout ?', bonus: 9, photo: false, validation: 'honneur', apres: null, cases: ['quelque chose de rouge', 'un livre', 'une plante', 'un truc qui fait tic-tac', 'une chaussette', 'un rond parfait', 'une lettre R', 'du bois', 'une fenêtre'] },
    { id: 'oui', type: 'alphabet', nom: 'Un OUI en photos', consigne: 'Écrivez OUI avec ce qui vous entoure : une assiette, un verre, un stylo… Une photo par lettre.', mot: 'OUI', bonus: 6, validation: 'honneur', apres: null },
    { id: 'mot', type: 'lettres', nom: 'Le mot caché', consigne: 'Chaque étape donne une lettre. Avec cinq d’entre elles, formez un mot qui brûle encore un peu.', bonus: 8, apres: 'grille', mot: 'TISON' },
    { id: 'calembour', type: 'calembour', nom: 'La boutique imaginaire', consigne: 'Inventez le nom d’une boutique de jardinage, en jouant sur les mots.', bonus: 6, photo: false, validation: 'honneur', apres: 'lion' },
  ];
  // De vrais arbres du jardin, au bord du chemin
  P.surprises = [
    { id: 'platane', nom: 'Le platane de Buffon', texte: 'Lui n’a rien d’inventé. Ce platane d’Orient a été planté en 1785, quand Buffon dirigeait le jardin. Il a vu passer la Révolution.', position: ici(48.8440833, 2.3575737, 30), image: null, son: null, lien: '', visible: false },
    { id: 'robinier', nom: 'Le robinier de Robin', texte: 'Le jardinier du roi, Jean Robin, a reçu cet arbre d’Amérique vers 1601. Son fils en a planté un rejet ici, en 1636. Le botaniste Linné lui a donné leur nom : robinier.', position: ici(48.8423439, 2.3591588, 30), image: null, son: null, lien: '', visible: true },
  ];
  P.fin = {
    enigme: { titre: 'La boîte du jardinier', question: 'La boîte est là, sous le banc. Il manque le code.', points: 20, epreuve: { type: 'cadenas', code: '4729' } },
    blocs: [{ id: 'b1', type: 'score' }, { id: 'b6', type: 'promenade' }, { id: 'b2', type: 'tresor', titre: 'La boîte s’ouvre', texte: 'Dedans, un sachet de graines et un mot : « Le vrai trésor, c’est la promenade. »', animation: 'coffre', code: '' }, { id: 'b3', type: 'explications' }, { id: 'b4', type: 'souvenir' }, { id: 'b5', type: 'lien', titre: 'À votre tour', texte: 'Créez votre rallye dans l’Atelier, avec vos photos et vos énigmes.', bouton: 'Ouvrir l’Atelier', url: new URL('../atelier.html', import.meta.url).href }],
  };
  P.traductions = { en: anglais };
  return { P, medias };
}
