/* Les comptes du créateur : GitHub pour publier, GitHub ou Google Drive pour retrouver ses rallyes sur tous ses appareils. */
import { h, icone, bouton, message, dialogue, confirmer, copier, differer, demander, attendre } from '../noyau/dom.js';
import { reglage, reglerValeur } from '../noyau/stockage.js';
import { cleNouvelle, compacter, decompacter } from '../noyau/paquet.js';
import { qrSvg, scanner } from '../noyau/qr.js';
import { quand } from '../noyau/texte.js';
import { github, pageNouveauDepot, pageNouveauJeton } from '../services/github.js';
import { driveConfigure, driveOuvert, connecterDrive, preparerDrive, espaceDrive, oublierDrive } from '../services/drive.js';
import { espaceGithub, synchroniser } from '../services/synchro.js';
import config from '../../config.js';

let compte = { github: null, espace: null, dernier: 0 }, etat = 'repos', detail = '', enCours = null;
const abonnes = new Set();
/* f(état, détail) ; l'état « recu » donne la liste des rallyes mis à jour par un autre appareil */
export const surSynchro = (f) => { abonnes.add(f); return () => abonnes.delete(f); };
const dire = (e, d = '') => { etat = e; detail = d; abonnes.forEach((f) => f(e, d)); };
export const etatSynchro = () => ({ etat: !compte.espace ? 'aucun' : compte.espace === 'drive' && !driveOuvert() ? 'expire' : etat, detail, dernier: compte.dernier, espace: compte.espace });
export const compteGithub = () => compte.github;
const garder = () => reglerValeur('compte', compte);

export async function chargerCompte() {
  compte = { github: null, espace: null, dernier: 0, ...(await reglage('compte', {})) };
  if (compte.espace === 'drive') preparerDrive();
}

/* ---------- Synchroniser ---------- */
const espace = () => (compte.espace === 'github' && compte.github ? espaceGithub(compte.github) : compte.espace === 'drive' && driveOuvert() ? espaceDrive() : null);
/* Une seule synchro à la fois ; rend le bilan, ou null si rien n'est connecté */
export function lancerSynchro({ bavard = false } = {}) {
  if (enCours) return enCours;
  const E = espace();
  if (!E || navigator.onLine === false) { if (bavard) message(E ? 'Pas de réseau pour l’instant.' : 'Connectez-vous pour synchroniser.'); return Promise.resolve(null); }
  dire('marche');
  // Deux appareils qui envoient au même moment : le second relit, puis recommence
  const essayer = (n) => synchroniser(E, { surProgres: (x) => dire('marche', x) }).catch((e) => { if (e.code !== 'conflit' || !n) throw e; return attendre(1500).then(() => essayer(n - 1)); });
  enCours = essayer(2).then(async (b) => {
    compte.dernier = Date.now();
    await garder();
    dire('repos');
    if (b.ids.length) abonnes.forEach((f) => f('recu', b.ids));
    if (b.conflits.length) dialogue({ titre: 'Deux versions différentes', corps: [h('p', 'Ce rallye a changé ici et sur un autre appareil. Rien n’est perdu : l’autre version est à côté, dans votre liste.'), h('ul', b.conflits.map((x) => h('li', x)))] });
    else if (bavard) message(b.recus || b.envoyes || b.supprimes ? `Synchronisé : ${[b.envoyes && `${b.envoyes} envoyé${b.envoyes > 1 ? 's' : ''}`, b.recus && `${b.recus} reçu${b.recus > 1 ? 's' : ''}`, b.supprimes && `${b.supprimes} supprimé${b.supprimes > 1 ? 's' : ''}`].filter(Boolean).join(', ')}.` : 'Tout est déjà à jour.', { type: 'succes' });
    return b;
  }).catch((e) => {
    console.warn('Synchro', e);
    dire('echec', e.message);
    if (bavard || ['jeton', 'droits', 'depot', 'cle', 'plein'].includes(e.code)) message(e.message, { type: 'erreur', duree: 6000 });
    return null;
  }).finally(() => { enCours = null; });
  return enCours;
}
/* Après chaque modification, on attend une minute de calme avant d'envoyer */
export const synchroBientot = differer(() => lancerSynchro(), 45000);

/* ---------- Connexion à GitHub ---------- */
export function connecterGithub() {
  return dialogue({
    titre: 'Connecter GitHub', large: true, boutons: [],
    corps: (fermer) => {
      const depot = h('input', { class: 'champ', value: compte.github?.depot || config.depotParcours, maxlength: 120, 'aria-label': 'Dépôt des parcours', autocapitalize: 'off', spellcheck: 'false' });
      const jeton = h('input', { class: 'champ', type: 'password', placeholder: 'github_pat_…', maxlength: 300, autocomplete: 'off', 'aria-label': 'Jeton GitHub' });
      const l1 = h('a', { class: 'btn secondaire petit', target: '_blank', rel: 'noopener' }, icone('external-link', 18), h('span', 'Créer le dépôt')), l2 = h('a', { class: 'btn secondaire petit', target: '_blank', rel: 'noopener' }, icone('external-link', 18), h('span', 'Créer le jeton'));
      const maj = () => { l1.href = pageNouveauDepot(depot.value.trim()); l2.href = pageNouveauJeton(depot.value.trim()); };
      depot.oninput = maj;
      maj();
      const erreur = h('p', { class: 'note', hidden: true }), b = h('button', { type: 'submit', class: 'btn' }, 'Connecter');
      return h('form', { class: 'etapes-connexion', onsubmit: async (e) => {
        e.preventDefault();
        const d = depot.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), j = jeton.value.trim();
        erreur.hidden = true;
        if (!/^[\w.-]+\/[\w.-]+$/.test(d)) { erreur.hidden = false; erreur.textContent = 'Le dépôt s’écrit « compte/nom ».'; return; }
        if (!j) { jeton.focus(); return; }
        b.disabled = true;
        b.textContent = 'Vérification…';
        try {
          const v = await github({ jeton: j, depot: d }).verifier();
          if (v.prive) throw new Error('Ce dépôt est privé : les joueurs ne pourraient rien charger. Il doit être public (les parcours y sont chiffrés).');
          compte.github = { jeton: j, depot: d, cleSynchro: compte.github?.cleSynchro || cleNouvelle() };
          if (!compte.espace) compte.espace = 'github';
          await garder();
          dire('repos');
          message('GitHub est connecté sur cet appareil.', { type: 'succes' });
          fermer(true);
          lancerSynchro();
        } catch (x) { erreur.hidden = false; erreur.textContent = x.message; } finally { b.disabled = false; b.textContent = 'Connecter'; }
      } }, h('p', 'À faire une seule fois, sur un ordinateur de préférence. Les autres appareils se connecteront avec un QR.'),
      h('ol', h('li', h('b', 'Le dépôt des parcours'), h('p', { class: 'aide' }, 'Public et vide. Les parcours y sont chiffrés : la clé reste dans les liens que vous donnez.'), depot, l1),
        h('li', h('b', 'Le jeton'), h('p', { class: 'aide' }, 'La page s’ouvre déjà remplie. Choisissez « Only select repositories », puis ce dépôt, vérifiez « Contents : Read and write », et créez le jeton.'), l2),
        h('li', h('b', 'Collez le jeton ici'), h('p', { class: 'aide' }, 'Il reste dans cet appareil et ne sert qu’à ce dépôt.'), jeton)), erreur, h('div', { class: 'boite-pied' }, b));
    },
  });
}

/* ---------- Un autre appareil ---------- */
const MARQUE = 'RALLYE-COMPTE:';
async function montrerCompte() {
  const code = MARQUE + (await compacter({ g: compte.github, e: compte.espace, l: await reglage('lectures', undefined) }));
  return dialogue({ titre: 'Connecter un autre appareil', corps: [h('p', 'Sur l’autre appareil, ouvrez l’Atelier, puis Compte, puis « J’ai déjà un appareil connecté », et scannez ce QR.'), h('div', { class: 'qr-cadre' }, await qrSvg(code, { correction: 'L' })), h('p', { class: 'note' }, icone('triangle-alert', 20), 'Ce QR donne accès à vos rallyes : ne le montrez à personne, ne le photographiez pas.')], boutons: [{ texte: 'Copier le code', valeur: 'copier', classe: 'secondaire' }, { texte: 'Fermer', valeur: null }] }).then((v) => v === 'copier' && copier(code, 'Code copié. Collez-le sur l’autre appareil, puis effacez-le.'));
}
async function recevoirCompte() {
  const m = await dialogue({ titre: 'J’ai déjà un appareil connecté', corps: h('p', 'Sur l’appareil déjà connecté : Compte, puis « Connecter un autre appareil ».'), boutons: [{ texte: 'Coller le code', valeur: 'coller', classe: 'secondaire' }, { texte: 'Scanner le QR', valeur: 'scan', icone: 'scan-qr-code' }] });
  const texte = m === 'scan' ? await scanner({ titre: 'Le QR de l’autre appareil', accepter: (x) => x.startsWith(MARQUE) || 'Ce QR n’est pas celui d’un compte.' }) : m === 'coller' ? await demander('Collez le code copié sur l’autre appareil', { titre: 'Coller le code', max: 3000 }) : null;
  if (!texte) return false;
  try {
    const c = await decompacter(texte.trim().slice(MARQUE.length));
    if (c.g?.jeton) compte.github = c.g;
    compte.espace = c.e || 'github';
    if (c.l && typeof c.l === 'object') await reglerValeur('lectures', { ...(await reglage('lectures', {})), ...c.l });
    await garder();
    message('Cet appareil est connecté. Vos rallyes arrivent.', { type: 'succes' });
    await lancerSynchro({ bavard: true });
    return true;
  } catch (e) { console.warn(e); message('Ce code est incomplet ou abîmé.', { type: 'erreur' }); return false; }
}

/* ---------- La boîte « Compte » ---------- */
export function ouvrirComptes(surChange = () => {}) {
  return dialogue({
    titre: 'Compte et synchronisation', large: true, boutons: [{ texte: 'Fermer', valeur: true }],
    corps: (_, d) => {
      const z = h('div', { class: 'comptes' });
      const dessiner = () => {
        const s = etatSynchro(), g = compte.github;
        const choisir = async (e) => { compte.espace = e; await garder(); dessiner(); surChange(); lancerSynchro({ bavard: true }).then(dessiner); };
        z.replaceChildren(...[
          h('section', h('h3', icone('refresh-cw', 20), 'Sur tous mes appareils'), h('p', { class: 'aide' }, 'Commencez un rallye sur l’iPhone, finissez-le sur l’ordinateur. Choisissez où ranger vos brouillons et vos photos.'),
            h('div', { class: 'espaces' },
              carteEspace('github', 'GitHub', g ? `Chiffrés dans ${g.depot}` : 'Avec le même jeton que la publication', !!g, async () => { if (!g && !(await connecterGithub())) return; choisir('github'); }),
              carteEspace('drive', 'Google Drive', !driveConfigure() ? 'À activer une fois par le propriétaire du site' : driveOuvert() ? 'Dans le dossier « Rallye » de votre Drive' : compte.espace === 'drive' ? 'Reconnexion nécessaire' : 'Dans un dossier « Rallye » de votre Drive', driveOuvert(), async () => {
                if (!driveConfigure()) return dialogue({ titre: 'Google Drive', corps: h('p', 'La connexion Google demande un « identifiant client », gratuit, à créer une seule fois. La marche à suivre est dans le fichier MISE-EN-ROUTE.md. En attendant, GitHub fait la même chose.') });
                try { await connecterDrive(); choisir('drive'); } catch (e) { message(e.message, { type: 'erreur', duree: 6000 }); }
                return undefined;
              })),
            compte.espace && h('div', { class: 'rang' }, bouton('Synchroniser maintenant', { icone: 'refresh-cw', classe: 'secondaire petit', onclick: () => (compte.espace === 'drive' && !driveOuvert() ? connecterDrive().catch((e) => message(e.message, { type: 'erreur' })) : Promise.resolve()).then(() => lancerSynchro({ bavard: true })).then(() => { dessiner(); surChange(); }) }), h('span', { class: 'aide' }, s.etat === 'echec' ? s.detail : compte.dernier ? `Dernière fois : ${quand(compte.dernier)}` : ''), bouton('Arrêter', { classe: 'discret petit', onclick: async () => { if (await confirmer('Les rallyes restent dans cet appareil, mais ne seront plus envoyés aux autres.', { titre: 'Arrêter la synchronisation', ok: 'Arrêter' })) { if (compte.espace === 'drive') oublierDrive(); compte.espace = null; await garder(); dessiner(); surChange(); } } }))),
          h('section', h('h3', icone('laptop', 20), 'Un autre appareil'), h('div', { class: 'rang' }, bouton('Connecter un autre appareil', { icone: 'qr-code', classe: 'secondaire', disabled: !g, onclick: montrerCompte }), bouton('J’ai déjà un appareil connecté', { icone: 'scan-qr-code', classe: 'secondaire', onclick: async () => { if (await recevoirCompte()) { dessiner(); surChange(); } } })), !g && h('p', { class: 'aide' }, 'Avec Google Drive seul, connectez-vous simplement au même compte Google sur l’autre appareil.')),
          h('section', h('h3', icone('globe', 20), 'Publier'), g ? [h('p', h('span', { class: 'pastille ok' }, icone('check', 16), 'Connecté'), ` ${g.depot}`), h('div', { class: 'rang' }, bouton('Changer de jeton', { icone: 'key-round', classe: 'secondaire petit', onclick: async () => { if (await connecterGithub()) dessiner(); } }), bouton('Déconnecter', { icone: 'log-out', classe: 'discret petit', onclick: async () => { if (await confirmer('Le jeton sera effacé de cet appareil. Vos rallyes restent ici, et les rallyes publiés restent en ligne.', { titre: 'Déconnecter GitHub', ok: 'Déconnecter' })) { compte.github = null; if (compte.espace === 'github') compte.espace = null; await garder(); dessiner(); surChange(); } } }))]
            : [h('p', { class: 'aide' }, 'GitHub héberge gratuitement les rallyes publiés. Vos joueurs, eux, n’ont besoin d’aucun compte.'), bouton('Connecter GitHub', { icone: 'link', onclick: async () => { if (await connecterGithub()) { dessiner(); surChange(); } } })]),
        ]);
      };
      const carteEspace = (k, nom, aide, pret, faire) => h('button', { type: 'button', 'aria-pressed': String(compte.espace === k), onclick: faire }, icone(k === 'drive' ? 'cloud' : 'folder-open', 26), h('span', h('b', nom), h('small', aide)), compte.espace === k && icone(pret ? 'circle-check' : 'triangle-alert', 22));
      dessiner();
      d.addEventListener('close', surSynchro(() => dessiner()));
      return z;
    },
  });
}
