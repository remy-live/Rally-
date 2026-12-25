/* Le même parcours sur plusieurs appareils : on compare ce qui est ici et ce qui est là-bas, on envoie, on reçoit, et si les deux ont changé on garde les deux.
   Un « espace » sait lister, lire et ecrire ; il y en a un pour Google Drive et un pour GitHub. */
import * as stockage from '../noyau/stockage.js';
import { chiffrer, dechiffrer, comprimer, decomprimer } from '../noyau/paquet.js';
import { identifiant } from '../noyau/dom.js';
import { nettoyer } from '../noyau/format.js';
import { quand } from '../noyau/texte.js';
import { github } from './github.js';

const enc = new TextEncoder(), dec = new TextDecoder();
const BRANCHE = 'brouillons';

/* Le dépôt est public : tout ce qui y est synchronisé est chiffré avec une clé qui ne quitte pas les appareils du créateur */
export function espaceGithub({ jeton, depot, cleSynchro }) {
  const g = github({ jeton, depot });
  let connus = new Map();
  return {
    nom: 'GitHub', code: 'github', pret: () => true,
    async lister() {
      connus = new Map((await g.lister(BRANCHE)).filter((x) => x.chemin.startsWith('atelier/')).map((x) => [x.chemin.slice(8), x]));
      return [...connus].map(([nom, x]) => ({ nom, rev: x.sha, taille: x.taille }));
    },
    async lire(nom) {
      const x = connus.get(nom);
      if (!x) return null;
      try { return await decomprimer(await dechiffrer(await g.lireSha(x.sha), cleSynchro)); } catch (e) { if (e.code) throw e; throw Object.assign(new Error('Ces brouillons ont été chiffrés avec une autre clé. Connectez cet appareil avec le QR de l’autre.'), { code: 'cle' }); }
    },
    async ecrire(fichiers, surProgres) {
      const l = [];
      for (const f of fichiers) l.push({ chemin: `atelier/${f.nom}`, octets: f.octets == null ? null : await chiffrer(await comprimer(f.octets), cleSynchro) });
      const r = await g.deposer(l, { branche: BRANCHE, message: 'Synchronisation de l’Atelier', surProgres, attendus: new Map([...connus.values()].map((x) => [x.chemin, x.sha])) });
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k.slice(8), v]));
    },
  };
}

const enOctets = (o) => enc.encode(JSON.stringify(o));
const lireJson = async (espace, nom) => { const o = await espace.lire(nom); return o ? JSON.parse(dec.decode(o)) : null; };
const contenu = (P) => JSON.stringify({ ...P, modifie: 0, publication: 0, retire: 0 });
export const memeContenu = (P, Q) => contenu(P) === contenu(Q);
/* Où en est la publication : son numéro, et un demi de plus si elle a été retirée ensuite */
const rang = (P) => P?.publication?.version || (P?.retire ? P.retire + 0.5 : 0);
/* Sans la clé de publication, les QR déjà imprimés ne marcheraient plus : on garde toujours l'état le plus récent. Rend true si P a repris celui de Q. */
export function garderPublication(P, Q) {
  if (rang(Q) <= rang(P)) return false;
  Object.assign(P, { publication: Q.publication || null, retire: Q.retire || 0 });
  return true;
}
/* Quand un rallye a changé à deux endroits, l'autre version devient un brouillon à part */
export function mettreDeCote(P, maj, maintenant = Date.now()) {
  const copie = { ...structuredClone(P), id: identifiant(10), publication: null, retire: 0, titre: `${P.titre || 'Sans titre'} (autre version, ${quand(maj, maintenant)})` };
  return { id: copie.id, parcours: copie, maj: maintenant, cree: maintenant, sync: {} };
}

/* magasin : là où sont rangés les brouillons de cet appareil (remplaçable pour les essais) */
export async function synchroniser(espace, { magasin = stockage, surProgres = () => {}, maintenant = Date.now() } = {}) {
  const S = magasin, code = espace.code, bilan = { envoyes: 0, recus: 0, conflits: [], supprimes: 0, ids: [] };
  surProgres('Comparaison…');
  const la = new Map((await espace.lister()).map((x) => [x.nom, x])), ici = new Map((await S.lireTout('brouillons')).map((b) => [b.id, b]));

  /* Parcours supprimés, ici ou ailleurs */
  const morts = { ...(await S.lire('reglages', 'supprimes'))?.valeur }, avant = JSON.stringify(morts);
  if (la.has('supprimes.json')) for (const [id, t] of Object.entries((await lireJson(espace, 'supprimes.json')) || {})) morts[id] = Math.max(t, morts[id] || 0);

  const aEnvoyer = [], marques = [];
  const idsLa = [...la.keys()].map((n) => /^parcours-(.+)\.json$/.exec(n)?.[1]).filter(Boolean);
  for (const id of new Set([...ici.keys(), ...idsLa])) {
    const b = ici.get(id), nom = `parcours-${id}.json`, r = la.get(nom), s = b?.sync?.[code];
    // Supprimé quelque part, mais modifié ensuite ailleurs ? Alors il revient.
    if (morts[id] && r && (!b || b.maj <= morts[id]) && ((await lireJson(espace, nom))?.maj || 0) > morts[id]) delete morts[id];
    if (morts[id] && (!b || b.maj <= morts[id])) {
      if (b) { await S.effacer('brouillons', id); bilan.supprimes++; }
      if (r) aEnvoyer.push({ nom, octets: null });
      continue;
    }
    if (morts[id]) delete morts[id];
    if (!r) { if (b) marques.push(b); continue; }
    if (b && s?.rev === r.rev) { if (b.maj > s.maj) marques.push(b); continue; }
    surProgres(`Réception de « ${b?.parcours?.titre || 'un parcours'} »…`);
    const d = await lireJson(espace, nom);
    if (!d?.parcours) continue;
    const P = nettoyer(d.parcours);
    const change = b && (!s || b.maj > s.maj);
    await recevoirMedias(P);
    if (change && !memeContenu(b.parcours, P)) {
      // Les deux ont changé : la version d'ailleurs devient une copie, la nôtre garde sa place
      const c = mettreDeCote(P, d.maj, maintenant);
      await S.ecrire('brouillons', c);
      if (garderPublication(b.parcours, P)) await S.modifier('brouillons', id, (v) => { if (v) garderPublication(v.parcours, P); return v; });
      bilan.conflits.push(c.parcours.titre);
      marques.push(b, c);
      continue;
    }
    // Notre publication est plus récente : l'autre appareil doit la recevoir
    const rendre = garderPublication(P, b?.parcours), maj = rendre ? maintenant : change ? b.maj : d.maj;
    const neuf = { ...b, id, parcours: P, maj, cree: b?.cree || d.maj, sync: { ...b?.sync, [code]: { rev: r.rev, maj } } };
    let pris = false;
    // Modifié ici pendant la réception : on n'écrase rien, la prochaine synchro verra que les deux ont changé
    await S.modifier('brouillons', id, (v) => { pris = v?.maj === b?.maj; return pris ? neuf : null; });
    if (!pris) continue;
    if (rendre) marques.push(neuf);
    if (maj !== b?.maj) bilan.ids.push(id);
    if (!change) bilan.recus++;
  }
  async function recevoirMedias(P) {
    const cles = new Set(await S.lireCles('medias'));
    for (const [mid, m] of Object.entries(P.medias)) {
      if (cles.has(mid) || !la.has(`media-${mid}`)) continue;
      surProgres(`Réception de ${m.nom || 'une image'}…`);
      const donnees = await espace.lire(`media-${mid}`);
      if (donnees) await S.ecrire('medias', { id: mid, type: m.type, mime: m.mime, nom: m.nom, donnees, date: maintenant });
    }
  }

  /* Médias d'abord, brouillons ensuite : jamais un parcours sans ses images */
  const vus = new Set();
  for (const b of marques) {
    for (const [mid, m] of Object.entries(b.parcours.medias)) {
      if (la.has(`media-${mid}`) || vus.has(mid)) continue;
      const x = await S.lire('medias', mid);
      if (x) { vus.add(mid); aEnvoyer.push({ nom: `media-${mid}`, octets: x.donnees instanceof Uint8Array ? x.donnees : new Uint8Array(x.donnees), mime: m.mime }); }
    }
  }
  for (const b of marques) aEnvoyer.push({ nom: `parcours-${b.id}.json`, octets: enOctets({ v: 1, id: b.id, maj: b.maj, parcours: b.parcours }), mime: 'application/json', b });

  /* La banque d'énigmes personnelle : la version la plus récente de chaque énigme gagne */
  const banqueIci = new Map((await S.lireTout('banque')).map((x) => [x.id, x])), rb = la.get('banque.json'), sb = (await S.lire('reglages', `banque.${code}`))?.valeur;
  let banqueChange = [...banqueIci.values()].some((x) => (x.maj || 0) > (sb?.maj || 0)), banqueLa = null;
  if (rb && rb.rev !== sb?.rev) {
    banqueLa = (await lireJson(espace, 'banque.json')) || [];
    for (const x of banqueLa) { const y = banqueIci.get(x.id); if (!y || (x.maj || 0) > (y.maj || 0)) { banqueIci.set(x.id, x); await S.ecrire('banque', x); } }
    const m = new Map(banqueLa.map((x) => [x.id, x.maj]));
    banqueChange = [...banqueIci.values()].some((x) => (x.maj || 0) > (m.get(x.id) || 0));
  }
  if (banqueChange && banqueIci.size) aEnvoyer.push({ nom: 'banque.json', octets: enOctets([...banqueIci.values()]), mime: 'application/json' });
  if (JSON.stringify(morts) !== avant || (Object.keys(morts).length && !la.has('supprimes.json'))) {
    await S.ecrire('reglages', { cle: 'supprimes', valeur: morts });
    if (Object.keys(morts).length) aEnvoyer.push({ nom: 'supprimes.json', octets: enOctets(morts), mime: 'application/json' });
  }

  if (aEnvoyer.length) {
    surProgres('Envoi…');
    const revs = await espace.ecrire(aEnvoyer.map(({ nom, octets, mime }) => ({ nom, octets, mime })), (i, n) => surProgres(`Envoi ${Math.min(i + 1, n)} sur ${n}…`));
    for (const f of aEnvoyer) {
      if (!f.b) continue;
      // Il a pu changer, ou être supprimé, pendant l'envoi : on ne touche qu'au repère
      await S.modifier('brouillons', f.b.id, (v) => v && { ...v, sync: { ...v.sync, [code]: { rev: revs[f.nom], maj: f.b.maj } } });
      bilan.envoyes++;
    }
    if (revs['banque.json']) await S.ecrire('reglages', { cle: `banque.${code}`, valeur: { rev: revs['banque.json'], maj: maintenant } });
  }
  if (!banqueChange && rb && rb.rev !== sb?.rev) await S.ecrire('reglages', { cle: `banque.${code}`, valeur: { rev: rb.rev, maj: maintenant } });
  return bilan;
}

/* À noter quand on supprime un brouillon, pour qu'il disparaisse aussi des autres appareils */
export async function noterSuppression(id, magasin = stockage) {
  const m = (await magasin.lire('reglages', 'supprimes'))?.valeur || {};
  await magasin.ecrire('reglages', { cle: 'supprimes', valeur: { ...m, [id]: Date.now() } });
}
