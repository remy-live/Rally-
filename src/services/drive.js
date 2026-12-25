/* Google Drive : un dossier « Rallye » dans le Drive du créateur. L'appli ne voit que les fichiers qu'elle a créés (portée drive.file). */
import config from '../../config.js';

const PORTEE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3', ENVOI = 'https://www.googleapis.com/upload/drive/v3/files';
export const driveConfigure = () => /\.apps\.googleusercontent\.com$/.test(config.googleClient || '');

export class ErreurDrive extends Error {
  constructor(code, texte) { super(texte); this.code = code; }
}
const garder = (j) => { try { j ? sessionStorage.setItem('rallye.google', JSON.stringify(j)) : sessionStorage.removeItem('rallye.google'); } catch { /* tant pis */ } };
let acces = (() => { try { return JSON.parse(sessionStorage.getItem('rallye.google')); } catch { return null; } })();
export const driveOuvert = () => !!acces && acces.fin > Date.now() + 60000;
export const oublierDrive = () => { if (acces?.jeton) fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(acces.jeton)}`, { method: 'POST' }).catch(() => {}); acces = null; garder(null); };

let lib = null;
const charger = () => (lib ||= new Promise((ok, non) => {
  if (window.google?.accounts?.oauth2) return ok();
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.async = true;
  s.onload = () => ok();
  s.onerror = () => { lib = null; non(new ErreurDrive('reseau', 'La connexion Google ne se charge pas. Vérifiez le réseau.')); };
  document.head.append(s);
}));
/* À appeler avant l'appui sur « Se connecter » : la fenêtre de Google doit s'ouvrir pendant l'appui */
export const preparerDrive = () => driveConfigure() && charger().catch(() => {});

/* Retour de Google quand on a dû quitter la page (appli installée sur iPhone) */
export function retourGoogle() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.get('access_token')) return false;
  const attendu = sessionStorage.getItem('rallye.etatGoogle');
  if (attendu && attendu === p.get('state')) garder(acces = { jeton: p.get('access_token'), fin: Date.now() + (+p.get('expires_in') || 3500) * 1000 });
  history.replaceState(null, '', location.pathname);
  return driveOuvert();
}
function partirChezGoogle(indice) {
  const etat = crypto.randomUUID();
  sessionStorage.setItem('rallye.etatGoogle', etat);
  location.href = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: config.googleClient, redirect_uri: location.origin + location.pathname, response_type: 'token', scope: PORTEE, include_granted_scopes: 'true', state: etat, ...(indice ? { login_hint: indice } : {}) })}`;
  return new Promise(() => {});
}
export async function connecterDrive({ silencieux = false } = {}) {
  if (!driveConfigure()) throw new ErreurDrive('config', 'La connexion Google n’est pas encore réglée. Voir MISE-EN-ROUTE.md.');
  if (driveOuvert()) return true;
  if (!silencieux && navigator.standalone) return partirChezGoogle();
  await charger();
  return new Promise((ok, non) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: config.googleClient, scope: PORTEE, prompt: '',
      callback: (r) => {
        if (r.error || !google.accounts.oauth2.hasGrantedAllScopes(r, PORTEE)) return non(new ErreurDrive('refus', 'Google n’a pas donné l’accès. Cochez bien la case « fichiers créés par cette appli ».'));
        garder(acces = { jeton: r.access_token, fin: Date.now() + (+r.expires_in || 3500) * 1000 });
        ok(true);
      },
      error_callback: (e) => non(new ErreurDrive(e.type === 'popup_closed' ? 'ferme' : 'fenetre', e.type === 'popup_closed' ? 'La fenêtre de Google a été fermée.' : 'La fenêtre de Google est bloquée. Autorisez les fenêtres pour ce site.')),
    });
    c.requestAccessToken();
  });
}
async function appeler(url, options = {}) {
  if (!driveOuvert()) throw new ErreurDrive('expire', 'Reconnectez-vous à Google pour synchroniser.');
  let r;
  try { r = await fetch(url, { ...options, headers: { Authorization: `Bearer ${acces.jeton}`, ...options.headers } }); } catch { throw new ErreurDrive('reseau', 'Google Drive ne répond pas. Vérifiez la connexion.'); }
  if (r.ok) return r;
  const j = await r.json().catch(() => ({})), raison = j.error?.errors?.[0]?.reason || '';
  if (r.status === 401) { acces = null; garder(null); throw new ErreurDrive('expire', 'Reconnectez-vous à Google pour synchroniser.'); }
  if (/storageQuota/i.test(raison)) throw new ErreurDrive('plein', 'Votre Google Drive est plein.');
  throw new ErreurDrive('autre', `Google Drive : ${j.error?.message || r.status}`);
}
const json = (u, o) => appeler(u, o).then((r) => r.json());

let dossiers = new Map();
async function dossier(nom, parent) {
  const k = `${parent || ''}/${nom}`;
  if (dossiers.has(k)) return dossiers.get(k);
  const q = `name='${nom.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parent ? ` and '${parent}' in parents` : ''}`;
  let id = (await json(`${API}/files?${new URLSearchParams({ q, fields: 'files(id)', pageSize: '1', orderBy: 'createdTime' })}`)).files[0]?.id;
  if (!id) id = (await json(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nom, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) })).id;
  dossiers.set(k, id);
  return id;
}
/* Un fichier : création si id est vide, sinon remplacement */
async function envoyer({ id, nom, parent, octets, mime = 'application/octet-stream' }) {
  const limite = 'rallye' + Math.random().toString(36).slice(2), meta = JSON.stringify(id ? { name: nom } : { name: nom, parents: [parent] });
  const corps = new Blob([`--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${limite}\r\nContent-Type: ${mime}\r\n\r\n`, octets, `\r\n--${limite}--`]);
  return json(`${ENVOI}${id ? '/' + id : ''}?uploadType=multipart&fields=id,name,md5Checksum,size`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${limite}` }, body: corps });
}

/* Même forme que les autres espaces de synchro : lister, lire, ecrire, supprimer */
export function espaceDrive() {
  const connus = new Map();
  const parent = () => dossier('Rallye');
  return {
    nom: 'Google Drive', code: 'drive', prive: true,
    pret: driveOuvert,
    async lister() {
      dossiers = new Map();
      const p = await parent();
      connus.clear();
      let page = '';
      do {
        const r = await json(`${API}/files?${new URLSearchParams({ q: `'${p}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`, fields: 'nextPageToken,files(id,name,md5Checksum,size)', pageSize: '1000', ...(page ? { pageToken: page } : {}) })}`);
        r.files.forEach((f) => connus.set(f.name, { id: f.id, rev: f.md5Checksum, taille: +f.size || 0 }));
        page = r.nextPageToken;
      } while (page);
      return [...connus].map(([nom, x]) => ({ nom, rev: x.rev, taille: x.taille }));
    },
    async lire(nom) { const x = connus.get(nom); if (!x) return null; return new Uint8Array(await (await appeler(`${API}/files/${x.id}?alt=media`)).arrayBuffer()); },
    async ecrire(fichiers, surProgres) {
      const p = await parent(), revs = {};
      for (const [i, f] of fichiers.entries()) {
        surProgres?.(i, fichiers.length);
        const x = connus.get(f.nom);
        // Un autre appareil a écrit depuis qu'on a lu : on n'écrase pas son travail
        if (x && /\.json$/.test(f.nom) && (await json(`${API}/files/${x.id}?fields=md5Checksum`)).md5Checksum !== x.rev) throw new ErreurDrive('conflit', 'Le Drive a changé pendant l’envoi. Recommencez.');
        if (f.octets == null) { if (x) { await appeler(`${API}/files/${x.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"trashed":true}' }); connus.delete(f.nom); } continue; }
        const r = await envoyer({ id: x?.id, nom: f.nom, parent: p, octets: f.octets, mime: f.mime });
        connus.set(f.nom, { id: r.id, rev: r.md5Checksum, taille: +r.size || 0 });
        revs[f.nom] = r.md5Checksum;
      }
      return revs;
    },
  };
}

/* Publier depuis Drive, pour un créateur sans compte GitHub : le fichier devient lisible par tous ceux qui ont le lien, mais il est chiffré */
export async function publierSurDrive({ id, nom, octets }) {
  const p = await dossier('Parcours publiés', await dossier('Rallye'));
  const r = await envoyer({ id, nom, parent: p, octets });
  if (!id) await appeler(`${API}/files/${r.id}/permissions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"role":"reader","type":"anyone"}' });
  return r.id;
}
