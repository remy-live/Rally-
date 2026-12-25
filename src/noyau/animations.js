/* Animations prêtes à l'emploi : coffre, parchemin, carte, balise, confettis. Dessinées en SVG, coupées si l'appareil demande moins de mouvement. */
import { h, svg, mouvementReduit, texteRiche } from './dom.js';
import { t } from './langue.js';

export const ANIMATIONS = {
  coffre: 'Coffre qui s’ouvre', parchemin: 'Parchemin qui se déroule', carte: 'Carte au trésor', balise: 'Balise hissée', confettis: 'Confettis', etoiles: 'Pluie d’étoiles',
};
const anim = (el, etapes, options) => (mouvementReduit() || !el?.animate ? null : el.animate(etapes, { fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)', ...options }));

function coffre(contenu) {
  const s = svg('0 -34 240 234', `
    <ellipse cx="120" cy="182" rx="92" ry="11" fill="#000" opacity=".14"/>
    <g class="lueur"><circle cx="120" cy="92" r="66" fill="#ffd257" opacity=".5"/><path d="M120 6v52M52 34l34 38M188 34l-34 38M30 96h46M210 96h-46" stroke="#ffd257" stroke-width="8" stroke-linecap="round"/></g>
    <g class="tresor"><circle cx="96" cy="96" r="13" fill="#ffc93c" stroke="#b97700" stroke-width="3"/><circle cx="121" cy="86" r="14" fill="#ffe08a" stroke="#b97700" stroke-width="3"/><circle cx="146" cy="96" r="13" fill="#ffc93c" stroke="#b97700" stroke-width="3"/><path d="m108 104 13-17 14 17-14 14z" fill="#56c4d8" stroke="#1c7181" stroke-width="3" stroke-linejoin="round"/></g>
    <path d="M44 104h152v62a10 10 0 0 1-10 10H54a10 10 0 0 1-10-10z" fill="#9a5b2c" stroke="#4a2810" stroke-width="5"/><path d="M44 124h152M76 104v72M164 104v72" stroke="#4a2810" stroke-width="4"/>
    <g class="couvercle"><path d="M44 104V88a40 34 0 0 1 40-34h72a40 34 0 0 1 40 34v16z" fill="#b36d37" stroke="#4a2810" stroke-width="5"/><path d="M76 104V56M164 104V56" stroke="#4a2810" stroke-width="4"/><path d="M105 92h30v24a15 15 0 0 1-30 0z" fill="#ffd257" stroke="#8a5a00" stroke-width="4"/><circle cx="120" cy="106" r="4.5" fill="#8a5a00"/></g>`, { class: 'anim-svg', role: 'img', 'aria-label': t('Un coffre s’ouvre') });
  const q = (c) => s.querySelector('.' + c);
  q('couvercle').style.transformOrigin = '44px 104px';
  q('couvercle').style.transform = 'rotate(-34deg)';
  anim(s, [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380 });
  anim(q('couvercle'), [{ transform: 'rotate(0)' }, { transform: 'rotate(3deg)', offset: 0.15 }, { transform: 'rotate(-3deg)', offset: 0.3 }, { transform: 'rotate(0)', offset: 0.4 }, { transform: 'rotate(-40deg)', offset: 0.8 }, { transform: 'rotate(-34deg)' }], { duration: 1300, delay: 350 });
  anim(q('tresor'), [{ transform: 'translateY(34px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 600, delay: 1200 });
  q('lueur').style.transformOrigin = '120px 92px';
  anim(q('lueur'), [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 700, delay: 1150 });
  return h('div', { class: 'anim' }, s, contenu && h('div', { class: 'anim-texte' }, contenu));
}
function parchemin(contenu) {
  const corps = h('div', { class: 'parchemin-corps' }, contenu);
  const el = h('div', { class: 'anim parchemin' }, h('div', { class: 'rouleau' }), corps, h('div', { class: 'rouleau' }));
  requestAnimationFrame(() => {
    const H = corps.scrollHeight;
    anim(corps, [{ maxHeight: '0px', opacity: 0.4 }, { maxHeight: `${H}px`, opacity: 1 }], { duration: 1100, delay: 250, fill: 'backwards' });
  });
  return el;
}
function carte(contenu) {
  const s = svg('0 0 260 180', '<path d="M14 26 74 12l56 16 60-16 56 14v138l-56-14-60 16-56-16-60 14z" fill="#f1ddb0" stroke="#7a5326" stroke-width="4" stroke-linejoin="round"/><path d="M74 12v138M130 28v138M190 12v138" stroke="#7a5326" stroke-width="2" opacity=".45"/><path d="M34 60q18-14 34 0t34 0" fill="none" stroke="#5b9bb0" stroke-width="4" stroke-linecap="round"/><path d="m206 120 10-18 10 18zM222 124l9-16 9 16z" fill="#6c9a5b"/><path class="tracee" d="M42 134C70 96 92 142 118 112S150 62 176 74s14 24 30-6" fill="none" stroke="#b3261e" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 12"/><g class="croix" stroke="#b3261e" stroke-width="8" stroke-linecap="round"><path d="m198 44 20 20M218 44l-20 20"/></g>', { class: 'anim-svg', role: 'img', 'aria-label': t('Une carte au trésor') });
  anim(s, [{ transform: 'scaleX(.08)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], { duration: 800 });
  s.querySelector('.croix').style.transformOrigin = '208px 54px';
  anim(s.querySelector('.tracee'), [{ clipPath: 'inset(-20px 100% -20px 0)' }, { clipPath: 'inset(-20px 0 -20px 0)' }], { duration: 1300, delay: 700 });
  anim(s.querySelector('.croix'), [{ transform: 'scale(3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 350, delay: 1950 });
  return h('div', { class: 'anim' }, s, contenu && h('div', { class: 'anim-texte' }, contenu));
}
function balise(contenu) {
  const s = svg('0 0 200 200', '<path d="M100 8v184" stroke="#6b7a78" stroke-width="7" stroke-linecap="round"/><path d="M60 26h80" stroke="#6b7a78" stroke-width="6" stroke-linecap="round"/><g class="toile"><path d="M56 40h88v88H56z" fill="#fff"/><path d="M144 40v88H56z" fill="#e8590c"/><path d="M56 40h88v88H56z" fill="none" stroke="#16262b" stroke-width="4"/></g>', { class: 'anim-svg', role: 'img', 'aria-label': t('La balise est hissée') });
  s.querySelector('.toile').style.transformOrigin = '100px 40px';
  anim(s.querySelector('.toile'), [{ transform: 'translateY(90px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.6 }, { transform: 'rotate(5deg)', offset: 0.75 }, { transform: 'rotate(-4deg)', offset: 0.88 }, { transform: 'rotate(0)' }], { duration: 1500 });
  return h('div', { class: 'anim' }, s, contenu && h('div', { class: 'anim-texte' }, contenu));
}

/* Confettis sur tout l'écran ; s'efface tout seul */
export function confettis({ duree = 2600, etoiles = false, nombre = 130, couleurs } = {}) {
  if (mouvementReduit() || typeof document === 'undefined') return;
  const cv = h('canvas', { class: 'confettis', 'aria-hidden': 'true' }), g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const hote = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  hote.append(cv);
  const L = innerWidth, H = innerHeight;
  cv.width = L * dpr; cv.height = H * dpr;
  g.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement), teintes = couleurs || [css.getPropertyValue('--accent').trim(), css.getPropertyValue('--vif').trim(), css.getPropertyValue('--ok').trim(), '#ffc93c', '#ffffff'];
  const p = Array.from({ length: nombre }, (_, i) => ({ x: L * (0.5 + (Math.random() - 0.5) * 0.5), y: H * 0.34 + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * 15, vy: -5 - Math.random() * 13, t: 6 + Math.random() * 8, a: Math.random() * 7, va: (Math.random() - 0.5) * 0.35, c: teintes[i % teintes.length] }));
  const t0 = performance.now();
  let avant = t0;
  const etoile = (r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
  (function pas(maintenant) {
    const dt = Math.min(2.5, (maintenant - avant) / 16.7), k = (maintenant - t0) / duree;
    avant = maintenant;
    g.clearRect(0, 0, L, H);
    if (k >= 1) return cv.remove();
    g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
    for (const q of p) {
      q.vy += 0.42 * dt; q.vx *= 0.985; q.x += q.vx * dt; q.y += Math.min(q.vy, 7) * dt; q.a += q.va * dt;
      g.save();
      g.translate(q.x, q.y);
      g.rotate(q.a);
      g.fillStyle = q.c;
      if (etoiles) etoile(q.t); else g.fillRect(-q.t / 2, -q.t / 3.4, q.t, (q.t / 1.7) * Math.abs(Math.cos(q.a * 1.7)) + 1);
      g.restore();
    }
    requestAnimationFrame(pas);
  })(t0);
}

/* Rend l'élément à placer dans la page (les confettis tombent par-dessus) */
export function animation(nom, texte) {
  const contenu = texte ? texteRiche(texte) : null;
  if (nom === 'coffre') return coffre(contenu);
  if (nom === 'parchemin') return parchemin(contenu || '');
  if (nom === 'carte') return carte(contenu);
  if (nom === 'balise') return balise(contenu);
  confettis({ etoiles: nom === 'etoiles' });
  return contenu ? h('div', { class: 'anim-texte' }, contenu) : h('span');
}
