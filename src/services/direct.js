/* Le direct : scores, commandes de l'organisateur, votes et photos passent par un service relais (ntfy.sh par défaut), chiffrés avec la clé du parcours.
   Le relais ne voit que du bruit. Il garde les messages 12 heures et les photos 3 heures, puis les oublie ; les positions, elles, ne sont jamais gardées. */
import config from '../../config.js';
import { chiffrerTexte, dechiffrerTexte, chiffrer, dechiffrer, versB64url } from '../noyau/paquet.js';

export async function salonDe(idParcours, cle) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`rallye/${idParcours}/${cle}`)));
  return 'rallye' + versB64url(h.subarray(0, 21)).replace(/[-_]/g, 'x');
}
const relais = () => config.relais.replace(/\/$/, '');

/* Rend { publier, envoyerFichier, lireFichier, ecouter, fermer, etat } */
export async function ouvrirDirect({ id, cle, surMessage, surEtat, depuis = '12h', ecouter = true }) {
  const salon = await salonDe(id, cle), vus = new Set();
  let es = null, ferme = false, tCoupe = null, dernier = depuis, delai = 3000, minuterie = null, etat = 'attente', file = Promise.resolve(), pause = 0;
  const dire = (e) => { if (e !== etat) { etat = e; surEtat?.(e); } };

  async function recevoir(texte) {
    let m;
    try { m = JSON.parse(texte); } catch { return; }
    if (m.event !== 'message' || vus.has(m.id)) return;
    vus.add(m.id);
    dernier = m.id;
    try { surMessage?.(await dechiffrerTexte(m.message, cle), { t: m.time * 1000, fichier: m.attachment?.url || null }); } catch { /* message d'un autre, ou abîmé */ }
  }
  function brancher() {
    if (ferme || !ecouter || typeof EventSource === 'undefined') return;
    clearTimeout(minuterie);
    es?.close();
    es = new EventSource(`${relais()}/${salon}/sse?since=${encodeURIComponent(dernier)}`);
    es.onopen = () => { delai = 3000; clearTimeout(tCoupe); tCoupe = null; dire('ouvert'); };
    es.onmessage = (e) => recevoir(e.data);
    es.onerror = () => {
      // Une coupure de quelques secondes est normale : on ne l'annonce que si elle dure
      tCoupe ||= setTimeout(() => dire('coupe'), 7000);
      es.close();
      minuterie = setTimeout(brancher, delai);
      delai = Math.min(60000, delai * 2);
    };
  }
  const reveil = () => { if (document.visibilityState === 'visible' && (etat !== 'ouvert' || tCoupe)) { delai = 3000; brancher(); } };
  document.addEventListener('visibilitychange', reveil);
  addEventListener('online', reveil);
  brancher();

  /* Un message après l'autre ; si le relais demande d'attendre, on attend */
  async function poster(entetes, corps, methode = 'POST') {
    for (let essai = 0; essai < 3; essai++) {
      if (pause > Date.now()) await new Promise((ok) => setTimeout(ok, pause - Date.now()));
      const r = await fetch(`${relais()}/${salon}`, { method: methode, headers: entetes, body: corps });
      if (r.ok) return r.json().catch(() => ({}));
      if (r.status !== 429) throw new Error(`relais ${r.status}`);
      pause = Date.now() + 15000 * (essai + 1);
    }
    throw new Error('relais occupé');
  }
  const enFile = (f) => { const p = file.then(f, f); file = p.catch(() => {}); return p; };
  return {
    salon,
    etat: () => etat,
    /* garder: false : le relais transmet à ceux qui écoutent, sans rien conserver */
    publier: (objet, { garder = true } = {}) => enFile(async () => poster(garder ? {} : { Cache: 'no', Firebase: 'no' }, await chiffrerTexte(objet, cle))),
    /* Une photo : le fichier est chiffré lui aussi */
    envoyerFichier: (objet, octets) => enFile(async () => poster({ Filename: `${objet.id || 'photo'}.bin`, 'X-Message': await chiffrerTexte(objet, cle) }, await chiffrer(octets, cle), 'PUT')),
    lireFichier: async (url) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`fichier ${r.status}`);
      return dechiffrer(new Uint8Array(await r.arrayBuffer()), cle);
    },
    fermer() { ferme = true; clearTimeout(minuterie); clearTimeout(tCoupe); es?.close(); document.removeEventListener('visibilitychange', reveil); removeEventListener('online', reveil); },
  };
}
