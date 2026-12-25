/* Photos rangées dans le Drive de l'organisateur par le petit script Google fourni (outils/recevoir-photos.gs). */
import { versB64, depuisB64 } from '../noyau/paquet.js';
import { reglage, reglerValeur } from '../noyau/stockage.js';

export const adresseScriptOk = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(String(u || '').trim());

/* Envoi en texte simple : pas de vérification préalable du navigateur, que Google Apps Script ne sait pas traiter */
async function appeler(url, corps) {
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(corps), redirect: 'follow' });
  if (!r.ok) throw new Error(`script ${r.status}`);
  const j = await r.json();
  if (!j.ok) throw Object.assign(new Error(j.erreur || 'script'), { code: j.code });
  return j;
}
export const envoyerAuScript = (P, meta, octets) => appeler(P.options.urlEnvoi, { action: 'photo', cle: P.options.cleEnvoi, parcours: P.id, titre: P.titre, ...meta, donnees: versB64(octets) });
/* Le mot de passe de lecture ne part jamais avec le rallye : seuls les appareils de l'organisateur le connaissent */
export const motLecture = async (url) => (await reglage('lectures', {}))[url] || '';
export async function retenirLecture(url, mot) {
  const l = await reglage('lectures', {});
  if (mot) l[url] = mot; else delete l[url];
  await reglerValeur('lectures', l);
}
export const listerDuScript = (P, lecture) => appeler(P.options.urlEnvoi, { action: 'liste', cle: lecture, parcours: P.id }).then((j) => j.photos || []);
export const lireDuScript = (P, lecture, id) => appeler(P.options.urlEnvoi, { action: 'lire', cle: lecture, parcours: P.id, id }).then((j) => ({ octets: depuisB64(j.donnees), mime: j.mime }));
export const essayerScript = (url, cle, lecture) => appeler(url, { action: 'essai', cle, lecture });
