/* L'équipe sur la carte de l'organisateur. Seulement si le rallye le prévoit ET si l'équipe a dit oui au départ.
   Un point chiffré, au plus toutes les 45 secondes et seulement si on a bougé ; le relais a l'ordre de ne pas le garder. À la fin, ou dès que l'équipe arrête, le point s'efface. */
import { distance } from '../noyau/position.js';

const ECART = 45000, VIE = 240000, MAX = 110; // le relais gratuit accepte 250 messages par jour et par téléphone, scores et photos compris
export const suiviPrevu = (jeu) => !!jeu.P.options.suivi && !jeu.P.fiche.public;
export const partage = (jeu) => suiviPrevu(jeu) && jeu.partie?.suivi === true && !jeu.partie.fin;

export function suiviDe(jeu) {
  let dernier = null, n = 0, arret = null, enCours = false;
  const envoyer = async (o) => { if (!jeu.direct || jeu.discret) return false; try { await jeu.direct.publier({ t: 'g', i: jeu.partie.id, n: jeu.partie.equipe.nom, c: jeu.partie.equipe.couleur, ...o }, { garder: false }); return true; } catch { return false; } };
  const recevoir = async (p) => {
    if (!p || enCours || !partage(jeu) || !(p.precision <= 80) || n >= MAX) return;
    const t = Date.now(), attente = dernier ? t - dernier.t : Infinity;
    if (attente < ECART || (attente < VIE && distance(p, dernier.p) < 20)) return;
    enCours = true;
    if (await envoyer({ g: [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5), Math.round(p.precision)] })) { dernier = { t, p }; n++; }
    enCours = false;
  };
  const suivi = {
    veiller() { if (partage(jeu) && !arret) arret = jeu.gps.ecouter(recevoir); else if (!partage(jeu) && arret) { arret(); arret = null; } suivi.battre(); },
    /* Un téléphone immobile n'annonce plus rien : à la connexion, puis de temps en temps, on redonne le dernier point */
    battre() { if (arret) recevoir(jeu.gps.derniere); },
    /* L'équipe change d'avis pendant la partie */
    regler(oui) { jeu.partie.suivi = oui; jeu.garder(); if (!oui) { dernier = null; envoyer({ x: 1 }); } suivi.veiller(); },
    /* Fin de partie : le point disparaît de la carte de l'organisateur */
    finir() { if (dernier) envoyer({ x: 1 }); dernier = null; suivi.veiller(); },
    fermer() { arret?.(); arret = null; },
  };
  return suivi;
}
