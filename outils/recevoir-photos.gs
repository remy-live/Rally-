/**
 * Rallye : range les photos des joueurs dans votre Google Drive.
 *
 * Mise en place, une seule fois (détaillée dans MISE-EN-ROUTE.md) :
 *   1. script.google.com, « Nouveau projet », collez ce fichier à la place du code affiché.
 *   2. Choisissez deux mots de passe ci-dessous, puis enregistrez.
 *   3. « Déployer », « Nouveau déploiement », type « Application Web ».
 *      Exécuter en tant que : moi. Qui a accès : tout le monde.
 *   4. Copiez l'adresse qui finit par /exec dans l'Atelier : Réglages, « Photos et direct ».
 */

/* Il part avec le rallye, dans les téléphones des joueurs : il permet seulement d'envoyer. */
const MOT_ENVOI = 'changez-moi';
/* Il reste chez vous : il permet de voir et de télécharger les photos. */
const MOT_LECTURE = 'changez-moi-aussi';

const DOSSIER = 'Rallye, photos des joueurs';
const POIDS_MAX = 4 * 1024 * 1024;
const PHOTOS_MAX = 1200; // par rallye, pour qu'un petit malin ne remplisse pas votre Drive
const JOURS_GARDES = 60; // au-delà, l'index oublie une photo ; le fichier reste dans le Drive

function doGet() { return repondre({ ok: true, service: 'rallye-photos' }); }

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.action === 'essai') return essai(d);
    if (d.action === 'photo') return ranger(d);
    if (d.action === 'liste') return lister(d);
    if (d.action === 'lire') return lire(d);
    return repondre({ ok: false, erreur: 'action inconnue' });
  } catch (x) {
    console.error(x);
    return repondre({ ok: false, erreur: 'demande illisible ou Drive indisponible' });
  }
}

/* ---------- Les quatre demandes ---------- */
function essai(d) {
  if (MOT_ENVOI === 'changez-moi' || MOT_LECTURE === 'changez-moi-aussi') return repondre({ ok: false, erreur: 'changez les deux mots de passe en haut du script' });
  if (MOT_ENVOI === MOT_LECTURE) return repondre({ ok: false, erreur: 'les deux mots de passe doivent être différents' });
  if (d.cle !== MOT_ENVOI) return refus('envoi');
  if (d.lecture !== MOT_LECTURE) return refus('lecture');
  dossier(DriveApp.getRootFolder(), DOSSIER); // demande aussi l'autorisation d'écrire dans le Drive
  return repondre({ ok: true });
}

function ranger(d) {
  if (d.cle !== MOT_ENVOI || MOT_ENVOI === 'changez-moi') return refus('envoi');
  if (!/^[\w-]{6,40}$/.test(d.id) || !/^[\w-]{4,40}$/.test(d.parcours)) return repondre({ ok: false, erreur: 'identifiant' });
  const octets = Utilities.base64Decode(String(d.donnees || ''));
  if (octets.length < 100 || octets.length > POIDS_MAX) return repondre({ ok: false, erreur: 'poids' });
  const mime = nature(octets);
  if (!mime) return repondre({ ok: false, erreur: 'ce n’est pas une image' });

  const verrou = LockService.getScriptLock();
  verrou.waitLock(25000);
  try {
    const index = PropertiesService.getScriptProperties(), cle = d.parcours + ':' + d.id;
    if (index.getProperty(cle)) return repondre({ ok: true, deja: true }); // renvoyée après une coupure
    const n = index.getKeys().filter(function (k) { return k.indexOf(d.parcours + ':') === 0; }).length;
    if (n >= PHOTOS_MAX) return repondre({ ok: false, erreur: 'trop de photos pour ce rallye' });
    if (n === 0) oublierLesVieilles(index);

    const rallye = dossier(dossier(DriveApp.getRootFolder(), DOSSIER), propre(d.titre || 'Rallye') + ' (' + d.parcours.slice(0, 6) + ')');
    const equipe = dossier(rallye, propre(d.equipe || (d.numero ? 'Équipe ' + d.numero : 'Sans nom')));
    const nom = propre(d.nomFichier || d.id).replace(/\.(jpe?g|png)$/i, '') + (mime === 'image/png' ? '.png' : '.jpg');
    const fichier = equipe.createFile(Utilities.newBlob(octets, mime, nom));
    if (d.legende) fichier.setDescription(String(d.legende).slice(0, 300));
    index.setProperty(cle, JSON.stringify({ id: d.id, partie: texte(d.partie, 40), equipe: texte(d.equipe, 40), o: d.o === 'q' || d.o === 'l' ? d.o : 'e', ref: texte(d.ref, 40), type: texte(d.type, 12), legende: texte(d.legende, 200), date: Date.now(), fichier: fichier.getId() }));
    return repondre({ ok: true });
  } finally { verrou.releaseLock(); }
}

function lister(d) {
  if (d.cle !== MOT_LECTURE || MOT_LECTURE === 'changez-moi-aussi') return refus('lecture');
  const tout = PropertiesService.getScriptProperties().getProperties(), debut = String(d.parcours) + ':';
  return repondre({ ok: true, photos: Object.keys(tout).filter(function (k) { return k.indexOf(debut) === 0; }).map(function (k) { return JSON.parse(tout[k]); }).sort(function (a, b) { return a.date - b.date; }) });
}

function lire(d) {
  if (d.cle !== MOT_LECTURE || MOT_LECTURE === 'changez-moi-aussi') return refus('lecture');
  // Seulement une photo rangée par ce script : jamais un autre fichier de votre Drive
  const x = PropertiesService.getScriptProperties().getProperty(String(d.parcours) + ':' + String(d.id));
  if (!x) return repondre({ ok: false, erreur: 'photo inconnue' });
  const b = DriveApp.getFileById(JSON.parse(x).fichier).getBlob();
  return repondre({ ok: true, mime: b.getContentType(), donnees: Utilities.base64Encode(b.getBytes()) });
}

/* ---------- Outils ---------- */
function repondre(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function refus(lequel) { return repondre({ ok: false, code: lequel, erreur: lequel === 'envoi' ? 'le mot de passe d’envoi n’est pas le bon' : 'le mot de passe de lecture n’est pas le bon' }); }
function dossier(parent, nom) { const l = parent.getFoldersByName(nom); return l.hasNext() ? l.next() : parent.createFolder(nom); }
function texte(x, max) { return String(x == null ? '' : x).slice(0, max); }
function propre(x) { return String(x).replace(/[\\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) || 'Sans nom'; }
/* Les premiers octets ne mentent pas, contrairement au nom du fichier */
function nature(o) {
  const v = o.slice(0, 4).map(function (x) { return x & 255; });
  if (v[0] === 0xff && v[1] === 0xd8 && v[2] === 0xff) return 'image/jpeg';
  if (v[0] === 0x89 && v[1] === 0x50 && v[2] === 0x4e && v[3] === 0x47) return 'image/png';
  return null;
}
function oublierLesVieilles(index) {
  const tout = index.getProperties(), limite = Date.now() - JOURS_GARDES * 86400000;
  Object.keys(tout).forEach(function (k) { try { if (JSON.parse(tout[k]).date < limite) index.deleteProperty(k); } catch (x) { /* une propriété à vous : on n'y touche pas */ } });
}
