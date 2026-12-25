/* Tout ce qui est gardé dans l'appareil. Une seule base « rallye » ; si le navigateur la refuse (navigation privée…), on garde en mémoire le temps de la visite.
   Les médias sont rangés sous forme d'octets, pas de Blob : Safari a longtemps perdu des Blob. */

const NOM = 'rallye', VERSION = 1;
const MAGASINS = { brouillons: 'id', medias: 'id', paquets: 'id', photos: 'id', envois: 'id', reglages: 'cle', banque: 'id', tableaux: 'id' };

let base = null;
const memoire = new Map(Object.keys(MAGASINS).map((m) => [m, new Map()]));
export let enMemoire = false;

function ouvrir() {
  if (!base) {
    base = new Promise((ok, non) => {
      let r;
      try {
        r = indexedDB.open(NOM, VERSION);
      } catch (e) {
        return non(e);
      }
      r.onupgradeneeded = () => {
        for (const [m, cle] of Object.entries(MAGASINS)) {
          if (r.result.objectStoreNames.contains(m)) continue;
          const s = r.result.createObjectStore(m, { keyPath: cle });
          if (m === 'photos') s.createIndex('partie', 'partie');
        }
      };
      r.onsuccess = () => {
        r.result.onversionchange = () => { r.result.close(); base = null; };
        r.result.onclose = () => { base = null; };
        ok(r.result);
      };
      r.onerror = () => non(r.error);
      setTimeout(() => non(new Error('stockage trop long')), 8000);
    }).catch((e) => {
      console.warn('Stockage indisponible, on garde en mémoire', e);
      enMemoire = true;
      return null;
    });
  }
  return base;
}

async function operation(magasin, mode, faire) {
  for (let essai = 0; essai < 2; essai++) {
    const b = await ouvrir();
    if (!b) return undefined;
    try {
      return await new Promise((ok, non) => {
        const t = b.transaction(magasin, mode);
        const r = faire(t.objectStore(magasin));
        t.oncomplete = () => ok(r ? r.result : undefined);
        t.onerror = () => non(t.error);
        t.onabort = () => non(t.error || new Error('annulé'));
      });
    } catch (e) {
      // iOS ferme parfois la base quand l'appli dort : on la rouvre une fois
      if (essai || e?.name === 'QuotaExceededError') throw e;
      base = null;
    }
  }
}

export async function lire(magasin, cle) {
  await ouvrir();
  if (enMemoire) return memoire.get(magasin).get(cle);
  return operation(magasin, 'readonly', (s) => s.get(cle));
}
export async function lireTout(magasin) {
  await ouvrir();
  if (enMemoire) return [...memoire.get(magasin).values()];
  return operation(magasin, 'readonly', (s) => s.getAll());
}
export async function lireCles(magasin) {
  await ouvrir();
  if (enMemoire) return [...memoire.get(magasin).keys()];
  return operation(magasin, 'readonly', (s) => s.getAllKeys());
}
export async function ecrire(magasin, objet) {
  await ouvrir();
  if (enMemoire) return void memoire.get(magasin).set(objet[MAGASINS[magasin]], objet);
  await operation(magasin, 'readwrite', (s) => { s.put(objet); });
}
/* Lire, changer et réécrire d'un seul tenant, sans que rien ne s'intercale. faire(ancien) rend le ou les objets à écrire, ou rien pour ne pas y toucher. */
export async function modifier(magasin, cle, faire) {
  await ouvrir();
  if (enMemoire) {
    for (const x of [faire(memoire.get(magasin).get(cle))].flat()) if (x) memoire.get(magasin).set(x[MAGASINS[magasin]], x);
    return;
  }
  await operation(magasin, 'readwrite', (s) => {
    const r = s.get(cle);
    r.onsuccess = () => { for (const x of [faire(r.result)].flat()) if (x) s.put(x); };
  });
}
export async function effacer(magasin, cle) {
  await ouvrir();
  if (enMemoire) return void memoire.get(magasin).delete(cle);
  await operation(magasin, 'readwrite', (s) => { s.delete(cle); });
}
export async function photosDe(partie) {
  await ouvrir();
  if (enMemoire) return [...memoire.get('photos').values()].filter((p) => p.partie === partie);
  return operation('photos', 'readonly', (s) => s.index('partie').getAll(partie));
}

/* Petits réglages de l'appareil (jamais partagés avec le parcours) */
export const reglage = async (cle, defaut = null) => (await lire('reglages', cle))?.valeur ?? defaut;
export const reglerValeur = (cle, valeur) => (valeur == null ? effacer('reglages', cle) : ecrire('reglages', { cle, valeur }));

/* Demander au navigateur de ne pas effacer nos données */
export async function proteger() {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* sans gravité */ }
}

/* localStorage peut manquer ou être plein */
export const local = {
  lire(cle, defaut = null) {
    try { const v = localStorage.getItem('rallye.' + cle); return v == null ? defaut : JSON.parse(v); } catch { return defaut; }
  },
  ecrire(cle, valeur) {
    try { valeur == null ? localStorage.removeItem('rallye.' + cle) : localStorage.setItem('rallye.' + cle, JSON.stringify(valeur)); return true; } catch { return false; }
  },
  cles(prefixe) {
    try { return Object.keys(localStorage).filter((k) => k.startsWith('rallye.' + prefixe)).map((k) => k.slice(7)); } catch { return []; }
  },
};

/* ---------- Médias : adresse à donner à une balise <img>, <audio>… ---------- */
const adresses = new Map();
export function adresseDe(id, mime, donnees) {
  if (!adresses.has(id)) adresses.set(id, URL.createObjectURL(new Blob([donnees], { type: mime || 'application/octet-stream' })));
  return adresses.get(id);
}
export async function adresseMedia(id) {
  if (!id) return null;
  if (adresses.has(id)) return adresses.get(id);
  const m = await lire('medias', id);
  return m ? adresseDe(id, m.mime, m.donnees) : null;
}
export function oublierAdresse(id) {
  const u = adresses.get(id);
  if (u) { URL.revokeObjectURL(u); adresses.delete(id); }
}
