/* Le moteur d'une partie : ordre des étapes, points, indices, sac, suite. Aucune interface ici, tout se teste avec npm test. */
import { identifiant } from '../noyau/dom.js';

export const COULEURS_EQUIPE = [['#d62828', 'Rouge'], ['#1e78d6', 'Bleu'], ['#1f9d55', 'Vert'], ['#e0a100', 'Jaune'], ['#8e44ad', 'Violet'], ['#e8590c', 'Orange'], ['#0f8b8d', 'Turquoise'], ['#d6336c', 'Rose'], ['#5c4033', 'Marron'], ['#37474f', 'Gris']];
export const ROLES = [['Navigateur', 'lit la carte et guide l’équipe'], ['Lecteur', 'lit la consigne à voix haute'], ['Scribe', 'écrit la réponse'], ['Photographe', 'tient l’appareil photo'], ['Gardien du temps', 'surveille l’heure et rassemble l’équipe']];
export const POINTS_PASSAGE = 5;

/* ---------- Ordre des étapes ---------- */
export const etapesPrincipales = (P) => P.etapes.filter((e) => !e.secrete);
/* Départs décalés : les équipes sont réparties le long du parcours, chacune fait la boucle entière */
export function ordreDe(P, numero = 1, nbEquipes = 1) {
  const ids = etapesPrincipales(P).map((e) => e.id);
  if (P.options.ordre !== 'rotation' || ids.length < 2) return ids;
  const n = Math.max(1, nbEquipes), k = Math.floor((((numero - 1) % n) * ids.length) / n) % ids.length;
  return [...ids.slice(k), ...ids.slice(0, k)];
}

export function nouvellePartie(P, { nom = '', couleur = 0, numero = 1, cle = '', essai = false, maintenant = Date.now() } = {}) {
  return {
    id: identifiant(10), parcours: P.id, version: P.version_publiee || 0, cle, essai, equipe: { nom, couleur, numero }, debut: maintenant, fin: null, ordre: ordreDe(P, numero, P.options.nbEquipes),
    courante: null, etapes: {}, quetes: {}, preuves: [], ajustements: [], finale: null, annonces: [],
  };
}

export const etapeDe = (P, id) => P.etapes.find((e) => e.id === id) || null;
export const etatEtape = (partie, id) => (partie.etapes[id] ||= { etat: 'nouvelle', erreurs: 0, indices: 0, rates: 0, reponses: {} });
const vu = (partie, id) => partie.etapes[id]?.etat;
export const estFinie = (partie, id) => ['faite', 'passee', 'impossible'].includes(vu(partie, id));

/* ---------- Commencer et enchaîner ---------- */
export function commencer(P, partie, maintenant = Date.now()) {
  if (partie.courante || partie.fin) return partie.courante;
  if (P.options.ordre === 'libre') return null;
  const suite = partie.ordre.find((id) => etapeDe(P, id) && !estFinie(partie, id));
  if (suite) ouvrir(P, partie, suite, maintenant);
  return partie.courante;
}
export function ouvrir(P, partie, id, maintenant = Date.now()) {
  const e = etapeDe(P, id);
  if (!e) return null;
  const s = etatEtape(partie, id);
  if (!s.debut) s.debut = maintenant;
  if (s.etat === 'nouvelle') s.etat = besoinArriver(e) ? 'aller' : 'epreuve';
  partie.courante = id;
  return s;
}
/* Rien à débloquer si l'épreuve consiste justement à trouver l'endroit, ou si aucun moyen n'est coché */
export const TROUVER = new Set(['lieu', 'chaud', 'cap']);
export const estChercheur = (e) => e.repondre.length > 0 && TROUVER.has(e.repondre[0].type);
export function besoinArriver(e) {
  if (estChercheur(e)) return false;
  const d = e.deblocage || {};
  return !!((d.position && e.position) || d.qr || d.mot);
}
export function arriver(partie, id, methode, maintenant = Date.now()) {
  const s = etatEtape(partie, id);
  if (s.etat !== 'aller') return s;
  Object.assign(s, { etat: 'epreuve', arrivee: maintenant, methode });
  return s;
}

/* L'étape qui vient après : le scénario d'abord, puis l'ordre prévu. Rend un identifiant, 'fin', ou null (choix libre). */
export function apres(P, partie, id) {
  const e = etapeDe(P, id), s = partie.etapes[id] || {}, sc = e?.scenario;
  if (sc) {
    const but = (s.etat === 'faite' && s.choix != null && sc.parChoix?.[s.choix]) || (s.etat === 'faite' ? sc.suiteReussie : sc.suiteRatee) || '';
    if (but === 'fin') return 'fin';
    if (but && etapeDe(P, but) && !estFinie(partie, but)) return but;
  }
  if (P.options.ordre === 'libre') return resteLibre(P, partie).length ? null : 'fin';
  // La dernière étape prévue déjà jouée : on repart de là, sans revenir sur celles que le scénario a sautées
  const rang = Math.max(-1, ...partie.ordre.map((x, i) => (estFinie(partie, x) ? i : -1)));
  const ici = partie.ordre.indexOf(id), depuis = ici >= 0 ? ici : rang;
  return partie.ordre.slice(depuis + 1).find((x) => etapeDe(P, x) && !estFinie(partie, x)) || 'fin';
}
export const resteLibre = (P, partie) => etapesPrincipales(P).filter((e) => !estFinie(partie, e.id));

/* Une étape peut demander un objet du sac */
export const objetManquant = (P, partie, e) => {
  const o = e.scenario?.objetRequis?.trim();
  return o && !sac(P, partie).objets.some((x) => x.nom.toLowerCase() === o.toLowerCase()) ? o : null;
};

/* ---------- Points ---------- */
export const pointsDe = (m) => Math.max(0, +m.points || 0);
export function maxEtape(e) {
  if (!e.repondre.length) return e.passage ?? POINTS_PASSAGE;
  return e.enchainer ? e.repondre.reduce((s, m) => s + pointsDe(m), 0) : Math.max(...e.repondre.map(pointsDe));
}
/* Les indices demandés, et les images qu'on a dévoilées plus vite que prévu */
export const coutIndices = (e, s) => e.indices.slice(0, s.indices || 0).reduce((t, i) => t + (+i.cout || 0), 0)
  + Object.entries(s.devoile || {}).reduce((t, [id, n]) => t + n * (+(e.medias.find((m) => m.id === id)?.cout ?? 1) || 0), 0);

export const moitie = (e) => Math.round(maxEtape(e) / 2);
/* Points d'une étape terminée. gagnes : somme des points des réponses justes, déjà multipliés par leur part. */
export function calculer(P, e, s) {
  // Seul en promenade, un lieu fermé rapporte la moitié. En équipes, c'est à l'organisateur de rendre des points : sinon, il suffirait de tout déclarer impossible
  if (s.etat === 'impossible') return P.options.equipes === 'aucune' ? moitie(e) : 0;
  if (s.etat !== 'faite') return 0;
  if (!e.repondre.length) return maxEtape(e);
  const reps = Object.values(s.reponses).filter((r) => r.juste), gagnes = reps.reduce((t, r) => t + r.gagne, 0);
  const erreurs = reps.every((r) => r.sansPenalite) ? 0 : s.erreurs * (P.options.penaliteErreur ?? 2);
  const net = Math.round(gagnes - erreurs - coutIndices(e, s));
  return gagnes > 0 ? Math.max(1, net) : 0;
}

/* Une réponse juste. r : { part, choix, sansPenalite, detail, preuves, texte }. Rend true quand l'étape est gagnée. */
export function repondreJuste(P, partie, id, idFacon, r = {}, maintenant = Date.now()) {
  const e = etapeDe(P, id), s = etatEtape(partie, id), m = e.repondre.find((x) => x.id === idFacon);
  if (!m || estFinie(partie, id)) return false;
  const part = Math.min(1, Math.max(0, r.part ?? 1));
  s.reponses[idFacon] = { juste: true, part, gagne: pointsDe(m) * part, sansPenalite: !!r.sansPenalite, detail: r.detail || '', texte: r.texte || '', bilan: r.bilan || '' };
  if (r.choix != null && s.choix == null) s.choix = r.choix;
  if (e.enchainer && e.repondre.some((x) => !s.reponses[x.id]?.juste)) return false;
  terminer(P, partie, id, 'faite', maintenant);
  return true;
}
export const repondreFaux = (partie, id) => { const s = etatEtape(partie, id); s.erreurs++; return s.erreurs; };
export function terminer(P, partie, id, etat, maintenant = Date.now()) {
  const e = etapeDe(P, id), s = etatEtape(partie, id);
  Object.assign(s, { etat, fin: maintenant });
  s.points = calculer(P, e, s);
  return s;
}
export function prendreIndice(P, partie, id) {
  const e = etapeDe(P, id), s = etatEtape(partie, id);
  if (s.indices >= e.indices.length) return null;
  return e.indices[s.indices++];
}

/* ---------- Le sac ---------- */
/* Une étape passée donne quand même son objet ou son chiffre : sans eux, la fin serait impossible.
   Sauf si le scénario a prévu une suite pour ceux qui ratent. */
export const recompensee = (e, etat) => etat === 'faite' || etat === 'impossible' || (etat === 'passee' && !e.scenario?.suiteRatee);
export function sac(P, partie) {
  const r = { objets: [], morceaux: [], lettres: [], indices: [] };
  for (const id of [...new Set([...partie.ordre, ...Object.keys(partie.etapes)])]) {
    const e = etapeDe(P, id);
    if (!e || !recompensee(e, vu(partie, id))) continue;
    const x = e.recompense || {};
    if (x.objet?.nom) r.objets.push(x.objet);
    if (x.morceau) r.morceaux.push({ texte: x.morceau, etape: e });
    if (x.lettre) r.lettres.push(x.lettre.toUpperCase());
    if (x.indice) r.indices.push({ texte: x.indice, etape: e });
  }
  return r;
}
export const lettresTotal = (P) => P.etapes.filter((e) => e.recompense?.lettre).length;

/* ---------- Quêtes ---------- */
export const quetesVisibles = (P, partie) => P.quetes.filter((q) => !q.apres || estFinie(partie, q.apres));
export const etatQuete = (partie, id) => (partie.quetes[id] ||= { etat: 'nouvelle', part: 0, points: 0, donnees: {} });
export function avancerQuete(P, partie, id, part, { fini = false, texte = '', preuves = [], rebus = false } = {}, maintenant = Date.now()) {
  const q = P.quetes.find((x) => x.id === id), s = etatQuete(partie, id);
  if (!q) return s;
  s.part = Math.max(0, Math.min(1, part));
  s.points = Math.round((+q.bonus || 0) * s.part);
  Object.assign(s, { texte, preuves, rebus });
  if (fini || s.part >= 1) Object.assign(s, { etat: 'faite', fin: maintenant }); else if (s.part > 0) s.etat = 'commencee';
  return s;
}
export function pointsQuetes(P, partie) {
  const brut = P.quetes.reduce((t, q) => t + (partie.quetes[q.id]?.points || 0), 0);
  return { brut, points: Math.min(brut, P.options.plafondQuetes ?? 30) };
}

/* ---------- Énigme finale ---------- */
export const enigmeFinale = (P) => (P.fin.enigme?.epreuve?.type ? P.fin.enigme : null);

/* ---------- Total ---------- */
export function bilan(P, partie) {
  const vues = Object.entries(partie.etapes).filter(([id]) => etapeDe(P, id)), b = { etapes: 0, faites: 0, passees: 0, impossibles: 0, erreurs: 0, indices: 0 };
  for (const [, s] of vues) {
    b.etapes += s.points || 0;
    b.erreurs += s.erreurs || 0;
    b.indices += s.indices || 0;
    if (s.etat === 'faite') b.faites++; else if (s.etat === 'passee') b.passees++; else if (s.etat === 'impossible') b.impossibles++;
  }
  const q = pointsQuetes(P, partie);
  b.quetes = q.points;
  b.quetesBrut = q.brut;
  b.quetesFaites = P.quetes.filter((x) => (partie.quetes[x.id]?.points || 0) > 0).length;
  b.finale = partie.finale?.points || 0;
  b.ajustements = partie.ajustements.reduce((t, a) => t + a.points, 0);
  b.total = Math.max(0, b.etapes + b.quetes + b.finale + b.ajustements);
  // Le maximum : les étapes du chemin de l'équipe, plus l'énigme finale (les quêtes sont en bonus)
  // Avec des embranchements, on ne compte à l'arrivée que les étapes vraiment rencontrées
  const chemin = new Set([...partie.ordre, ...vues.map(([id]) => id)]), branches = P.etapes.some((e) => e.scenario && [e.scenario.suiteReussie, e.scenario.suiteRatee, ...Object.values(e.scenario.parChoix || {})].some(Boolean));
  const aFaire = partie.fin && branches ? vues.filter(([, s]) => s.etat !== 'nouvelle').map(([id]) => id) : [...chemin];
  b.max = aFaire.map((id) => etapeDe(P, id)).filter(Boolean).reduce((t, e) => t + maxEtape(e), 0) + (enigmeFinale(P) ? pointsDe(P.fin.enigme) : 0);
  b.nbEtapes = etapesPrincipales(P).length;
  b.duree = (partie.fin || Date.now()) - partie.debut;
  return b;
}
const TITRES = [[0.95, 'Légende du rallye'], [0.85, 'Fin limier'], [0.7, 'Œil de lynx'], [0.5, 'Bon pisteur'], [0.3, 'Promeneur curieux'], [0, 'Rêveur au long cours']];
export function titreObtenu(b) {
  const k = b.max ? (b.total - b.quetes) / b.max : 1;
  return TITRES.find(([s]) => k >= s)[1];
}

/* ---------- Une nouvelle version du parcours arrive en pleine partie ---------- */
export function mettreAJour(P, partie) {
  const connus = new Set(P.etapes.map((e) => e.id)), neufs = ordreDe(P, partie.equipe.numero, P.options.nbEquipes);
  const gardes = partie.ordre.filter((id) => connus.has(id) && !etapeDe(P, id).secrete);
  // On garde l'ordre commencé et on glisse les étapes ajoutées à leur place, sauf si on les a déjà dépassées
  for (const [i, id] of neufs.entries()) {
    if (gardes.includes(id)) continue;
    const avant = neufs.slice(0, i).reverse().find((x) => gardes.includes(x));
    gardes.splice(avant ? gardes.indexOf(avant) + 1 : 0, 0, id);
  }
  partie.ordre = P.options.ordre === 'rotation' || P.options.ordre === 'libre' ? gardes : [...gardes.filter((id) => estFinie(partie, id)), ...neufs.filter((id) => !estFinie(partie, id))];
  for (const id of Object.keys(partie.etapes)) {
    if (!connus.has(id)) { delete partie.etapes[id]; continue; }
    const s = partie.etapes[id];
    if (estFinie(partie, id)) s.points = calculer(P, etapeDe(P, id), s);
  }
  if (partie.courante && !connus.has(partie.courante)) partie.courante = null;
  partie.version = P.version_publiee || partie.version;
  return partie;
}

/* ---------- Reprendre sur un autre téléphone, et résultats ---------- */
/* Tout tient dans un QR : les états en une lettre, les nombres, sans les photos */
const LETTRE = { nouvelle: 'n', aller: 'a', epreuve: 'e', faite: 'f', passee: 'p', impossible: 'i' }, MOT = Object.fromEntries(Object.entries(LETTRE).map(([k, v]) => [v, k]));
export function resumer(P, partie) {
  return {
    i: partie.id, e: [partie.equipe.nom, partie.equipe.couleur, partie.equipe.numero], d: partie.debut, f: partie.fin || 0, c: partie.courante ? P.etapes.findIndex((e) => e.id === partie.courante) : -1,
    s: partie.ordre.map((id) => P.etapes.findIndex((e) => e.id === id)),
    t: P.etapes.map((e) => { const s = partie.etapes[e.id]; return s ? [LETTRE[s.etat] || 'n', s.points || 0, s.erreurs || 0, s.indices || 0, s.choix ?? -1, Math.round(((s.fin || s.debut || partie.debut) - partie.debut) / 1000)] : 0; }),
    q: P.quetes.map((q) => { const s = partie.quetes[q.id]; return s && s.part ? [Math.round(s.part * 100), s.etat === 'faite' ? 1 : 0] : 0; }),
    u: (P.surprises || []).map((s, k) => (partie.surprises?.[s.id] ? k : -1)).filter((k) => k >= 0),
    a: partie.ajustements.reduce((t, a) => t + a.points, 0), b: parDirect(partie), z: partie.finale ? [partie.finale.points || 0, partie.finale.fait ? 1 : 0] : 0,
  };
}
export function restaurer(P, r) {
  const partie = nouvellePartie(P, { nom: String(r.e?.[0] || ''), couleur: +r.e?.[1] || 0, numero: +r.e?.[2] || 1, maintenant: +r.d || Date.now() });
  partie.id = String(r.i || partie.id);
  partie.fin = r.f || null;
  const id = (k) => P.etapes[k]?.id;
  partie.ordre = (r.s || []).map(id).filter(Boolean);
  if (!partie.ordre.length) partie.ordre = ordreDe(P, partie.equipe.numero, P.options.nbEquipes);
  (r.t || []).forEach((x, k) => {
    if (!x || !id(k)) return;
    partie.etapes[id(k)] = { etat: MOT[x[0]] || 'nouvelle', points: x[1], erreurs: x[2], indices: x[3], choix: x[4] >= 0 ? x[4] : undefined, rates: 0, reponses: {}, debut: partie.debut, fin: 'fpi'.includes(x[0]) ? partie.debut + x[5] * 1000 : undefined };
  });
  (r.q || []).forEach((x, k) => { const q = P.quetes[k]; if (x && q) partie.quetes[q.id] = { etat: x[1] ? 'faite' : 'commencee', part: x[0] / 100, points: Math.round((+q.bonus || 0) * x[0] / 100), donnees: {} }; });
  (r.u || []).forEach((k) => { const s = P.surprises?.[k]; if (s) (partie.surprises ||= {})[s.id] = partie.debut; });
  if (r.b) partie.ajustements.push({ points: r.b, motif: 'organisateur', d: 1 });
  if (r.a - (r.b || 0)) partie.ajustements.push({ points: r.a - (r.b || 0), motif: 'Repris de l’autre téléphone' });
  if (r.z) partie.finale = { points: r.z[0], fait: !!r.z[1] };
  partie.courante = r.c >= 0 ? id(r.c) || null : null;
  return partie;
}
/* Points reçus du tableau de bord : il compare avec ce qu'il a envoyé, pour ne rien compter deux fois */
const parDirect = (partie) => partie.ajustements.filter((a) => a.d).reduce((t, a) => t + a.points, 0);
/* Ce que lit l'organisateur : juste de quoi classer */
export function resultat(P, partie) {
  const b = bilan(P, partie);
  return { i: partie.id, n: partie.equipe.nom, c: partie.equipe.couleur, k: partie.equipe.numero, p: b.total, m: b.max, f: b.faites, e: b.erreurs, h: b.indices, q: b.quetesFaites, d: Math.round(b.duree / 1000), z: partie.fin ? 1 : 0, a: parDirect(partie), r: P.etapes.map((e) => { const s = partie.etapes[e.id]; return s ? [LETTRE[s.etat] || 'n', s.points || 0, s.erreurs || 0, s.indices || 0, ...temps(s)] : 0; }) };
}
/* Combien de secondes pour trouver l'endroit, puis sur l'épreuve. Sert au bilan du créateur. */
const temps = (s) => { const sec = (a, b) => (a && b && b > a ? Math.min(35999, Math.round((b - a) / 1000)) : 0); return s.arrivee ? [sec(s.debut, s.arrivee), sec(s.arrivee, s.fin)] : s.etat === 'aller' ? [0, 0] : [0, sec(s.debut, s.fin)]; };

/* Heure limite « 16:30 » → minutes restantes (négatif si dépassée) ; null sans heure limite */
export function minutesRestantes(P, partie, maintenant = new Date()) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(P.options.heureLimite || '');
  if (!m || partie?.fin) return null;
  const debut = new Date(partie?.debut || maintenant), fin = new Date(debut);
  fin.setHours(+m[1], +m[2], 0, 0);
  if (debut - fin > 12 * 3600000) fin.setDate(fin.getDate() + 1); // une fête du soir peut finir après minuit
  const r = Math.round((fin - maintenant) / 60000);
  return Math.abs(r) > 12 * 60 ? null : r;
}
/* Le rôle de chacun tourne à chaque étape */
export const roleDe = (joueur, rang) => ROLES[(joueur + rang) % ROLES.length];
