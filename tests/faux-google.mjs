/* Un Google Drive de poche, pour essayer outils/recevoir-photos.gs sans Google */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function scriptGoogle({ envoi = 'mot-envoi', lecture = 'mot-lecture' } = {}) {
  const fichiers = new Map(), proprietes = new Map();
  let n = 0;
  const dossier = (nom) => { const d = { nom, dossiers: new Map(), fichiers: [], getFoldersByName: (x) => { const y = d.dossiers.get(x); let pris = false; return { hasNext: () => !!y && !pris, next: () => { pris = true; return y; } }; }, createFolder: (x) => { const y = dossier(x); d.dossiers.set(x, y); return y; }, createFile: (blob) => { const f = { id: `f${++n}`, blob, description: '', getId: () => f.id, getBlob: () => blob, setDescription: (t) => { f.description = t; } }; d.fichiers.push(f); fichiers.set(f.id, f); return f; } }; return d; };
  const racine = dossier('Mon Drive');
  const signes = (o) => Array.from(o, (x) => (x > 127 ? x - 256 : x)); // comme Apps Script : des octets de -128 à 127
  const ctx = vm.createContext({
    console: { error() {} }, JSON, Date, Math, Object, String, Error,
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ texte: t, setMimeType() { return this; } }) },
    DriveApp: { getRootFolder: () => racine, getFileById: (id) => { if (!fichiers.has(id)) throw new Error('inconnu'); return fichiers.get(id); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => proprietes.get(k) ?? null, setProperty: (k, v) => proprietes.set(k, v), deleteProperty: (k) => proprietes.delete(k), getKeys: () => [...proprietes.keys()], getProperties: () => Object.fromEntries(proprietes) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { base64Decode: (t) => signes(Buffer.from(t, 'base64')), base64Encode: (o) => Buffer.from(Uint8Array.from(o, (x) => x & 255)).toString('base64'), newBlob: (o, mime, nom) => ({ nom, getContentType: () => mime, getBytes: () => o }) },
  });
  vm.runInContext(readFileSync(new URL('../outils/recevoir-photos.gs', import.meta.url), 'utf8').replace("'changez-moi'", `'${envoi}'`).replace("'changez-moi-aussi'", `'${lecture}'`), ctx);
  return { racine, proprietes, appeler: (corps) => { ctx.recu = { postData: { contents: typeof corps === 'string' ? corps : JSON.stringify(corps) } }; return JSON.parse(vm.runInContext('doPost(recu)', ctx).texte); } };
}
