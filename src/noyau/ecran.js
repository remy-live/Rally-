/* Empêcher l'écran de s'éteindre. Rend la fonction qui le relâche. */
export function garderAllume() {
  let verrou = null, fini = false;
  const prendre = async () => {
    if (fini || document.visibilityState !== 'visible') return;
    try { verrou = await navigator.wakeLock?.request('screen'); if (fini) verrou?.release(); } catch { /* refusé (batterie faible…) : tant pis */ }
  };
  document.addEventListener('visibilitychange', prendre);
  prendre();
  return () => { fini = true; document.removeEventListener('visibilitychange', prendre); verrou?.release?.().catch?.(() => {}); };
}
