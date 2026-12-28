# Rallye

Créer et jouer des rallyes photo, des chasses au trésor et des parcours d'énigmes. Les joueurs scannent un QR et jouent dans leur navigateur, sans rien installer et sans compte.

| Page | Pour qui |
| --- | --- |
| `index.html` | Les joueurs. Tout se charge au départ, puis le réseau ne sert plus. |
| `atelier.html` | Le créateur : l'éditeur, sur téléphone (terrain) comme sur ordinateur. |
| `direct.html` | L'organisateur, le jour J : équipes, carte, photos, commandes, vote, podium, et le bilan après coup. |
| `catalogue.html` | Tout le monde : les rallyes publics, sur une carte. |
| `imprimer.html` | Affiche, planche de QR, fiche organisateur, version papier. |

La mise en service est décrite pas à pas dans [MISE-EN-ROUTE.md](MISE-EN-ROUTE.md).

Pour jouer : iPhone ou iPad sous iOS 15.4 ou plus récent, Android avec Chrome, Firefox ou Samsung Internet à jour.

## Travailler sur le code

Modules JavaScript, sans framework ni compilation. Node 18 ou plus récent, aucune dépendance à installer.

```sh
npm start          # http://localhost:8080
npm test
npm run preparer   # avant chaque mise en ligne
```

`npm run preparer` refait `sw.js` : la liste des fichiers gardés hors ligne et le numéro de version. Sans lui, les appareils qui connaissent déjà l'appli garderaient l'ancienne version. Seul `config.js` peut se modifier directement sur GitHub.

| Dossier | Contenu |
| --- | --- |
| `src/noyau` | Format d'un parcours, chiffrement, stockage, position, sons, QR, images, langue |
| `src/epreuves` | Une épreuve par fichier : `jouer`, `regler`, `verifier`, `solution` |
| `src/quetes` | Les quêtes annexes, sur le même modèle |
| `src/jeu` | La page des joueurs. `partie.js` contient toutes les règles, sans affichage |
| `src/atelier` | L'éditeur |
| `src/services` | GitHub, Google Drive, synchronisation, direct, recherche de lieux |
| `src/direct`, `src/pages` | Tableau de bord, catalogue, impression |
| `donnees` | Banque d'énigmes, types de lieux, ambiances et écritures |
| `demo` | Le rallye de démonstration |
| `outils` | Serveur local, préparation, script Google pour les photos |

« Proposer un rallye » : `src/services/osm.js` relève les lieux autour d'un point, `src/atelier/composer.js` reconnaît leur type, choisit une boucle et y pose des énigmes de `donnees/banque.json` (champs `lieu` et `role` : `aller`, `jouer`, `observer`). `questions-lieu.js` y ajoute des questions sur le lieu lui-même : une inscription à compléter, la personne représentée, l'artiste, la date, la hauteur.. Ajouter un type de lieu : une ligne dans `donnees/lieux.js`, une dans `genreDe`, et au moins une énigme par rôle ; un test le vérifie.

Dessiner son parcours : `src/atelier/pose.js` pose les étapes à la suite, refait le tracé tant qu'il est à lui (`origine: 'auto'`), puis `remplir.js` y met des énigmes. `reconnaissance.js` accompagne la vérification à pied.

Ajouter une épreuve : un fichier dans `src/epreuves`, une ligne dans `src/epreuves/catalogue.js`. Un texte vu par les joueurs passe par `t('…')` et demande sa version anglaise dans `src/noyau/langue-en.js` ; un test le vérifie.

## Où vont les données

- **Un parcours publié** est un seul fichier chiffré (AES-GCM). La clé est dans le lien, après le `#`, une partie que le navigateur n'envoie pas au serveur. Un joueur qui a le lien et sait programmer peut toutefois retrouver les réponses.
- **La position** des joueurs ne quitte pas leur téléphone, sauf si le créateur a activé « Voir les équipes sur la carte » et que l'équipe accepte au départ. Elle part alors chiffrée, au plus toutes les 45 secondes ; le relais a l'ordre de ne pas la garder, le tableau de bord ne l'enregistre pas, et le point s'efface à la fin. Impossible dans un rallye public.
- **Le chemin parcouru** et l'endroit où une photo a été prise restent toujours dans le téléphone, l'album en PDF aussi.
- **Une photo libre** (le bouton appareil photo de la carte) ne part chez l'organisateur que si l'équipe le demande.
- **« Proposer un rallye »** envoie le point de départ choisi à Overpass, Wikipédia, Photon ou l'IGN.
- **Le tracé à suivre** : l'Atelier envoie la position des étapes au service d'itinéraires quand le créateur dessine son parcours sur la carte, ou demande « Par les chemins ».
- **Les photos** restent dans le téléphone en classe et dans les rallyes publics. Pour une fête, elles vont à l'organisateur, chiffrées.
- **Le direct** passe par [ntfy.sh](https://ntfy.sh), qui ne voit que des messages chiffrés.
- **Le jeton GitHub** du créateur reste dans ses appareils.

## Services et licences

Fond de carte [OpenFreeMap](https://openfreemap.org), données © contributeurs OpenStreetMap ; recherche de lieux [Photon](https://photon.komoot.io), sinon [Géoplateforme](https://geoservices.ign.fr) de l'IGN ; itinéraires à pied [FOSSGIS](https://routing.openstreetmap.de), sinon [BRouter](https://brouter.de) ; lieux à visiter Overpass ([overpass-api.de](https://overpass-api.de), [private.coffee](https://overpass.private.coffee), [kumi.systems](https://overpass.kumi.systems)) ; lieux connus et textes Wikipédia (CC BY-SA) ; traduction [MyMemory](https://mymemory.translated.net).

[MapLibre GL JS](https://maplibre.org) (BSD), [jsQR](https://github.com/cozmo/jsQR) (Apache 2.0), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), icônes [Lucide](https://lucide.dev) (ISC), polices Barlow, Fredoka, Playfair Display, Patrick Hand, Pirata One, Creepster, Rye, Bangers, VT323 et Oxanium (OFL), Mountains of Christmas (Apache 2.0). Les licences accompagnent les fichiers dans `lib` et `polices`.

© Rémy DEVODDERE
