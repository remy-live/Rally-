/* L'écran « en chemin » : la carte prend toute la place, la consigne est posée dessus. */
import { h, $, icone, bouton, message, confirmer, donnerFichiers } from '../noyau/dom.js';
import { t, langueActive } from '../noyau/langue.js';
import { distance, arrive } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { distanceTexte } from '../noyau/texte.js';
import { pointsDe, surTrace } from '../noyau/trace.js';
import { zoomable } from '../noyau/zoom.js';
import { jingle, vibrer } from '../noyau/sons.js';
import { carteJeu } from './carte-jeu.js';
import { feuille } from './feuille.js';
import { etapesDuPlan, cadreAuto } from './plan.js';
import { nomDe } from './photos.js';
import { surprisesCarte, ouvrirSurprise } from './surprises.js';
import * as M from './partie.js';

/* Y a-t-il quelque chose à montrer sur une carte ? */
export const aDesLieux = (P) => P.etapes.some((e) => e.position) || !!P.trace || !!P.options.rendezVous?.position || (P.surprises || []).some((s) => s.position);
const tousLesPoints = (P) => [...P.etapes.map((e) => e.position), P.options.rendezVous?.position, ...pointsDe(P.trace)].filter(Boolean);

/* La carte de la partie, fabriquée au premier besoin */
function laCarte(jeu) {
  if (jeu.carte) return jeu.carte;
  const { P } = jeu, c = cadreAuto(tousLesPoints(P)), image = P.plan && jeu.media(P.plan.media);
  jeu.carte = carteJeu({
    depart: P.options.rendezVous?.position || { lat: (c.nord + c.sud) / 2, lon: (c.ouest + c.est) / 2 }, plan: image && { ...P.plan, image }, simulee: !!jeu.simu, ecouter: jeu.gps.ecouter,
    surEtape: (id) => jeu.choisirEtape?.(id), surPhoto: (id) => voirPhoto(jeu, id), surSurprise: (id) => ouvrirSurprise(jeu, id),
  });
  if (!jeu.partie.fin) jeu.carte.outils.append(h('button', { type: 'button', class: 'cj-btn cj-photo-bouton', 'aria-label': t('Prendre une photo'), title: t('Prendre une photo'), onclick: () => photoLibre(jeu) }, icone('camera', 28)));
  return jeu.carte;
}
/* Ce que la carte montre : comme sur le plan, sans trahir les lieux à deviner */
export function remplirCarte(jeu) {
  const { P, partie } = jeu, carte = jeu.carte, rv = P.options.rendezVous?.position;
  if (!carte) return;
  const etapes = etapesDuPlan(jeu).map(({ e, n }) => { const ici = partie.courante === e.id && partie.etapes[e.id]?.etat === 'aller'; return { id: e.id, nom: e.nom, p: e.position, n: (ici && P.habillage?.symbole) || n, fait: jeu.finie(e.id), ici, zone: ici ? e.position.rayon || 25 : 0, toucher: P.options.ordre === 'libre' && !partie.courante && !jeu.finie(e.id) }; });
  if (rv) etapes.unshift({ id: '', p: rv, n: '⚑', drapeau: true });
  carte.montrer({ etapes, trace: pointsDe(P.trace), pas: jeu.gps.pas, surprises: surprisesCarte(jeu) });
  jeu.album.toutes().then((l) => jeu.carte === carte && carte.montrer({ photos: l.filter((x) => x.lat != null && x.prete && x.mini).map((x) => ({ id: x.id, p: { lat: x.lat, lon: x.lon }, url: x.mini })) }));
}

/* Pose la carte et sa feuille dans la page. Rend la feuille ; penser à appeler fermer(). */
export function ecranCarte(jeu, zone, { geste = 'marche', part, cadrer = 'proche' } = {}) {
  const carte = laCarte(jeu), F = feuille({ part, surTaille: (marges) => carte.regler({ marges }) }), neuve = !carte.el.isConnected || jeu.cadrage !== `${geste}.${jeu.partie.courante}`;
  $('#app').classList.add('plein-carte');
  zone.classList.add('carte-ecran');
  zone.append(carte.el, F.el);
  remplirCarte(jeu);
  carte.regler({ geste: jeu.simu && geste === 'marche' ? 'marche' : 'bouger', fige: !!jeu.partie.fin });
  jeu.cadrage = `${geste}.${jeu.partie.courante}`;
  queueMicrotask(() => { F.pret(); if (neuve) cadrer === 'tout' ? carte.cadrer([...tousLesPoints(jeu.P), ...jeu.gps.pas().flat()], false) : carte.cadrerProche(false); });
  if (jeu.simu && geste === 'marche') zone.append(allerSimule(jeu));
  return F;
}
/* En répétition : aller droit à l'étape, sans refaire tout le chemin */
const cibleDe = (jeu) => { const e = M.etapeDe(jeu.P, jeu.partie.courante), m = e?.repondre.find((x) => x.type === 'chaud' && x.cible); return e && jeu.partie.etapes[e.id]?.etat === 'epreuve' && m?.cible || e?.position || null; };
export function allerSimule(jeu) {
  const c = cibleDe(jeu);
  return h('div', { class: 'essai-barre' }, icone('footprints', 18), h('b', t('Position simulée')), c && bouton(t('Aller à l’étape'), { classe: 'petit', onclick: () => jeu.carte.aller(c, 2600) }));
}
/* La même carte en bandeau, au-dessus d'une épreuve où il faut marcher (répétition seulement) */
export function bandeau(jeu, zone) {
  const carte = laCarte(jeu);
  zone.prepend(h('div', { class: 'carte-bandeau' }, carte.el, allerSimule(jeu)));
  carte.regler({ marges: {}, geste: 'marche' });
  remplirCarte(jeu);
  carte.cadrerProche(false);
}

/* Distance, écart au tracé et arrivée, tenus à jour pendant la marche. etat : la ligne sous le titre. surArrivee : une seule fois. */
export function suivreEtape(jeu, e, { etat, note, surArrivee, surProche }) {
  const visible = e.guidage !== 'aucun' && e.position, trace = pointsDe(jeu.P.trace);
  let dedans = 0, loin = 0, prevenu = false;
  const ecrire = (el, x) => { if (el.textContent !== x) el.textContent = x; };
  const dire = (x, faire) => { note.hidden = !x; if (!x) return; note.replaceChildren(icone(faire ? 'map-pin-off' : 'route', 20), h('span', x), faire ? h('button', { type: 'button', class: 'lien', onclick: faire }, t('Réessayer')) : ''); };
  return jeu.gps.ecouter((p, erreur) => {
    if (!p) { if (erreur?.code !== 'lent') { note.dataset.gps = 1; dire(expliquerPosition(erreur), () => { dire(''); jeu.gps.relancer(); }); } return; }
    if (note.dataset.gps) { delete note.dataset.gps; dire(''); }
    if (visible) {
      const r = arrive(p, e.position);
      ecrire(etat, r.ok ? t('Vous y êtes !') : t('à {d}', { d: distanceTexte(r.distance) }));
      if (r.ok) surProche?.();
      dedans = r.ok && !r.imprecis ? dedans + 1 : r.ok ? dedans : 0;
      if (dedans === (jeu.simu ? 1 : 2)) surArrivee?.(true); else if (!r.ok) surArrivee?.(false);
    }
    if (trace.length > 1 && p.precision <= 35) {
      const s = surTrace(trace, p), trop = s.ecart > 45 + p.precision && !(visible && distance(p, e.position) < 80);
      loin = trop ? loin + 1 : 0;
      if (loin >= 3) { dire(t('Vous vous éloignez du tracé ({d}).', { d: distanceTexte(s.ecart) })); if (!prevenu) { prevenu = true; vibrer([80, 60, 80]); } } else if (!trop && !note.dataset.gps) { dire(''); prevenu = false; }
    }
  });
}
export function sonnerArrivee() { jingle('arrivee'); vibrer([90, 60, 90]); }

/* ---------- Photos libres, comme dans À bicyclette ---------- */
export async function photoLibre(jeu) {
  const r = await jeu.album.prendre({ titre: t('Photo souvenir') }, { o: 'l', ref: '' });
  if (!r) return;
  const x = await jeu.album.lire(r.id);
  remplirCarte(jeu);
  message(x.lat != null && aDesLieux(jeu.P) ? t('Photo gardée, épinglée sur la carte.') : t('Photo gardée dans le sac.'), { type: 'succes', ...(jeu.album.envoiPossible() ? { action: t('L’envoyer à l’organisateur'), surAction: () => jeu.album.offrir(r.id) } : {}) });
  if (jeu.onglet === 'sac') jeu.dessiner();
}
export async function voirPhoto(jeu, id) {
  const x = await jeu.album.lire(id);
  if (!x) return;
  const quand = new Date(x.date).toLocaleString(langueActive() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), lieu = x.o === 'e' ? M.etapeDe(jeu.P, x.ref)?.nom : '';
  const d = h('dialog', { class: 'plein loupe', 'aria-label': t('Photo agrandie') }, zoomable(h('img', { src: await jeu.album.adresse(id), alt: '', draggable: 'false' })),
    h('div', { class: 'plein-tete' }, h('b', [lieu, quand].filter(Boolean).join(' · ')), h('button', { type: 'button', class: 'btn rond verre', 'aria-label': t('Fermer'), onclick: () => fermer() }, icone('x'))),
    h('div', { class: 'plein-pied' }, h('div', { class: 'rang centre' }, bouton(t('Partager'), { icone: 'share-2', classe: 'verre', onclick: () => donnerFichiers([new File([x.donnees], nomDe(jeu.P, x), { type: x.mime })], jeu.P.titre) }),
      x.o === 'l' && bouton(t('Supprimer'), { icone: 'trash-2', classe: 'verre', onclick: async () => { fermer(); if (await confirmer(t('Cette photo sera effacée du téléphone.'), { titre: t('Supprimer la photo ?'), ok: t('Supprimer'), danger: true })) { await jeu.album.jeter(id); remplirCarte(jeu); if (jeu.onglet === 'sac') jeu.dessiner(); } } }))));
  const fermer = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
  document.body.append(d);
  d.showModal();
}
/* Sur l'écran de fin : la même carte dans un cadre ; un doigt fait défiler la page, deux déplacent la carte */
export function carteSouvenir(jeu, points) {
  const carte = laCarte(jeu);
  remplirCarte(jeu);
  carte.regler({ marges: {}, geste: 'page', fige: true });
  carte.cadrer(points, false);
  return h('div', { class: 'carte-souvenir' }, carte.el);
}
