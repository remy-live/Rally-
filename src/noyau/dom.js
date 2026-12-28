/* Construire l'interface sans framework : h() fabrique un élément, tout texte est inséré comme texte (jamais comme HTML). */
import ICONES from './icones.js';
import { t } from './langue.js';

const SVG = 'http://www.w3.org/2000/svg';

export function h(balise, attributs, ...enfants) {
  const el = document.createElement(balise);
  if (attributs != null && (typeof attributs !== 'object' || attributs instanceof Node || Array.isArray(attributs))) {
    enfants.unshift(attributs);
    attributs = null;
  }
  let valeur;
  for (const [k, v] of Object.entries(attributs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, x] of Object.entries(v)) if (x != null) el.style.setProperty(p.startsWith('--') ? p : p.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), x);
    } else if (k === 'value') valeur = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  ajouter(el, enfants);
  if (valeur !== undefined) el.value = valeur; // après les enfants : une liste déroulante en a besoin
  return el;
}

/* Un « ? » ou un guillemet ne commence jamais une ligne */
const insecables = (x) => (/ [;:!?»]|« /.test(x) ? x.replace(/ ([;:!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : x);
export function ajouter(el, enfants) {
  for (const e of enfants) {
    if (e == null || e === false || e === true) continue;
    if (Array.isArray(e)) ajouter(el, e);
    else el.append(e instanceof Node ? e : document.createTextNode(insecables(String(e))));
  }
  return el;
}

export function vider(el, ...enfants) {
  el.replaceChildren();
  return ajouter(el, enfants);
}

export const $ = (s, racine = document) => racine.querySelector(s);
export const $$ = (s, racine = document) => [...racine.querySelectorAll(s)];

/* Dessin SVG écrit par l'appli (jamais avec du texte venu d'un parcours) */
export function svg(vue, contenu, attributs = {}) {
  const el = document.createElementNS(SVG, 'svg');
  el.setAttribute('viewBox', vue);
  for (const [k, v] of Object.entries(attributs)) if (v != null && v !== false) el.setAttribute(k, v);
  el.innerHTML = contenu;
  return el;
}

export function icone(nom, taille = 22, classe = '') {
  return svg('0 0 24 24', ICONES[nom] || '', {
    width: taille, height: taille, fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: `ico ${classe}`.trim(),
  });
}

/* Bouton : icône facultative + texte */
export function bouton(texte, { icone: ico, classe = '', titre, taille, type = 'button', ...reste } = {}) {
  return h('button', { type, class: `btn ${classe}`.trim(), 'aria-label': !texte && titre ? titre : null, title: titre || null, ...reste },
    ico && icone(ico, taille || (texte ? 20 : 22)), texte && h('span', texte));
}

/* Paragraphes et liens : le texte d'un parcours peut contenir des retours à la ligne et des adresses https:// */
export function texteRiche(texte, { liens = true } = {}) {
  const f = document.createDocumentFragment();
  String(texte || '').split(/\n{2,}/).forEach((bloc) => {
    if (!bloc.trim()) return;
    const p = h('p');
    bloc.split('\n').forEach((ligne, i) => {
      if (i) p.append(h('br'));
      if (!liens) return p.append(insecables(ligne));
      ligne.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).forEach((bout, k) => {
        p.append(k % 2 ? h('a', { href: bout, target: '_blank', rel: 'noopener noreferrer' }, bout.replace(/^https?:\/\/(www\.)?/, '')) : insecables(bout));
      });
    });
    f.append(p);
  });
  return f;
}

/* Adresse sûre pour un lien venu d'un parcours */
export const lienSur = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : null);

/* ---------- Messages brefs ---------- */
let zoneMessages;
export function message(texte, { type = 'info', duree = 3600, action, surAction } = {}) {
  if (!zoneMessages || !zoneMessages.isConnected) {
    zoneMessages = h('div', { class: 'messages', role: 'status', 'aria-live': 'polite' });
    document.body.append(zoneMessages);
  }
  // Une boîte de dialogue ouverte est au-dessus de tout : le message y prend place
  const boite = $$('dialog[open]').pop();
  (boite || document.body).append(zoneMessages);
  const m = h('div', { class: `message ${type}` }, icone({ succes: 'circle-check', erreur: 'triangle-alert', info: 'info' }[type] || 'info', 20), h('span', texte),
    action && h('button', { type: 'button', onclick: () => { oter(); surAction?.(); } }, action));
  const oter = () => { m.classList.add('part'); setTimeout(() => m.remove(), 250); };
  while (zoneMessages.children.length > 2) zoneMessages.firstChild.remove();
  zoneMessages.append(m);
  setTimeout(oter, action ? Math.max(duree, 6000) : duree);
  return oter;
}

/* ---------- Boîtes de dialogue ---------- */
/* boutons : [{ texte, valeur, classe }]. Rend une promesse avec la valeur choisie (null si on ferme). */
export function dialogue({ titre, corps, boutons = [{ texte: t('Fermer'), valeur: null }], classe = '', fermable = true, large = false, surOuvre }) {
  return new Promise((rendre) => {
    let fini = false;
    const fermer = (v) => {
      if (fini) return;
      fini = true;
      d.close();
      d.remove();
      rendre(v);
    };
    const d = h('dialog', { class: `boite ${large ? 'large' : ''} ${classe}`, 'aria-label': titre || null },
      h('div', { class: 'boite-tete' }, titre ? h('h2', titre) : h('span'), fermable && h('button', { type: 'button', class: 'btn rond discret', 'aria-label': t('Fermer'), onclick: () => fermer(null) }, icone('x'))),
      h('div', { class: 'boite-corps' }, typeof corps === 'function' ? null : corps),
      boutons.length > 0 && h('div', { class: 'boite-pied' }, boutons.map((b) => h('button', { type: 'button', class: `btn ${b.classe || ''}`, onclick: () => fermer(typeof b.valeur === 'function' ? b.valeur() : b.valeur) }, b.icone && icone(b.icone, 20), h('span', b.texte)))));
    if (typeof corps === 'function') ajouter($('.boite-corps', d), [corps(fermer, d)]);
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (fermable) fermer(null); });
    d.addEventListener('pointerdown', (e) => { if (fermable && e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fermer(null); } });
    document.body.append(d);
    d.showModal();
    surOuvre?.(d, fermer);
  });
}

export const confirmer = (texte, { titre = t('Confirmer'), ok = t('Oui'), non = t('Annuler'), danger = false } = {}) =>
  dialogue({ titre, corps: texteRiche(texte), boutons: [{ texte: non, valeur: false, classe: 'secondaire' }, { texte: ok, valeur: true, classe: danger ? 'danger' : '' }] }).then((v) => v === true);

export function demander(texte, { titre = '', valeur = '', ok = t('Valider'), type = 'text', mode, aide, max = 200, placeholder } = {}) {
  return dialogue({
    titre: titre || texte,
    boutons: [],
    corps: (fermer) => {
      const champ = h('input', { class: 'champ', type, inputmode: mode, value: valeur, maxlength: max, placeholder, autocomplete: 'off' });
      setTimeout(() => { champ.focus(); champ.select(); }, 60);
      return h('form', { onsubmit: (e) => { e.preventDefault(); fermer(champ.value.trim()); } },
        titre && h('label', { class: 'etiquette' }, texte), champ, aide && h('p', { class: 'aide' }, aide),
        h('div', { class: 'boite-pied' }, h('button', { type: 'button', class: 'btn secondaire', onclick: () => fermer(null) }, t('Annuler')), h('button', { type: 'submit', class: 'btn' }, ok)));
    },
  });
}

/* Menu : une liste d'actions dans une feuille (téléphone) ou une petite boîte (ordinateur) */
export const menu = (titre, actions) =>
  dialogue({
    titre, classe: 'menu', boutons: [],
    corps: (fermer) => h('div', { class: 'menu-liste' }, actions.filter(Boolean).map((a) =>
      h('button', { type: 'button', class: `menu-item ${a.danger ? 'danger' : ''}`, disabled: a.inactif, onclick: () => { fermer(a.valeur ?? null); a.faire?.(); } },
        a.icone && icone(a.icone), h('span', h('b', a.texte), a.aide && h('small', a.aide))))),
  });

/* ---------- Divers ---------- */
export const identifiant = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
export const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const borner = (v, min, max) => Math.min(max, Math.max(min, v));
export function differer(fn, ms) {
  let t, derniers;
  const f = (...a) => { derniers = a; clearTimeout(t); t = setTimeout(() => { t = null; fn(...a); }, ms); };
  f.vite = () => { if (t) { clearTimeout(t); t = null; fn(...derniers); } };
  f.annuler = () => { clearTimeout(t); t = null; };
  return f;
}
export const pluriel = (n, un, plusieurs) => `${n} ${Math.abs(n) >= 2 ? plusieurs || un + 's' : un}`;
export const melanger = (liste, alea = Math.random) => {
  const a = liste.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const mouvementReduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function telecharger(blob, nom) {
  const a = h('a', { href: URL.createObjectURL(blob), download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export const nomFichier = (t, defaut = 'rallye') => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || defaut;

/* Donner un ou plusieurs fichiers : partage du téléphone si possible, sinon téléchargement */
export async function donnerFichiers(fichiers, titre) {
  if (navigator.canShare?.({ files: fichiers }) && /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent)) {
    const partager = async () => { try { await navigator.share({ files: fichiers, title: titre }); return 'donne'; } catch (e) { return { AbortError: 'non', NotAllowedError: 'appui' }[e?.name] || 'panne'; } };
    let r = await partager();
    // Un partage ne s'ouvre que pendant un appui : quand la préparation a été longue, on en demande un nouveau
    if (r === 'appui') r = (await dialogue({ titre: t('C’est prêt'), boutons: [], corps: (fermer) => bouton(t('Enregistrer ou envoyer'), { icone: 'share-2', classe: 'grand', onclick: async () => fermer(await partager()) }) })) || 'non';
    if (r === 'donne' || r === 'non') return r === 'donne';
  }
  fichiers.forEach((f, i) => setTimeout(() => telecharger(f, f.name), i * 400));
  return true;
}

export async function partagerLien(url, { titre, texte } = {}) {
  if (navigator.share) {
    try {
      await navigator.share({ title: titre, text: texte, url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  await copier(url);
}
export async function copier(texte, mot = t('Lien copié.')) {
  try {
    await navigator.clipboard.writeText(texte);
    message(mot, { type: 'succes' });
  } catch {
    const z = h('textarea', { class: 'champ', rows: 4, readonly: true }, texte);
    dialogue({ titre: 'À copier', corps: z, surOuvre: () => { z.focus(); z.select(); } });
  }
}

/* Attraper les erreurs oubliées : on prévient au lieu de laisser un écran figé */
export function surveillerErreurs() {
  let derniere = 0;
  const dire = (e) => {
    const err = e.reason || e.error;
    if (!err || err.name === 'AbortError') return;
    console.error(err);
    if (Date.now() - derniere < 8000) return;
    derniere = Date.now();
    message(t('Un problème est survenu. Si l’écran reste bloqué, rechargez la page : rien n’est perdu.'), { type: 'erreur', duree: 6000 });
  };
  addEventListener('error', dire);
  addEventListener('unhandledrejection', dire);
}
