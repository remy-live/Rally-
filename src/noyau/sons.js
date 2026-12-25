/* Jingles fabriqués par le navigateur (aucun fichier), musiques d'ambiance, extraits et lecture à voix haute.
   Sur iPhone, rien ne sonne avant un premier appui : debloquer() est appelé par le bouton « Lancer ». */
import { local } from './stockage.js';
import { melanger } from './dom.js';
import { estIphone } from './liens.js';

let ctx = null, muet = local.lire('muet', false);
const abonnes = new Set();
export const estMuet = () => muet;
export function regler(m) {
  muet = !!m;
  local.ecrire('muet', muet);
  if (muet) { taire(); arreterTous(); musique?.el.pause(); } else lancerMusique();
  abonnes.forEach((f) => f(muet));
}
export const surMuet = (f) => { abonnes.add(f); return () => abonnes.delete(f); };

function contexte() {
  if (!ctx) try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  if (ctx?.state === 'suspended' || ctx?.state === 'interrupted') ctx.resume().catch(() => {});
  return ctx;
}
export function debloquer() {
  const c = contexte();
  if (!c) return;
  const s = c.createBufferSource();
  s.buffer = c.createBuffer(1, 1, 22050);
  s.connect(c.destination);
  s.start(0);
}

/* ---------- Lecteurs ---------- */
/* Sur iPhone, un son ne part tout seul que si son lecteur a été préparé pendant un appui. On en garde en réserve, prêts à servir,
   et ce qui a été refusé (page rouverte en pleine partie) repart à l'appui suivant. */
const reserve = [], prets = new WeakSet();
const prendre = () => reserve.pop() || new Audio();
function rendre(el) {
  el.pause();
  el.removeAttribute('src');
  el.load();
  el.loop = false;
  el.volume = 1;
  reserve.unshift(el);
}
function appui() {
  while (reserve.length < 3) reserve.push(new Audio());
  for (const el of reserve) if (!prets.has(el)) { prets.add(el); el.load(); }
  if (ctx) contexte();
  if (musique?.el.paused) lancerMusique();
}
if (typeof document !== 'undefined') document.addEventListener?.('click', appui, true);

/* [fréquence, départ, durée, forme, volume] */
const JINGLES = {
  arrivee: [[523, 0, 0.16], [659, 0.12, 0.16], [784, 0.24, 0.16], [1047, 0.36, 0.5]],
  juste: [[660, 0, 0.13], [880, 0.1, 0.3]],
  faux: [[233, 0, 0.18, 'triangle'], [175, 0.14, 0.34, 'triangle']],
  indice: [[988, 0, 0.09], [784, 0.09, 0.2]],
  poincon: [[140, 0, 0.05, 'square', 0.5], [90, 0.03, 0.09, 'triangle', 0.9]],
  tic: [[1200, 0, 0.03, 'square', 0.25]],
  recompense: [[784, 0, 0.1], [988, 0.08, 0.1], [1318, 0.16, 0.1], [1568, 0.24, 0.45]],
  fin: [[523, 0, 0.18, 'triangle'], [523, 0.18, 0.1, 'triangle'], [523, 0.3, 0.1, 'triangle'], [698, 0.42, 0.34, 'triangle'], [659, 0.78, 0.16, 'triangle'], [698, 0.96, 0.16, 'triangle'], [784, 1.14, 0.7, 'triangle']],
  chaud: [[880, 0, 0.07]],
  alerte: [[587, 0, 0.18], [587, 0.28, 0.18], [587, 0.56, 0.3]],
};
export function jingle(nom, { hauteur = 1 } = {}) {
  if (muet || !JINGLES[nom]) return;
  const c = contexte();
  if (!c) return;
  const t0 = c.currentTime + 0.01;
  for (const [f, d, l, forme = 'sine', vol = 1] of JINGLES[nom]) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = forme;
    o.frequency.value = f * hauteur;
    g.gain.setValueAtTime(0.0001, t0 + d);
    g.gain.exponentialRampToValueAtTime(0.2 * vol, t0 + d + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + l);
    o.connect(g).connect(c.destination);
    o.start(t0 + d);
    o.stop(t0 + d + l + 0.03);
  }
}
/* Une note tenue (Simon) */
export function note(f, ms = 350) {
  if (muet) return;
  const c = contexte();
  if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
  g.gain.setValueAtTime(0.25, t + ms / 1000 - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + ms / 1000 + 0.02);
}

export function vibrer(motif = 60) {
  try { navigator.vibrate?.(motif); } catch { /* iPhone : pas de vibration */ }
}

/* ---------- Extraits ---------- */
const joues = new Set();
/* Joue un son de « debut » à « fin » (secondes) ; rend { arreter, el } */
export function extrait(url, debut = 0, fin = 0, { surFin, forcer = false } = {}) {
  arreterTous();
  const el = prendre(), ecoute = new AbortController(), { signal } = ecoute;
  const j = { el, arreter: () => { if (!joues.delete(j)) return; ecoute.abort(); clearInterval(t); rendre(el); baisserMusique(false); surFin?.(); } };
  const t = setInterval(() => { if (fin && el.currentTime >= fin) j.arreter(); }, 60);
  el.addEventListener('ended', j.arreter, { signal });
  el.addEventListener('loadedmetadata', () => { if (debut) el.currentTime = debut; }, { signal, once: true });
  el.preload = 'auto';
  el.src = url;
  joues.add(j);
  baisserMusique(true);
  if (!muet || forcer) el.play().catch(() => j.arreter());
  return j;
}
export function arreterTous() {
  [...joues].forEach((j) => j.arreter());
}

/* ---------- Musiques d'ambiance : plusieurs par moment, tirées au sort, jamais deux fois de suite la même ---------- */
let musique = null;
const sacs = {}, derniere = {};
function piocher(moment, liste) {
  if (!sacs[moment]?.length) {
    const s = melanger(liste);
    if (s.length > 1 && s[0] === derniere[moment]) s.push(s.shift());
    sacs[moment] = s;
  }
  return (derniere[moment] = sacs[moment].shift());
}
/* liste : adresses des musiques de ce moment ; liste vide = silence */
export function ambiance(moment, liste, volume = 0.45) {
  if (musique?.moment === moment) return;
  const ancienne = musique;
  musique = null;
  if (ancienne) fondu(ancienne.el, 0, 700, () => rendre(ancienne.el));
  if (!liste?.length) return;
  const el = prendre();
  el.src = piocher(moment, liste);
  el.loop = true;
  el.volume = 0;
  musique = { moment, el, volume };
  lancerMusique();
}
function lancerMusique() {
  if (!musique || muet || baisse || document.hidden) return;
  const { el, volume } = musique;
  el.play().then(() => musique?.el === el && fondu(el, volume, 900)).catch(() => {}); // refusé : l'appui suivant la relance
}
const fondus = new WeakMap();
function fondu(el, cible, ms, ensuite) {
  clearInterval(fondus.get(el));
  // Un iPhone garde son propre volume : on passe d'une musique à l'autre sans fondu
  if (estIphone()) { el.volume = cible; return void ensuite?.(); }
  const v0 = el.volume, t0 = performance.now();
  const t = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = v0 + (cible - v0) * k;
    if (k === 1) { clearInterval(t); ensuite?.(); }
  }, 50);
  fondus.set(el, t);
}
let baisse = false;
function baisserMusique(oui) {
  if (!musique || baisse === oui) { baisse = oui; return; }
  baisse = oui;
  // iOS ne laisse pas régler le volume : on met la musique en pause pendant un extrait
  if (oui) musique.el.pause(); else lancerMusique();
}
if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', () => {
  if (!musique) return;
  if (document.hidden) musique.el.pause(); else lancerMusique();
});

/* ---------- Lecture à voix haute ---------- */
export const voixPossible = () => 'speechSynthesis' in window;
let surFinVoix = null;
export function lire(texte, langue = 'fr', surFin) {
  if (!voixPossible() || !texte) return false;
  taire();
  const u = new SpeechSynthesisUtterance(String(texte).replace(/https?:\/\/\S+/g, ''));
  u.lang = langue === 'en' ? 'en-GB' : 'fr-FR';
  const v = speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().startsWith(langue));
  const choix = v.find((x) => x.localService && /premium|enhanced|amélior/i.test(x.name)) || v.find((x) => x.default) || v.find((x) => x.lang === u.lang) || v[0];
  if (choix) u.voice = choix;
  u.rate = 1;
  surFinVoix = surFin || null;
  u.onend = u.onerror = () => { const f = surFinVoix; surFinVoix = null; f?.(); };
  speechSynthesis.speak(u);
  return true;
}
export function taire() {
  if (voixPossible()) speechSynthesis.cancel();
  const f = surFinVoix;
  surFinVoix = null;
  f?.();
}
