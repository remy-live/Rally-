/* Le parcours en cours d'édition : modifier, annuler, rétablir, enregistrer tout seul, gérer les médias. */
import { lire, lireTout, lireCles, ecrire, effacer, adresseMedia, adresseDe, oublierAdresse } from '../noyau/stockage.js';
import { nettoyer, nouveauParcours, mediasUtiles } from '../noyau/format.js';
import { identifiant, differer } from '../noyau/dom.js';
import { noterSuppression } from '../services/synchro.js';

const MAX = 80;
export async function ouvrirProjet(id) {
  const b = await lire('brouillons', id);
  if (!b) return null;
  return fabriquer(b);
}
export async function creerProjet(P) {
  const b = { id: P.id, parcours: P, maj: Date.now(), cree: Date.now(), sync: {} };
  await ecrire('brouillons', b);
  return b.id;
}
export const parcoursVide = (reglage) => nouveauParcours(reglage);

function fabriquer(b) {
  let P = nettoyer(b.parcours), passe = [], futur = [], groupe = null, tGroupe = 0, change = false;
  const abonnes = new Set(), urls = new Map();
  const dire = (quoi) => abonnes.forEach((f) => f(quoi));
  const enregistrer = differer(async () => {
    try {
      const neuf = (await lire('brouillons', P.id)) || b;
      P.modifie = Date.now();
      await ecrire('brouillons', { ...neuf, id: P.id, parcours: P, maj: P.modifie });
      change = false;
      dire('enregistre');
    } catch (e) { console.error(e); dire(e?.name === 'QuotaExceededError' ? 'plein' : 'echec'); }
  }, 450);
  const figer = () => JSON.stringify(P);
  const noter = () => { change = true; dire('attente'); enregistrer(); };

  const projet = {
    get P() { return P; },
    get id() { return P.id; },
    get change() { return change; },
    surChange(f) { abonnes.add(f); return () => abonnes.delete(f); },
    /* Toute modification passe par ici. Les frappes dans un même champ (même groupe) s'annulent d'un coup. */
    changer(faire, g = null) {
      const t = Date.now();
      if (!g || g !== groupe || t - tGroupe > 1500) { passe.push(figer()); if (passe.length > MAX) passe.shift(); futur = []; }
      groupe = g;
      tGroupe = t;
      const r = faire(P);
      noter();
      dire('contenu');
      return r;
    },
    /* Sans trace dans l'historique (publication, réglage interne) */
    noter(faire) { faire(P); noter(); },
    peutAnnuler: () => passe.length > 0,
    peutRetablir: () => futur.length > 0,
    annuler() { if (!passe.length) return; futur.push(figer()); P = JSON.parse(passe.pop()); groupe = null; noter(); dire('tout'); },
    retablir() { if (!futur.length) return; passe.push(figer()); P = JSON.parse(futur.pop()); groupe = null; noter(); dire('tout'); },
    async sauver() { enregistrer.vite(); while (change) await new Promise((ok) => setTimeout(ok, 40)); },
    etape: (id) => P.etapes.find((e) => e.id === id) || P.corbeille.find((e) => e.id === id) || null,
    quete: (id) => P.quetes.find((q) => q.id === id) || null,

    /* Médias : les octets vont dans la mémoire de l'appareil, la fiche dans le parcours */
    async ajouterMedia({ octets, type, mime, nom = '', l, h, duree }) {
      const id = identifiant(12), donnees = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
      await ecrire('medias', { id, type, mime, nom, donnees, date: Date.now() });
      P.medias[id] = { type, mime, nom, taille: donnees.length, ...(l ? { l, h } : {}), ...(duree ? { duree } : {}) };
      urls.set(id, adresseDe(id, mime, donnees));
      return id;
    },
    async lireMedia(id) { return lire('medias', id); },
    adresse: async (id) => (id ? urls.get(id) || adresseMedia(id).then((u) => { if (u) urls.set(id, u); return u; }) : null),
    adresseConnue: (id) => urls.get(id) || null,
    async precharger() { await Promise.all(Object.keys(P.medias).map((id) => projet.adresse(id))); },
    poids() { return mediasUtiles(P).reduce((s, id) => s + (P.medias[id]?.taille || 0), 0); },
    async fermer() { await projet.sauver(); abonnes.clear(); },
  };
  return projet;
}

export async function supprimerProjet(id) {
  await effacer('brouillons', id);
  await noterSuppression(id);
}
/* Copie complète, avec de nouveaux identifiants ; les médias sont partagés, ils ne changent jamais */
export async function dupliquerProjet(id) {
  const b = await lire('brouillons', id), P = nettoyer(structuredClone(b.parcours));
  Object.assign(P, { id: identifiant(10), publication: null, titre: `${P.titre || 'Sans titre'} (copie)`, cree: Date.now() });
  return creerProjet(P);
}
/* Médias que plus aucun parcours n'utilise : effacés au bout d'un jour, le temps de pouvoir annuler */
export async function menageMedias() {
  const utiles = new Set((await lireTout('brouillons')).flatMap((b) => Object.keys(b.parcours.medias || {})));
  for (const id of await lireCles('medias')) {
    if (utiles.has(id)) continue;
    const m = await lire('medias', id);
    if (m && Date.now() - (m.date || 0) > 86400000) { await effacer('medias', id); oublierAdresse(id); }
  }
}
/* Retirer du parcours les fiches de médias qui ne servent plus nulle part (corbeille comprise) */
export function nettoyerMedias(P) {
  const s = new Set(mediasUtiles({ ...P, etapes: [...P.etapes, ...P.corbeille] }));
  for (const id of Object.keys(P.medias)) if (!s.has(id)) delete P.medias[id];
}
