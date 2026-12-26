/* L'appli gardée dans l'appareil (elle s'ouvre sans réseau) et ses mises à jour.
   Une nouvelle version s'installe en silence, puis la page se recharge seule si personne n'est en train de jouer, d'écrire ou de se servir d'une fenêtre ouverte. */
import { message } from './dom.js';
import { t } from './langue.js';
import { local } from './stockage.js';

export async function garderHorsLigne({ occupe = () => false, liste = null } = {}) {
  if (!('serviceWorker' in navigator) || !window.isSecureContext || (/^(localhost|127\.)/.test(location.hostname) && !local.lire('sw'))) return;
  const avait = !!navigator.serviceWorker.controller;
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avait && !recharge) { recharge = true; location.reload(); } });
  try {
    const r = await navigator.serviceWorker.register('sw.js');
    const activer = (w) => { if (!occupe() && !document.querySelector('dialog[open]')) return w.postMessage('activer'); return message(t('Une nouvelle version de l’appli est prête.'), { action: t('Mettre à jour'), surAction: () => w.postMessage('activer'), duree: 12000 }); };
    if (r.waiting && avait) activer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) activer(w); }); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine !== false) r.update().catch(() => {}); });
    // L'Atelier demande aussi la carte et la banque d'énigmes, trop lourdes pour les joueurs
    if (liste) navigator.serviceWorker.ready.then((x) => x.active?.postMessage(liste));
  } catch (e) { console.warn('Hors ligne', e); }
}
