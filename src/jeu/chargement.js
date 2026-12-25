/* Trouver un parcours (lien, réseau, mémoire du téléphone, brouillon en répétition) et préparer ses médias. */
import { lire, ecrire, effacer, lireTout, adresseDe, adresseMedia } from '../noyau/stockage.js';
import { depaqueter, decompacter } from '../noyau/paquet.js';
import { nettoyer, versionJoueurs } from '../noyau/format.js';
import { adressesParcours } from '../noyau/liens.js';
import { t } from '../noyau/langue.js';

export class Souci extends Error {
  constructor(texte, code) { super(texte); this.code = code; }
}

/* Télécharge en montrant l'avancement ; essaie chaque adresse à son tour */
export async function telechargerDepuis(adresses, surProgres, delai = 45000) {
  let introuvable = 0;
  for (const u of adresses) {
    const arret = new AbortController(), t0 = setTimeout(() => arret.abort(), delai);
    try {
      const r = await fetch(u, { signal: arret.signal, cache: 'no-store' });
      if (!r.ok) { if (r.status === 404) introuvable++; continue; }
      const total = +r.headers.get('content-length') || 0;
      if (!r.body?.getReader) return new Uint8Array(await r.arrayBuffer());
      const lecteur = r.body.getReader(), bouts = [];
      let n = 0;
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        bouts.push(value);
        n += value.length;
        surProgres?.(n, total);
      }
      const o = new Uint8Array(n);
      let p = 0;
      for (const b of bouts) { o.set(b, p); p += b.length; }
      return o;
    } catch { /* on essaie l'adresse suivante */ } finally { clearTimeout(t0); }
  }
  if (introuvable === adresses.length && introuvable) throw new Souci(t('Ce rallye n’existe plus, ou son lien est incomplet.'), 'introuvable');
  throw new Souci(t('Impossible de charger le rallye. Vérifiez la connexion, puis réessayez.'), 'reseau');
}

const cleDe = (f) => f.p || (f.g ? 'g-' + f.g : null);
async function ouvrir(octets, cle) {
  try {
    const { parcours, medias, extra } = await depaqueter(octets, cle);
    const P = nettoyer(parcours);
    P.version_publiee = extra?.version || 0;
    P.publication = null;
    const m = {};
    for (const x of medias) m[x.id] = adresseDe(x.id, x.mime, x.donnees);
    return { P, medias: m };
  } catch (e) {
    if (e.message === 'cle') throw new Souci(t('Ce lien est incomplet : la fin a été coupée. Redemandez-le ou scannez le QR.'), 'cle');
    if (e.message === 'navigateur') throw new Souci(t('Ce navigateur est trop ancien. Mettez le téléphone à jour, ou essayez avec Chrome.'), 'navigateur');
    throw new Souci(t('Ce fichier n’est pas un rallye.'), 'format');
  }
}

/* f : le fragment du lien. Rend { P, medias, source, frais } */
export async function charger(f, surProgres) {
  if (f.essai) {
    const b = await lire('brouillons', f.essai);
    if (!b) throw new Souci(t('Ce brouillon n’est pas dans cet appareil.'), 'introuvable');
    const P = versionJoueurs(nettoyer(b.parcours)), medias = {};
    for (const id of Object.keys(P.medias)) medias[id] = await adresseMedia(id);
    return { P, medias, source: { essai: f.essai } };
  }
  if (f.demo) {
    const { demonstration } = await import('../../demo/demo.js');
    return { ...(await demonstration()), source: { demo: 1 } };
  }
  if (f.z) {
    let brut;
    try { brut = await decompacter(f.z); } catch { throw new Souci(t('Ce lien est incomplet : la fin a été coupée. Redemandez-le ou scannez le QR.'), 'cle'); }
    return { P: nettoyer(brut), medias: {}, source: { z: f.z } };
  }
  const id = cleDe(f);
  if (!id) throw new Souci(t('Ce lien ne mène à aucun rallye.'), 'introuvable');
  const source = { p: f.p, k: f.k, d: f.d, g: f.g };
  const garde = await lire('paquets', id).catch(() => null);
  if (garde && garde.k === f.k) return { ...(await ouvrir(garde.octets, f.k)), source, frais: false };
  const octets = await telechargerDepuis(adressesParcours(f), surProgres), r = await ouvrir(octets, f.k);
  await ecrire('paquets', { id, k: f.k, d: f.d, g: f.g, octets, version: r.P.version_publiee, titre: r.P.titre, theme: r.P.theme, date: Date.now() }).catch(() => {});
  return { ...r, source, frais: true };
}

/* Y a-t-il une version plus récente en ligne ? On lit d'abord un tout petit fichier qui ne contient que le numéro. */
export async function versionEnLigne(f) {
  if (!f.p) return 0;
  const v = await Promise.all(adressesParcours(f).map((u) => fetch(u.replace('.rallye?', '.json?'), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => +j?.v || 0).catch(() => 0)));
  return Math.max(0, ...v);
}
export async function chercherMiseAJour(f, version) {
  if (!f.p || navigator.onLine === false) return null;
  if ((await versionEnLigne(f)) <= version) return null;
  for (const u of adressesParcours(f)) {
    try {
      const octets = await telechargerDepuis([u]), r = await ouvrir(octets, f.k);
      if (r.P.version_publiee <= version) continue;
      await ecrire('paquets', { id: f.p, k: f.k, d: f.d, octets, version: r.P.version_publiee, titre: r.P.titre, theme: r.P.theme, date: Date.now() }).catch(() => {});
      return r;
    } catch { /* l'autre adresse, peut-être */ }
  }
  return null;
}

/* Les paquets restent 60 jours, sauf s'il y a une partie en cours dessus */
export async function menage(aGarder = []) {
  for (const p of (await lireTout('paquets').catch(() => [])) || []) if (Date.now() - p.date > 60 * 86400000 && !aGarder.includes(p.id)) await effacer('paquets', p.id).catch(() => {});
}
