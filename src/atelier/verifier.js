/* Relire le parcours avant de le publier. Rend une liste de problèmes, du plus grave au simple conseil. */
import { distance } from '../noyau/position.js';
import { pointsDe, longueur, surTrace } from '../noyau/trace.js';
import { mediasUtiles, SECURITE } from '../noyau/format.js';
import { chargerEpreuve, EPREUVES } from '../epreuves/catalogue.js';
import { chargerQuete, QUETES } from '../quetes/catalogue.js';
import { besoinArriver, estChercheur, etapesPrincipales, ordreDe } from '../jeu/partie.js';
import { lienSur } from '../noyau/dom.js';
import { textes, traduire } from '../noyau/langue.js';

export const nomEtape = (P, e) => { const i = P.etapes.indexOf(e); return `Étape ${i + 1}${e.nom ? ` « ${e.nom} »` : ''}`; };
/* Longueur à pied, celle du tracé s'il y en a un (sinon, les rues font un détour d'un quart) et durée : 4 km/h, plus 4 minutes par étape */
export function mesures(P) {
  const pts = etapesPrincipales(P).map((e) => e.position).filter(Boolean);
  const trace = pointsDe(P.trace), d = trace.length > 1 ? longueur(trace) : longueur(pts) * 1.25;
  return { distance: d, minutes: Math.round(d / 67 + etapesPrincipales(P).length * 4 + (P.fin.enigme ? 4 : 0)), poids: mediasUtiles(P).reduce((s, id) => s + (P.medias[id]?.taille || 0), 0) };
}

/* Un objet demandé avant d'avoir pu être trouvé arrêterait l'équipe pour de bon. Rend les étapes concernées : { e, objet, jamais }. */
export function objetsTropTard(P) {
  const net = (x) => String(x || '').trim().toLowerCase(), demande = (e) => net(e.scenario?.objetRequis), donne = (e) => net(e.recompense?.objet?.nom);
  const donnent = (e) => P.etapes.filter((x) => x !== e && donne(x) === demande(e)), O = P.options;
  // On joue tout ce qui peut l'être ; ce qui reste attend un objet que personne n'aura jamais
  const acquis = new Set();
  let reste = P.etapes, avant;
  do {
    avant = reste.length;
    reste = reste.filter((e) => { if (demande(e) && !acquis.has(demande(e))) return true; acquis.add(donne(e)); return false; });
  } while (reste.length < avant);
  const jamais = new Set(reste), ordres = O.ordre === 'libre' ? [] : O.ordre === 'rotation' ? Array.from({ length: O.nbEquipes }, (_, i) => ordreDe(P, i + 1, O.nbEquipes)) : [ordreDe(P)];
  const tropTard = (e) => ordres.some((ordre) => donnent(e).every((x) => !x.secrete && ordre.indexOf(x.id) > ordre.indexOf(e.id)));
  return P.etapes.filter((e) => demande(e) && P.etapes.some((x) => donne(x) === demande(e)) && (jamais.has(e) || (!e.secrete && tropTard(e)))).map((e) => ({ e, objet: e.scenario.objetRequis.trim(), jamais: jamais.has(e) }));
}

export async function verifierParcours(P) {
  const r = [], dire = (niveau, texte, ou = {}) => r.push({ niveau, texte, ...ou });
  const M = mesures(P), O = P.options;
  if (!P.titre.trim()) dire('bloque', 'Le rallye n’a pas de titre.', { section: 'reglages', champ: 'titre' });
  if (!P.etapes.length) dire('bloque', 'Il n’y a aucune étape.', { section: 'etapes' });
  else if (!etapesPrincipales(P).length) dire('bloque', 'Toutes les étapes sont secrètes : il en faut au moins une visible.', { section: 'etapes' });

  const cibles = new Set(P.etapes.flatMap((e) => (e.scenario ? [e.scenario.suiteReussie, e.scenario.suiteRatee, ...Object.values(e.scenario.parChoix || {})] : [])).filter(Boolean));
  const donnes = new Set(P.etapes.map((e) => e.recompense?.objet?.nom?.toLowerCase()).filter(Boolean));
  for (const e of P.etapes) {
    const n = nomEtape(P, e), ou = { etape: e.id }, d = e.deblocage;
    if (!e.nom.trim()) dire('attention', `${n} : donnez-lui un nom, les joueurs le verront.`, ou);
    if (d.position && !e.position && !d.qr && !d.mot && !estChercheur(e)) dire('bloque', `${n} n’est pas placée sur la carte, et rien d’autre ne permet de la débloquer.`, ou);
    else if (d.position && !e.position && !estChercheur(e)) dire('attention', `${n} n’est pas placée sur la carte : elle ne se débloquera qu’avec le QR ou le mot.`, ou);
    if (e.position?.precision > 25) dire('attention', `${n} : position relevée à ${Math.round(e.position.precision)} m près. Remesurez-la sur place, ou déplacez-la sur la carte.`, ou);
    if (besoinArriver(e) && !e.photo && !e.aller.trim()) dire('attention', `${n} : ni photo ni explication pour s’y rendre.`, ou);
    if (!e.repondre.length && !e.question.trim() && !e.medias.length) dire('attention', `${n} n’a pas d’épreuve : il suffira d’y passer (${e.passage} points).`, ou);
    for (const m of e.repondre) {
      if (!EPREUVES[m.type]) { dire('bloque', `${n} : type d’épreuve inconnu (${m.type}).`, ou); continue; }
      for (const x of (await chargerEpreuve(m.type)).verifier(m, e, P)) dire('bloque', `${n} : ${x}.`, ou);
      if (['photo', 'texte', 'dessin'].includes(m.type) && !e.question.trim() && !(m.consigne || '').trim()) dire('bloque', `${n} : dites ce qu’il faut faire, dans la consigne.`, ou);
      if (P.fiche.public && ['organisateur', 'vote'].includes(m.validation)) dire('attention', `${n} : dans un rallye public, personne ne valide. Choisissez « Sur l’honneur ».`, ou);
    }
    if (e.repondre.some((m) => ['choix', 'libre', 'estimation', 'ordre', 'cadenas'].includes(m.type)) && !e.question.trim() && !e.medias.some((m) => m.moment === 'consigne') && !e.repondre.some((m) => m.consigne)) dire('attention', `${n} : il manque la question.`, ou);
    for (const m of e.medias) {
      if (['image', 'son', 'video'].includes(m.type) && !m.media) dire('attention', `${n} : un média est vide.`, ou);
      if (m.type === 'lien' && !lienSur(m.url)) dire('attention', `${n} : un lien est incomplet (il doit commencer par https://).`, ou);
      if (m.type === 'voix' && !m.media && !m.texte.trim()) dire('attention', `${n} : une voix n’a ni enregistrement ni texte.`, ou);
    }
    const sc = e.scenario;
    if (sc) {
      for (const but of [sc.suiteReussie, sc.suiteRatee, ...Object.values(sc.parChoix || {})]) if (but && but !== 'fin' && !P.etapes.some((x) => x.id === but)) dire('bloque', `${n} : le scénario mène à une étape supprimée.`, ou);
      if (sc.objetRequis && !donnes.has(sc.objetRequis.trim().toLowerCase())) dire('bloque', `${n} demande « ${sc.objetRequis} », mais aucune étape ne donne cet objet.`, ou);
    }
    if (e.secrete && !cibles.has(e.id)) dire('bloque', `${n} est secrète, mais aucune réponse n’y mène.`, ou);
  }
  // Un scénario à embranchements peut changer l'ordre : on prévient sans bloquer
  for (const x of objetsTropTard(P)) dire(x.jamais || !cibles.size ? 'bloque' : 'attention', `${nomEtape(P, x.e)} demande « ${x.objet} »${x.jamais ? ', un objet qu’aucune équipe ne pourra avoir à ce moment-là' : O.ordre === 'rotation' ? ' : avec les départs décalés, des équipes y arriveront sans l’avoir' : ', mais l’étape qui le donne vient après'}.`, { etape: x.e.id });

  const jamaisVues = P.etapes.filter((e) => e.averifier);
  if (jamaisVues.length) dire('attention', `${jamaisVues.length === P.etapes.length ? 'Aucune étape proposée n’a été vérifiée' : jamaisVues.length > 1 ? `${jamaisVues.length} étapes proposées n’ont pas été vérifiées` : `${nomEtape(P, jamaisVues[0])} n’a pas été vérifiée`} sur place. Faites le parcours à pied une fois avant de le donner.`, { etape: jamaisVues[0].id });
  /* Deux étapes trop proches pour le GPS */
  const gps = P.etapes.filter((e) => e.position && e.deblocage.position && !estChercheur(e));
  const trace = P.trace?.montrer ? pointsDe(P.trace) : [];
  if (trace.length > 1) gps.forEach((e) => { const d = surTrace(trace, e.position).ecart; if (d > 80) dire('attention', `${nomEtape(P, e)} est à ${Math.round(d / 10) * 10} m du tracé à suivre : refaites-le, ou déplacez l’étape.`, { etape: e.id }); });
  gps.forEach((a, i) => gps.slice(i + 1).forEach((b) => { const d = distance(a.position, b.position); if (d < 30) dire('attention', `${nomEtape(P, a)} et ${nomEtape(P, b)} sont à ${Math.round(d)} m l’une de l’autre : le GPS ne les distinguera pas. Mettez un QR.`, { etape: b.id }); }));

  P.surprises.forEach((s, i) => {
    const n = `Surprise ${i + 1}${s.nom ? ` « ${s.nom} »` : ''}`, ou = { surprise: s.id };
    if (!s.position) dire('attention', `${n} n’est pas placée sur la carte : personne ne la verra.`, ou);
    else if (!s.texte.trim() && !s.image && !s.son) dire('attention', `${n} est vide : ajoutez un texte, une image ou un son.`, ou);
    if (s.lien && !lienSur(s.lien)) dire('attention', `${n} : le lien est incomplet (il doit commencer par https://).`, ou);
  });
  if (O.suivi && P.fiche.public) dire('bloque', 'Un rallye public ne peut pas suivre les équipes sur la carte.', { section: 'reglages' });
  for (const q of P.quetes) {
    const ou = { quete: q.id }, n = `Quête « ${q.nom || QUETES[q.type]?.nom || '?'} »`;
    if (!QUETES[q.type]) { dire('bloque', `${n} : type inconnu.`, ou); continue; }
    for (const x of (await chargerQuete(q.type)).verifier(q, P)) dire('bloque', `${n} : ${x}.`, ou);
    if (q.type === 'epreuve' && EPREUVES[q.epreuve?.type]) for (const x of (await chargerEpreuve(q.epreuve.type)).verifier(q.epreuve, { photo: null, position: null }, P)) dire('bloque', `${n} : ${x}.`, ou);
    if (!q.consigne.trim()) dire('attention', `${n} : il manque la consigne.`, ou);
    if (q.apres && !P.etapes.some((e) => e.id === q.apres)) dire('attention', `${n} attend une étape supprimée : elle n’apparaîtra jamais.`, ou);
  }
  const F = P.fin.enigme;
  if (F) {
    if (!EPREUVES[F.epreuve?.type]) dire('bloque', 'L’énigme finale n’a pas d’épreuve.', { section: 'fin' });
    else for (const x of (await chargerEpreuve(F.epreuve.type)).verifier(F.epreuve, { photo: null }, P)) dire('bloque', `Énigme finale : ${x}.`, { section: 'fin' });
  }
  if (!P.fin.blocs.length) dire('conseil', 'L’écran de fin est vide : seul le score s’affichera.', { section: 'fin' });

  if (P.reglage === 'classe' && O.photos === 'organisateur') dire('bloque', 'En classe, les photos des élèves ne doivent pas être envoyées : choisissez « Restent dans l’appareil ».', { section: 'reglages' });
  if (P.fiche.public) {
    if (O.photos === 'organisateur') dire('bloque', 'Un rallye public ne peut pas envoyer de photos : choisissez « Restent dans le téléphone ».', { section: 'reglages' });
    if (!P.fiche.lieu.trim()) dire('bloque', 'La fiche publique n’a pas de lieu.', { section: 'reglages' });
    if (!P.fiche.controle) dire('attention', 'Indiquez la date de votre dernier passage sur place.', { section: 'reglages' });
    if (O.ordre === 'rotation') dire('conseil', 'Les départs décalés ne servent à rien dans un rallye public.', { section: 'reglages' });
    if (!O.contact.trim()) dire('conseil', 'Donnez une adresse pour signaler un problème.', { section: 'reglages' });
  } else if (O.equipes !== 'aucune' && !O.telephone.trim() && P.reglage === 'fete') dire('conseil', 'Ajoutez votre numéro : les équipes pourront vous appeler d’un bouton.', { section: 'reglages' });
  if (O.photos === 'organisateur' && O.envoi === 'drive' && !O.urlEnvoi) dire('attention', 'L’adresse du script Google qui reçoit les photos est vide.', { section: 'reglages' });
  if (O.ordre === 'rotation' && O.nbEquipes > etapesPrincipales(P).length) dire('attention', `Plus d’équipes (${O.nbEquipes}) que d’étapes (${etapesPrincipales(P).length}) : certaines partiront au même endroit.`, { section: 'reglages' });
  if (P.etapes.some((e) => e.position) && !Object.values(P.securite).some(Boolean)) dire('attention', 'La liste de sécurité n’est pas cochée.', { section: 'publier' });
  else for (const [k, x] of Object.entries(SECURITE)) if (P.etapes.some((e) => e.position) && !P.securite[k]) dire('conseil', `Sécurité à vérifier : ${x.charAt(0).toLowerCase()}${x.slice(1)}.`, { section: 'publier' });
  if (M.poids > 25e6) dire('attention', `Le rallye pèse ${Math.round(M.poids / 1e6)} Mo : comptez plus d’une minute de chargement en 4G. Allégez les sons et les vidéos.`, { section: 'reglages' });
  else if (M.poids > 10e6) dire('conseil', `Le rallye pèse ${Math.round(M.poids / 1e6)} Mo. Demandez aux équipes de l’ouvrir avant de partir.`, { section: 'reglages' });
  if (P.reglage === 'classe' && M.minutes > 40) dire('conseil', `Environ ${M.minutes} minutes : c’est long pour une heure de cours.`, { section: 'etapes' });
  /* L'autre langue */
  for (const [l, T] of Object.entries(P.traductions || {})) {
    if (!Object.values(T).some(Boolean)) continue;
    const n = l === 'en' ? 'Version anglaise' : 'Version française', reste = textes(P).filter((x) => !x.manuel && !T[x.cle]?.trim()).length, V = traduire(P, l);
    if (reste) dire('conseil', `${n} : ${reste} texte${reste > 1 ? 's' : ''} sans traduction, les joueurs verront l’original.`, { section: 'reglages' });
    for (const q of P.quetes.filter((x) => x.type === 'lettres' && x.mot)) {
      const v = V.quetes.find((x) => x.id === q.id);
      if (v.mot === q.mot) dire('attention', `${n} : la quête « ${q.nom} » cherche toujours « ${q.mot} ». Choisissez un mot dans l’autre langue, avec les lettres des étapes.`, { section: 'reglages' });
      else for (const x of (await chargerQuete('lettres')).verifier(v, V)) dire('attention', `${n} : ${x}.`, { section: 'reglages' });
    }
  }
  const rang = { bloque: 0, attention: 1, conseil: 2 };
  return r.sort((a, b) => rang[a.niveau] - rang[b.niveau]);
}
