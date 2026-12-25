/* Un parcours et ses médias dans un seul fichier « .rallye », chiffré ou non.
   Forme : « RLY1 », un octet d'options (1 = chiffré), puis le contenu (ou 12 octets de départ + le contenu chiffré en AES-GCM).
   Contenu : un octet (1 = texte compressé), la longueur du texte sur 4 octets, le texte JSON, puis les médias bout à bout. */

const MAGIE = [0x52, 0x4c, 0x59, 0x31];
const enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- base64 pour les liens ---------- */
export function versB64(octets) {
  const o = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  let s = '';
  for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
  return btoa(s);
}
export function depuisB64(b) {
  const s = atob(String(b).replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, ''));
  const o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return o;
}
export const versB64url = (o) => versB64(o).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* ---------- Compression (absente des vieux navigateurs : on s'en passe) ---------- */
const peutComprimer = () => typeof CompressionStream !== 'undefined';
async function passer(octets, flux) {
  return new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(flux)).arrayBuffer());
}
export const comprimer = (o) => passer(o, new CompressionStream('deflate-raw'));
export const decomprimer = (o) => passer(o, new DecompressionStream('deflate-raw'));

/* ---------- Chiffrement ---------- */
export const cleNouvelle = () => versB64url(crypto.getRandomValues(new Uint8Array(16)));
const cles = new Map();
function importer(cle) {
  if (!cles.has(cle)) cles.set(cle, crypto.subtle.importKey('raw', depuisB64(cle), 'AES-GCM', false, ['encrypt', 'decrypt']));
  return cles.get(cle);
}
export async function chiffrer(octets, cle) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importer(cle), octets));
  const r = new Uint8Array(12 + c.length);
  r.set(iv);
  r.set(c, 12);
  return r;
}
export async function dechiffrer(octets, cle) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: octets.subarray(0, 12) }, await importer(cle), octets.subarray(12)));
}

/* ---------- Le fichier ---------- */
/* medias : [{ id, type, mime, nom, donnees: Uint8Array | ArrayBuffer }] */
export async function empaqueter({ parcours, medias = [], extra }, cle) {
  const liste = medias.map((m) => ({ ...m, donnees: m.donnees instanceof Uint8Array ? m.donnees : new Uint8Array(m.donnees) }));
  let texte = enc.encode(JSON.stringify({ p: parcours, x: extra, m: liste.map((m) => ({ id: m.id, t: m.type, mime: m.mime, nom: m.nom, n: m.donnees.length })) }));
  let compresse = 0;
  if (peutComprimer()) {
    texte = await comprimer(texte);
    compresse = 1;
  }
  const total = 5 + texte.length + liste.reduce((s, m) => s + m.donnees.length, 0);
  const c = new Uint8Array(total);
  c[0] = compresse;
  new DataView(c.buffer).setUint32(1, texte.length);
  c.set(texte, 5);
  let pos = 5 + texte.length;
  for (const m of liste) { c.set(m.donnees, pos); pos += m.donnees.length; }
  const corps = cle ? await chiffrer(c, cle) : c;
  const f = new Uint8Array(5 + corps.length);
  f.set(MAGIE);
  f[4] = cle ? 1 : 0;
  f.set(corps, 5);
  return f;
}

export async function depaqueter(octets, cle) {
  const o = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  if (!MAGIE.every((x, i) => o[i] === x)) throw new Error('format');
  let c = o.subarray(5);
  if (o[4] & 1) {
    if (!cle) throw new Error('cle');
    try {
      c = await dechiffrer(c, cle);
    } catch {
      throw new Error('cle');
    }
  }
  const n = new DataView(c.buffer, c.byteOffset, c.byteLength).getUint32(1);
  let texte = c.subarray(5, 5 + n);
  if (c[0] === 1) {
    if (!peutComprimer()) throw new Error('navigateur');
    texte = await decomprimer(texte);
  }
  const j = JSON.parse(dec.decode(texte));
  let pos = 5 + n;
  const medias = (j.m || []).map((m) => {
    const donnees = c.slice(pos, pos + m.n);
    pos += m.n;
    return { id: m.id, type: m.t, mime: m.mime, nom: m.nom, donnees };
  });
  return { parcours: j.p, medias, extra: j.x };
}

/* ---------- Petits objets dans un lien ou un QR ---------- */
export async function compacter(objet) {
  const t = enc.encode(JSON.stringify(objet));
  return peutComprimer() ? 'z' + versB64url(await comprimer(t)) : 'j' + versB64url(t);
}
export async function decompacter(texte) {
  const o = depuisB64(String(texte).slice(1));
  return JSON.parse(dec.decode(texte[0] === 'z' ? await decomprimer(o) : o));
}

/* Messages chiffrés pour le direct (le service relais ne peut pas les lire) */
export const chiffrerTexte = async (objet, cle) => versB64url(await chiffrer(enc.encode(JSON.stringify(objet)), cle));
export const dechiffrerTexte = async (texte, cle) => JSON.parse(dec.decode(await dechiffrer(depuisB64(texte), cle)));
