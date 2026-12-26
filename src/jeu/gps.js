/* La position pendant la partie : une seule écoute du GPS, partagée par la carte, l'arrivée et le chemin parcouru.
   Rien ne sort du téléphone. Le GPS s'éteint quand personne n'écoute. */
import { suivre } from '../noyau/position.js';
import { local } from '../noyau/stockage.js';
import { noterPas, pasDe, longueurPas } from '../noyau/trace.js';

export function gpsDe(jeu) {
  const abonnes = new Set(), simule = !!jeu.simu;
  let arret = null, derniere = null, erreur = null, fini = false, cache = null;
  const recevoir = (p) => {
    derniere = p;
    erreur = null;
    if (p.precision <= 60) jeu.dernierePosition = p;
    if (gps.enregistre && jeu.partie && !jeu.partie.fin && noterPas((jeu.partie.trace ||= []), p, jeu.partie.debut, { simule })) { cache = null; jeu.garder(); }
    abonnes.forEach((f) => f(p));
  };
  const rater = (e) => { erreur = e; abonnes.forEach((f) => f(null, e)); };
  const veiller = () => {
    const utile = !fini && !document.hidden && (abonnes.size > 0 || (jeu.dehors && gps.enregistre && jeu.partie && !jeu.partie.fin));
    if (utile && !arret) arret = suivre(recevoir, rater);
    else if (!utile && arret) { arret(); arret = null; }
  };
  const gps = {
    get derniere() { return derniere; },
    get erreur() { return erreur; },
    ecouter(f) { abonnes.add(f); if (derniere) queueMicrotask(() => abonnes.has(f) && f(derniere)); veiller(); return () => { abonnes.delete(f); veiller(); }; },
    get enregistre() { return local.lire('chemin') !== 'non'; },
    enregistrer(oui) { local.ecrire('chemin', oui ? null : 'non'); veiller(); },
    veiller,
    pas: () => (cache ||= pasDe(jeu.partie?.trace)),
    parcouru: () => longueurPas(jeu.partie?.trace),
    oublier() { if (jeu.partie) { jeu.partie.trace = []; cache = null; jeu.garder(); } },
    /* Après un refus, l'autorisation a pu être rendue : on redemande */
    relancer() { arret?.(); arret = null; erreur = null; veiller(); },
    fermer() { fini = true; veiller(); document.removeEventListener('visibilitychange', veiller); },
  };
  document.addEventListener('visibilitychange', veiller);
  return gps;
}
