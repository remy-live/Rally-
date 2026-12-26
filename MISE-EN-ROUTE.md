# Mise en route

Les parties 1 et 2 suffisent pour créer, publier et jouer. Les parties 3 et 4 sont facultatives.

## 1. Mettre l'appli en ligne

1. L'appli est dans le dépôt public [`remy-live/Rally-`](https://github.com/remy-live/Rally-). Son nom fait partie de l'adresse de l'appli, donc de chaque lien et de chaque QR : pour en changer, faites-le avant d'imprimer le premier.
2. Dans le dépôt : **Settings**, **Pages**. Source : « Deploy from a branch ». Branche : `main`, dossier `/ (root)`. **Save**.
3. Une ou deux minutes plus tard, l'appli répond à `https://remy-live.github.io/Rally-/`.

Sur l'iPhone, ouvrez l'Atelier dans Safari, puis **Partager**, « Sur l'écran d'accueil ». Safari peut effacer les données d'un site ouvert dans un onglet et oublié une semaine ; pas celles d'une appli posée sur l'écran d'accueil.

## 2. Publier ses rallyes

À faire une fois, sur l'ordinateur.

1. Créez un second dépôt **public et vide**, nommé `Rallye-parcours`. Il recevra les parcours, chiffrés.
2. Dans l'Atelier : **Se connecter**, **Connecter GitHub**, **Créer le jeton**. La page de GitHub s'ouvre déjà remplie. Choisissez « Only select repositories », puis `Rallye-parcours`, vérifiez « Contents : Read and write », créez le jeton et collez-le dans l'Atelier.
3. Après votre première publication, activez aussi **Pages** sur `Rallye-parcours`, comme à la partie 1. Les joueurs téléchargeront plus vite, et une classe entière derrière la même connexion ne sera pas freinée par GitHub.

**Un autre appareil** : sur l'ordinateur, **Compte**, « Connecter un autre appareil ». Sur le téléphone, « J'ai déjà un appareil connecté », et scannez le QR. Vos rallyes arrivent avec leurs photos.

Les changements partent moins d'une minute après la dernière modification, et arrivent quand on ouvre l'Atelier ou qu'on y revient. Si le même rallye a changé sur deux appareils à la fois, l'Atelier garde les deux versions.

Le jeton est créé pour un an. Quand il expire, l'Atelier le dit : créez-en un nouveau de la même façon. Les rallyes déjà publiés continuent de marcher.

## 3. Google Drive pour la synchronisation (facultatif)

GitHub synchronise déjà vos brouillons, chiffrés. Drive les range en plus dans un dossier « Rallye » que vous voyez. Il faut un compte Gmail personnel : un compte Workspace d'établissement bloque souvent cet accès.

1. Sur [console.cloud.google.com](https://console.cloud.google.com), créez un projet « Rallye ».
2. Dans la bibliothèque d'API, activez **Google Drive API**.
3. Dans **Google Auth Platform**, remplissez le nom de l'appli et votre adresse. Audience : **External**, puis « Publish app » pour passer en production. L'appli ne demande que l'accès aux fichiers qu'elle crée elle-même (`drive.file`), un accès que Google classe comme non sensible.
4. Dans **Clients**, créez un client de type « Web application » :
   - origine JavaScript autorisée : `https://remy-live.github.io`
   - URI de redirection autorisée : `https://remy-live.github.io/Rally-/atelier.html`
5. Copiez l'identifiant client (il finit par `.apps.googleusercontent.com`) dans `config.js`, à la ligne `googleClient`. Cette modification peut se faire directement sur GitHub.

`googleCleApi` ne sert qu'à publier depuis Drive, sans GitHub. Si vous la remplissez, limitez cette clé à l'API Drive et au site `https://remy-live.github.io/*`.

## 4. Les photos des joueurs dans Google Drive (facultatif)

Sans rien régler, les photos arrivent dans le tableau de bord, à condition qu'il soit ouvert pendant le rallye : une photo non reçue au bout de trois heures est perdue. Avec ce script, chaque photo va dans votre Drive, dans un dossier par équipe, même tableau de bord fermé.

1. Sur [script.google.com](https://script.google.com), créez un projet et collez-y le contenu de `outils/recevoir-photos.gs`.
2. En haut du script, choisissez deux mots de passe différents : `MOT_ENVOI` part avec le rallye, `MOT_LECTURE` reste chez vous.
3. **Déployer**, « Nouveau déploiement », type « Application Web ». Exécuter en tant que : **moi**. Qui a accès : **tout le monde**. Google demande une autorisation : c'est votre propre script.
4. Copiez l'adresse qui finit par `/exec` dans l'Atelier : **Réglages**, « Photos et direct », « Mon Google Drive ». Saisissez les deux mots de passe, puis **Essayer**.

Après une modification du script : « Gérer les déploiements », crayon, « Nouvelle version ». L'adresse reste la même.

## 5. Avant le premier vrai rallye

L'appli a été essayée sur des navigateurs d'ordinateur qui imitent un téléphone. Vérifiez ces points avec les vrais appareils, à l'aide du **lien d'essai** (dans « Partager ») : il utilise la vraie position et n'envoie rien.

- [ ] La position se mesure en extérieur, et les étapes se débloquent sur place.
- [ ] La carte suit la marche, le chemin parcouru se dessine, et le tracé suit bien les vrais passages.
- [ ] Un rallye **proposé** a été fait à pied en entier : chaque étape existe, se voit, et porte la mention « C'est vérifié ».
- [ ] Si « Voir les équipes sur la carte » est activé : les participants sont prévenus. Avec des élèves, la direction est d'accord et les familles sont informées.
- [ ] La photo se prend depuis la page, sur iPhone et sur Android.
- [ ] Le lien s'ouvre depuis WhatsApp et Messages, et le QR depuis l'appareil photo.
- [ ] Une photo prise sur un téléphone arrive au tableau de bord.
- [ ] En mode avion, une fois le rallye chargé, on peut encore jouer.
- [ ] Au collège : la tablette ouvre le site, et sa caméra lit un QR.

Le jour J, gardez la fiche organisateur imprimée : elle contient toutes les réponses et tous les codes.

## 6. Quand quelque chose ne va pas

| Ce qui se passe | Quoi faire |
| --- | --- |
| « Ce rallye n'existe plus » juste après la publication | Attendre une minute, puis réessayer. |
| Une énigme est fausse en pleine partie | La corriger, republier. Les téléphones se mettent à jour seuls en gardant les points ; rescanner le départ accélère les choses. |
| Le GPS dit « trop loin » sur place | S'éloigner des murs. Après deux échecs, l'appli propose le code de secours de l'étape. |
| Un QR est arraché | Le mot imprimé dessous, ou le code de secours. |
| Chaque QR lu avec l'appareil photo ouvre un nouvel onglet | C'est normal. La partie suit dans l'onglet qu'on regarde ; le lecteur de QR de la page évite les onglets en trop. |
| Un téléphone est à plat | Sur ce téléphone : Aide, « Continuer sur un autre téléphone ». S'il est déjà éteint : démarrer une partie ailleurs, puis Aide, « Espace organisateur », pour aller à la bonne étape et rendre les points. |
| « Proposer un rallye » trouve peu de lieux | Les serveurs d'OpenStreetMap sont parfois débordés : réessayer plus tard, ou partir du centre d'un bourg. |
| Une équipe n'est pas sur la carte | Elle a refusé, son écran est éteint, ou elle n'a pas bougé. Le téléphone n'envoie sa position qu'écran allumé. |
| Le direct est coupé | L'écran de fin affiche un QR de résultat à scanner depuis le tableau de bord. |

## 7. Ajouter ses musiques

Dans **Réglages**, « Thème et musiques », ajoutez plusieurs fichiers d'un coup. Leur nom les range : `depart 1.mp3`, `marche 2.mp3`, `enigme 1.mp3`, `bonne 1.mp3`, `fin 1.mp3`. S'il y en a plusieurs pour un moment, l'appli en tire une au sort. Dans un rallye public, n'utilisez que des musiques dont vous avez les droits.
