/* Les quêtes annexes : à côté du parcours, quand on veut. Chacune a son fichier, chargé au besoin. */
export const QUETES = {
  calembour: { nom: 'Calembour', icone: 'quote', juge: 'preuve', aide: 'Un jeu de mots écrit sur la photo : panneau, enseigne, rue', depart: { nom: 'Le calembour', consigne: 'Trouvez une enseigne ou un nom de rue, et faites-en un jeu de mots.' } },
  alphabet: { nom: 'Mot en photos', icone: 'a-large-small', juge: 'preuve', aide: 'Des choses qui ressemblent à des lettres', depart: { nom: 'Le mot du décor', consigne: 'Écrivez un mot avec ce qui vous entoure : une échelle fait un H, une roue fait un O. Une photo par lettre, sans tricher avec une vraie lettre.' } },
  rebus: { nom: 'Rébus photo', icone: 'images', juge: 'preuve', aide: 'Un chat, puis un pot : « chapeau »', depart: { nom: 'Le rébus', consigne: 'Faites deviner un mot avec des photos prises en route : un chat, puis un pot, et voilà « chapeau ».' } },
  acrostiche: { nom: 'Acrostiche photo', icone: 'type', juge: 'preuve', aide: 'Une photo pour chaque lettre d’un mot', depart: { nom: 'L’acrostiche', consigne: 'Pour chaque lettre, photographiez une chose dont le nom commence par elle.' } },
  phrase: { nom: 'Phrase imposée', icone: 'message-circle', juge: 'preuve', aide: 'Une phrase avec trois mots lus en route', depart: { nom: 'La phrase folle', consigne: 'Écrivez une phrase qui contient tous ces mots.' } },
  lettres: { nom: 'Lettres ramassées', icone: 'key-round', juge: 'auto', aide: 'Chaque étape donne une lettre : quel est le mot ?', depart: { nom: 'Le mot caché', consigne: 'Des étapes donnent des lettres. Remettez-les dans l’ordre pour trouver le mot.' } },
  collecte: { nom: 'Collecte de nombres', icone: 'hash', juge: 'auto', aide: 'Trois numéros de rue dont la somme fait 100', depart: { nom: 'Le compte est bon', consigne: 'Trouvez trois numéros de rue dont la somme fait exactement 100.' } },
  bingo: { nom: 'Bingo photo', icone: 'grid-3x3', juge: 'preuve', aide: 'Une grille de neuf choses à voir', depart: { nom: 'Le bingo', consigne: 'Photographiez tout ce qui est dans la grille. Chaque case compte.' } },
  epreuve: { nom: 'Épreuve bonus', icone: 'sparkles', juge: 'auto', aide: 'N’importe quelle épreuve, en bonus ou en surprise', depart: { nom: 'L’épreuve bonus', consigne: '' } },
};

/* Des idées toutes prêtes, à choisir d'un clic dans l'Atelier */
export const IDEES = [
  { type: 'calembour', nom: 'Le panneau de la ville', consigne: 'Photographiez-vous devant le panneau d’entrée de la ville, et écrivez un jeu de mots avec son nom. À Bernay : « Je me suis fait Bernay ! »', face: 'avant' },
  { type: 'alphabet', nom: 'Le mot du décor', consigne: 'Écrivez un mot avec ce qui vous entoure : une échelle fait un H, une roue fait un O. Une photo par lettre, sans tricher avec une vraie lettre.', mot: '' },
  { type: 'alphabet', nom: 'Le nom de la ville', consigne: 'Écrivez le nom de la ville, ou son début, avec des choses qui ressemblent à des lettres.', mot: '' },
  { type: 'alphabet', nom: 'Le mot en chair et en os', consigne: 'Cette fois, les lettres, c’est vous : formez-les avec vos bras, vos jambes, et à plusieurs s’il le faut.', mot: 'FETE' },
  { type: 'calembour', nom: 'La rue porte bien son nom', consigne: 'Jouez la scène que le nom de la rue vous inspire, photographiez-la avec la plaque, et ajoutez votre mot.', face: 'arriere' },
  { type: 'calembour', nom: 'La boutique imaginaire', consigne: 'Inventez un nom de boutique en jouant sur les mots, à partir d’une enseigne vue en route.' },
  { type: 'calembour', nom: 'Le sosie de façade', consigne: 'Trouvez une maison qui a une tête (deux fenêtres et une porte…) et donnez-lui un nom.' },
  { type: 'rebus', nom: 'Le rébus du quartier', consigne: 'Faites deviner le nom d’une rue ou d’un lieu avec des photos.' },
  { type: 'acrostiche', nom: 'L’acrostiche RALLYE', consigne: 'Pour chaque lettre du mot, photographiez une chose dont le nom commence par elle.', mot: 'RALLYE' },
  { type: 'phrase', nom: 'La phrase folle', consigne: 'Écrivez une phrase qui contient tous ces mots.', mots: ['girouette', 'boulanger', 'chaussette'] },
  { type: 'collecte', nom: 'Le compte est bon', consigne: 'Trouvez trois numéros de rue dont la somme fait exactement 100.', nombre: 3, operation: 'somme', cible: 100 },
  { type: 'collecte', nom: 'Produit de façade', consigne: 'Trouvez deux numéros de rue dont le produit fait exactement 144.', nombre: 2, operation: 'produit', cible: 144 },
  { type: 'bingo', nom: 'Bingo de village', consigne: 'Photographiez tout ce qui est dans la grille. Chaque case compte.', cases: ['un chat', 'une girouette', 'une boîte aux lettres', 'une porte bleue', 'une fontaine', 'un banc', 'une date gravée', 'un vélo', 'une plaque de rue'] },
  { type: 'bingo', nom: 'Bingo de forêt', consigne: 'Photographiez tout ce qui est dans la grille, sans rien arracher.', cases: ['une pomme de pin', 'un champignon', 'une plume', 'une mousse', 'un arbre couché', 'une trace d’animal', 'une feuille à trois pointes', 'un caillou blanc', 'une toile d’araignée'] },
  { type: 'bingo', nom: 'Bingo de géométrie', consigne: 'Trouvez ces figures autour de vous et photographiez-les.', cases: ['un angle droit', 'deux droites parallèles', 'un cercle', 'une symétrie', 'un triangle isocèle', 'un losange', 'un cylindre', 'un angle obtus', 'un pavage'] },
  { type: 'bingo', nom: 'Bingo de fête', consigne: 'Toutes ces photos, avec toute l’équipe à chaque fois.', cases: ['une pyramide', 'tout le monde en l’air', 'un inconnu qui sourit', 'une ombre géante', 'une statue imitée', 'un chapeau improvisé', 'un cœur avec les mains', 'une grimace', 'un cri muet'] },
  { type: 'epreuve', nom: 'La plus belle grimace', consigne: 'Toute l’équipe fait la grimace.', epreuve: { type: 'photo', face: 'avant', nombre: 1, validation: 'vote' } },
  { type: 'epreuve', nom: 'Le selfie avec un animal', consigne: 'Un chien, un chat, un pigeon… mais un vrai.', epreuve: { type: 'photo', face: 'avant', nombre: 1, validation: 'honneur' } },
  { type: 'epreuve', nom: 'Sept secondes pile', consigne: 'Sans montre, et sans compter à voix haute.', epreuve: { type: 'minijeu', jeu: 'tenir', objectif: 7, seuil: 50 } },
  { type: 'epreuve', nom: 'Le slogan', consigne: 'Inventez un slogan pour l’endroit où vous êtes.', epreuve: { type: 'texte', max: 100, validation: 'vote' } },
  { type: 'epreuve', nom: 'L’angle droit de la rue', consigne: 'Photographiez un angle droit, puis dessinez-le.', epreuve: { type: 'photo', face: 'arriere', nombre: 1, legende: true, validation: 'honneur' } },
];

const charges = new Map();
export function chargerQuete(type) {
  if (!QUETES[type]) return Promise.reject(new Error('quete ' + type));
  if (!charges.has(type)) charges.set(type, import(`./${type}.js`).then((m) => m.default, (e) => { charges.delete(type); throw e; }));
  return charges.get(type);
}
