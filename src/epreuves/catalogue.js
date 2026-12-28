/* La liste des épreuves : nom, icône, une phrase d'aide. Le code de chacune est dans son propre fichier, chargé au besoin.
   juge : « auto » (l'appli vérifie) ou « preuve » (photo, dessin ou texte, sur l'honneur, par l'organisateur ou au vote).
   lieu : l'épreuve consiste à trouver un endroit, il n'y a donc rien à débloquer avant. */
export const EPREUVES = {
  choix: { nom: 'QCM', icone: 'list-checks', groupe: 'Répondre', aide: 'Jusqu’à 6 propositions, en texte ou en images', juge: 'auto' },
  libre: { nom: 'Réponse écrite', icone: 'type', groupe: 'Répondre', aide: 'Un mot, un nombre ou une date, avec tolérance', juge: 'auto' },
  estimation: { nom: 'Estimation', icone: 'ruler', groupe: 'Répondre', aide: 'Un nombre : plus on est près, plus on gagne', juge: 'auto' },
  cadenas: { nom: 'Cadenas', icone: 'lock', groupe: 'Répondre', aide: 'Un code de chiffres ou de lettres à composer', juge: 'auto' },
  ordre: { nom: 'Remise en ordre', icone: 'list-ordered', groupe: 'Répondre', aide: 'Classer des phrases ou des images', juge: 'auto' },
  trouver: { nom: 'Trouver sur l’image', icone: 'crosshair', groupe: 'Avec une image', aide: 'Toucher, entourer ou barrer un détail', juge: 'auto' },
  puzzle: { nom: 'Puzzle', icone: 'puzzle', groupe: 'Avec une image', aide: 'Remettre en place une photo découpée', juge: 'auto' },
  lieu: { nom: 'Détail à retrouver', icone: 'focus', groupe: 'Trouver un endroit', aide: 'Retrouver d’où vient une photo zoomée', juge: 'auto', lieu: true },
  chaud: { nom: 'Chaud ou froid', icone: 'thermometer', groupe: 'Trouver un endroit', aide: 'L’écran change de couleur en approchant', juge: 'auto', lieu: true },
  cap: { nom: 'Cap et distance', icone: 'compass', groupe: 'Trouver un endroit', aide: '« 40 m vers le nord-est »', juge: 'auto', lieu: true },
  qr: { nom: 'QR à trouver', icone: 'scan-qr-code', groupe: 'Trouver un endroit', aide: 'Un QR caché prouve qu’on est passé', juge: 'auto' },
  photo: { nom: 'Photo défi', icone: 'camera', groupe: 'Créer', aide: '« La plus belle grimace », « un angle droit »', juge: 'preuve' },
  legende: { nom: 'Photo et jeu de mots', icone: 'message-square-quote', groupe: 'Créer', aide: 'Devant le panneau : « Je me suis fait Bernay ! »', juge: 'preuve', depart: 'Photographiez-vous devant le panneau de la ville, et écrivez un jeu de mots avec son nom. À Bernay : « Je me suis fait Bernay ! »' },
  alphabet: { nom: 'Mot en photos', icone: 'a-large-small', groupe: 'Créer', aide: 'Une échelle fait un H, une roue fait un O…', juge: 'preuve', depart: 'Écrivez un mot avec le décor : pour chaque lettre, photographiez quelque chose qui lui ressemble. Une échelle fait un H, une roue fait un O.' },
  refaire: { nom: 'Photo à refaire', icone: 'layers', groupe: 'Créer', aide: 'L’originale apparaît en transparence', juge: 'preuve' },
  dessin: { nom: 'Dessin', icone: 'brush', groupe: 'Créer', aide: 'Au doigt, sur fond blanc ou sur une photo', juge: 'preuve' },
  texte: { nom: 'Texte à inventer', icone: 'quote', groupe: 'Créer', aide: 'Un slogan, une phrase, un jeu de mots', juge: 'preuve' },
  minijeu: { nom: 'Mini-jeu', icone: 'gamepad-2', groupe: 'Jouer', aide: 'Simon, calcul éclair, couleurs piégées…', juge: 'auto' },
};

const charges = new Map();
export function chargerEpreuve(type) {
  if (!EPREUVES[type]) return Promise.reject(new Error('epreuve ' + type));
  if (!charges.has(type)) charges.set(type, import(`./${type}.js`).then((m) => m.default, (e) => { charges.delete(type); throw e; }));
  return charges.get(type);
}
export const chargerToutes = () => Promise.all(Object.keys(EPREUVES).map((k) => chargerEpreuve(k).then((m) => [k, m]))).then((l) => Object.fromEntries(l));

export const VALIDATIONS = { honneur: 'Sur l’honneur', organisateur: 'L’organisateur vérifie', vote: 'Vote à la fin' };
