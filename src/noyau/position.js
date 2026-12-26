/* Où est-on ? Mesure à la demande (on garde la meilleure position de quelques secondes), suivi quand on le demande, et boussole.
   En répétition, une position simulée remplace le GPS. */

const RAD = Math.PI / 180, RT = 6371008.8;

export function distance(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * RT * Math.asin(Math.min(1, Math.sqrt(s)));
}
export function cap(a, b) {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
/* Le point situé à « m » mètres de « a » dans la direction « angle » */
export function destination(a, angle, m) {
  const d = m / RT, t = angle * RAD, f1 = a.lat * RAD, l1 = a.lon * RAD;
  const f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
  return { lat: f2 / RAD, lon: ((l2 / RAD + 540) % 360) - 180 };
}
const POINTS = ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'];
const POINTS_EN = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const cardinal = (angle, langue = 'fr') => (langue === 'en' ? POINTS_EN : POINTS)[Math.round(((angle % 360) + 360) % 360 / 45) % 8];

/* ---------- Source ---------- */
let simulee = null;
const abonnesSimu = new Set();
export function simuler(p) {
  simulee = p ? { precision: 5, t: Date.now(), ...p } : null;
  if (simulee) abonnesSimu.forEach((f) => f({ ...simulee, t: Date.now() }));
}
export const simulation = () => simulee;
let modeSimule = false;
export const activerSimulation = () => { modeSimule = true; };
export const enSimulation = () => modeSimule;

export const disponible = () => modeSimule || 'geolocation' in navigator;
let derniere = null;
export const dernierePosition = () => (modeSimule ? simulee : derniere);

const lireFix = (p) => ({ lat: p.coords.latitude, lon: p.coords.longitude, precision: p.coords.accuracy, capGps: p.coords.heading, vitesse: p.coords.speed, t: Date.now() });

/* Erreur lisible : code « refus », « indisponible » ou « lent » */
export class ErreurPosition extends Error {
  constructor(code) { super(code); this.code = code; }
}

const ATTENTE_ACCORD = 25000;
/* Quand la position est déjà suivie, la dernière mesure suffit : un téléphone immobile n'en envoie plus de nouvelles */
let suivis = 0;
const recente = (age, precision) => (suivis > 0 && derniere && Date.now() - derniere.t < age && derniere.precision <= precision ? derniere : null);
/* Écoute pendant « duree » ms, s'arrête plus tôt si la précision est bonne ; rend la meilleure position */
export function mesurer({ duree = 9000, bonne = 12, surProgres } = {}) {
  if (modeSimule) {
    return new Promise((ok, non) => setTimeout(() => (simulee ? ok({ ...simulee, t: Date.now() }) : non(new ErreurPosition('indisponible'))), 350));
  }
  if (!('geolocation' in navigator)) return Promise.reject(new ErreurPosition('indisponible'));
  if (recente(20000, 25)) return Promise.resolve(derniere);
  return new Promise((ok, non) => {
    let meilleure = null, fini = false, id = null, erreur = null;
    const finir = () => {
      if (fini) return;
      fini = true;
      clearTimeout(t);
      if (id != null) navigator.geolocation.clearWatch(id);
      if (meilleure) ok((derniere = meilleure));
      else if (recente(60000, 200)) ok(derniere);
      else non(new ErreurPosition(erreur || 'lent'));
    };
    let t = setTimeout(finir, duree), premiere = true;
    // La toute première fois, le téléphone demande l'autorisation : on laisse le temps de lire avant de compter
    navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'prompt' && premiere && !fini) { clearTimeout(t); t = setTimeout(finir, ATTENTE_ACCORD); } }).catch(() => {});
    id = navigator.geolocation.watchPosition((p) => {
      const f = lireFix(p);
      if (premiere) { premiere = false; clearTimeout(t); t = setTimeout(finir, duree); }
      if (!meilleure || f.precision <= meilleure.precision) meilleure = f;
      surProgres?.(meilleure);
      if (meilleure.precision <= bonne) { clearTimeout(t); t = setTimeout(finir, 900); }
    }, (e) => {
      erreur = e.code === 1 ? 'refus' : 'indisponible';
      if (e.code === 1) return finir();
      // Pas encore de signal : on laisse une rallonge avant d'abandonner
      if (!meilleure) { clearTimeout(t); t = setTimeout(finir, duree); }
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: duree + 6000 });
  });
}

/* Suivi continu (guide, chaud ou froid, terrain) ; rend la fonction qui l'arrête */
export function suivre(surPosition, surErreur) {
  if (modeSimule) {
    abonnesSimu.add(surPosition);
    if (simulee) setTimeout(() => abonnesSimu.has(surPosition) && surPosition({ ...simulee, t: Date.now() }), 0);
    return () => abonnesSimu.delete(surPosition);
  }
  if (!('geolocation' in navigator)) { surErreur?.(new ErreurPosition('indisponible')); return () => {}; }
  suivis++;
  const id = navigator.geolocation.watchPosition((p) => surPosition((derniere = lireFix(p))), (e) => surErreur?.(new ErreurPosition(e.code === 1 ? 'refus' : 'indisponible')),
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  let arrete = false;
  return () => { navigator.geolocation.clearWatch(id); if (!arrete) suivis--; arrete = true; };
}

/* Est-on arrivé ? La tolérance suit la précision annoncée par le téléphone (40 m au plus) */
export function arrive(fix, cible) {
  const d = distance(fix, cible);
  return { distance: d, ok: d <= (cible.rayon || 25) + Math.min(40, Math.max(0, (fix.precision || 0) - 5)), imprecis: (fix.precision || 0) > 100 };
}

/* ---------- Boussole ---------- */
/* Le même angle, écrit au plus près du précédent : sans cela, une aiguille animée fait un tour complet chaque fois qu'elle passe le nord */
export const suiteAngle = (avant, angle) => (avant == null ? angle : avant + ((((angle - avant) % 360) + 540) % 360) - 180);
export const boussolePossible = () => typeof DeviceOrientationEvent !== 'undefined';
let boussoleOk = null;
/* À appeler pendant un appui : iOS affiche alors sa demande d'autorisation */
export async function autoriserBoussole() {
  if (modeSimule || !boussolePossible()) return false;
  if (typeof DeviceOrientationEvent.requestPermission !== 'function') return (boussoleOk = true);
  try {
    boussoleOk = (await DeviceOrientationEvent.requestPermission()) === 'granted';
  } catch {
    boussoleOk = false;
  }
  return boussoleOk;
}
/* Appelle surCap(degrés depuis le nord) ; rend la fonction d'arrêt */
export function ecouterCap(surCap) {
  if (!boussolePossible() || modeSimule) return () => {};
  let absolu = false;
  const angleEcran = () => screen.orientation?.angle ?? (window.orientation || 0);
  const lireCap = (e) => {
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) return surCap((e.webkitCompassHeading + angleEcran() + 360) % 360);
    if (e.type === 'deviceorientationabsolute') absolu = true;
    if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null && (absolu === (e.type === 'deviceorientationabsolute'))) surCap((360 - e.alpha + angleEcran() + 360) % 360);
  };
  addEventListener('deviceorientationabsolute', lireCap);
  addEventListener('deviceorientation', lireCap);
  return () => {
    removeEventListener('deviceorientationabsolute', lireCap);
    removeEventListener('deviceorientation', lireCap);
  };
}

/* ---------- Projection du plan (Web Mercator, comme les cartes en ligne) ---------- */
const my = (lat) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * RAD) / 2));
export function surPlan(plan, p) {
  return { x: (p.lon - plan.ouest) / (plan.est - plan.ouest), y: (my(plan.nord) - my(p.lat)) / (my(plan.nord) - my(plan.sud)) };
}
