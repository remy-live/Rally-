/* Images, sons, voix, vidéos, animations et liens d'une étape, à leur moment. */
import { h, icone, bouton, texteRiche, lienSur } from '../noyau/dom.js';
import { t, langueActive } from '../noyau/langue.js';
import { extrait, lire, taire, voixPossible, estMuet } from '../noyau/sons.js';
import { animation } from '../noyau/animations.js';
import { chargerImage, dessinerDevoile, toile } from '../noyau/images.js';
import { agrandir } from '../noyau/zoom.js';

/* Bouton lecture / pause d'un extrait */
export function boutonSon(url, { debut = 0, fin = 0, texte = t('Écouter'), auto = false, classe = 'secondaire' } = {}) {
  let j = null;
  const b = h('button', { type: 'button', class: `btn son ${classe}`, onclick: () => (j ? j.arreter() : jouer(true)) }, icone('play', 20), h('span', texte));
  const etat = (on) => { b.classList.toggle('on', on); b.replaceChildren(icone(on ? 'pause' : 'play', 20), h('span', on ? t('Arrêter') : texte)); };
  const jouer = (forcer) => { j = extrait(url, debut, fin, { forcer, surFin: () => { j = null; etat(false); } }); etat(!!j); if (!forcer && j.el.paused) setTimeout(() => j?.el.paused && j.arreter(), 700); };
  if (auto && !estMuet()) setTimeout(() => b.isConnected && jouer(false), 500);
  b.arreter = () => j?.arreter();
  return b;
}

/* Une image cachée, qu'on dévoile cran par cran (chaque cran peut coûter un point) */
const CRANS = 6;
export function imageDevoile(jeu, e, m, src) {
  const s = jeu.etatEtape(e.id), niveaux = (s.devoile ||= {}), cout = m.cout ?? 1;
  const cv = toile(10, 10), boite = h('figure', { class: 'media devoile' }, cv), centre = m.centre || { x: 0.5, y: 0.5 };
  let im = null;
  const net = () => jeu.finie(e.id) || (niveaux[m.id] || 0) >= CRANS;
  const dessiner = () => {
    if (im) dessinerDevoile(cv, im, m.effet, net() ? 1 : (niveaux[m.id] || 0) / CRANS, centre);
    b.hidden = net();
  };
  const b = bouton(cout ? t('Dévoiler un peu (−{n})', { n: cout }) : t('Dévoiler un peu'), { icone: 'eye', classe: 'secondaire petit', onclick: () => { niveaux[m.id] = (niveaux[m.id] || 0) + 1; jeu.garder(); dessiner(); } });
  chargerImage(src).then((x) => { im = x; const k = Math.min(1, 1000 / Math.max(x.naturalWidth, x.naturalHeight)); cv.width = x.naturalWidth * k; cv.height = x.naturalHeight * k; dessiner(); }).catch(() => {});
  boite.append(b);
  boite.devoiler = dessiner;
  return boite;
}

export function personnageDe(P, id) { return P.personnages.find((p) => p.id === id) || null; }
export function bulle(jeu, perso, texte, extra) {
  if (!perso && !texte) return null;
  const img = perso?.image && jeu.media(perso.image);
  return h('div', { class: 'bulle' }, h('div', { class: 'perso' }, img ? h('img', { src: img, alt: '' }) : h('span', { 'aria-hidden': 'true' }, perso?.emoji || '🗨️')), h('div', { class: 'bulle-texte' }, extra?.classList?.contains('rond') && extra, perso?.nom && h('b', perso.nom), texte && texteRiche(texte), !extra?.classList?.contains('rond') && extra));
}
export function boutonLire(texte, langue = langueActive()) {
  if (!voixPossible() || !String(texte || '').trim()) return null;
  let on = false;
  const b = h('button', { type: 'button', class: 'btn rond discret petit', 'aria-label': t('Lire à voix haute'), title: t('Lire à voix haute'), onclick: () => {
    if (on) return taire();
    on = lire(texte, langue, () => { on = false; b.replaceChildren(icone('volume-2', 20)); });
    if (on) b.replaceChildren(icone('square', 18));
  } }, icone('volume-2', 20));
  return b;
}

/* Rend les éléments des médias d'un moment */
export function mediasDe(jeu, e, moment) {
  return (e.medias || []).filter((m) => m.moment === moment).map((m) => {
    const src = m.media && jeu.media(m.media);
    if (m.type === 'image') {
      if (!src) return null;
      if (['pixel', 'flou', 'zoom'].includes(m.effet)) return imageDevoile(jeu, e, m, src);
      const img = h('img', { src, alt: m.texte || '', loading: 'lazy' });
      if (m.effet === 'cacher') {
        const f = h('figure', { class: 'media cachee' }, img, h('button', { type: 'button', onclick: () => f.classList.remove('cachee') }, icone('eye'), t('Toucher pour découvrir')), m.texte && h('figcaption', m.texte));
        return f;
      }
      return h('figure', { class: 'media' }, h('button', { type: 'button', class: 'media-loupe', 'aria-label': t('Agrandir'), onclick: () => agrandir(src, m.texte) }, img), m.texte && h('figcaption', m.texte));
    }
    if (m.type === 'son') return src && h('div', { class: 'media' }, boutonSon(src, { debut: m.debut, fin: m.fin, texte: m.texte || t('Écouter l’extrait'), auto: m.auto !== false }));
    if (m.type === 'voix') {
      const p = personnageDe(jeu.P, m.personnage);
      return bulle(jeu, p || { emoji: '🗨️' }, m.montrer === false ? '' : m.texte, src ? boutonSon(src, { texte: t('Écouter'), auto: m.auto !== false, classe: 'secondaire petit' }) : boutonLire(m.texte));
    }
    if (m.type === 'video') return src && h('figure', { class: 'media' }, h('video', { src, controls: true, playsinline: true, preload: 'metadata' }), m.texte && h('figcaption', m.texte));
    if (m.type === 'animation') return h('div', { class: 'media' }, animation(m.animation, m.texte));
    if (m.type === 'lien') { const u = lienSur(m.url); return u && h('div', { class: 'media' }, h('a', { class: 'btn secondaire', href: u, target: '_blank', rel: 'noopener noreferrer' }, icone('external-link', 20), h('span', m.texte || u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40))), h('p', { class: 'aide' }, t('Demande du réseau. Facultatif.'))); }
    return null;
  }).filter(Boolean);
}
