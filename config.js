/* Les réglages de l'appli. C'est le seul fichier à modifier pour l'adapter à un autre compte. */
export default {
  nom: 'Rallye',
  auteur: 'Rémy DEVODDERE',
  version: '1.3.0',

  /* Adresse publique de l'appli (vide : l'adresse où elle est ouverte). À remplir si elle a un jour son propre nom de domaine. */
  adresse: '',

  /* Dépôt GitHub (public) où sont publiés les parcours, sous la forme « compte/dépôt » */
  depotParcours: 'remy-live/Rallye-parcours',

  /* Google Drive : identifiant client OAuth, de la forme « 1234-abcd.apps.googleusercontent.com ». Voir MISE-EN-ROUTE.md */
  googleClient: '',

  /* Facultatif : clé d'API Google, seulement pour qu'un créateur sans compte GitHub puisse publier depuis son Drive */
  googleCleApi: '',

  /* Service relais du classement en direct (messages chiffrés, il ne peut pas les lire) */
  relais: 'https://ntfy.sh',

  /* Fond de carte */
  carte: 'https://tiles.openfreemap.org/styles/liberty',

  /* Où s'ouvre la carte de l'Atelier : [[ouest, sud], [est, nord]]. Vide : la France */
  cadre: null,
};
