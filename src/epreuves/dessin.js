import { h, t, valider, consigneValidation } from './commun.js';
import { icone } from '../noyau/dom.js';
import { chargerImage, toile, enBlob } from '../noyau/images.js';
import { VALIDATIONS } from './catalogue.js';

const COULEURS = ['#16262b', '#d62828', '#f77f00', '#ffca3a', '#2a9d4e', '#1e88e5', '#8e1f74', '#8d5a34', '#ffffff'];
export default {
  defaut: () => ({ image: null, validation: 'vote' }),

  jouer(zone, m, ctx) {
    const L = 1000, traits = (ctx.etat.traits ||= []);
    let H = 1000, fond = null, couleur = COULEURS[0], taille = 10, trait = null;
    const cv = toile(L, H), g = cv.getContext('2d');
    cv.className = 'ardoise';
    cv.setAttribute('aria-label', t('Zone de dessin'));
    const tracer = (x) => {
      g.strokeStyle = g.fillStyle = x.c;
      g.lineWidth = x.l;
      g.lineCap = g.lineJoin = 'round';
      if (x.p.length === 2) { g.beginPath(); g.arc(x.p[0], x.p[1], x.l / 2, 0, 7); g.fill(); return; }
      g.beginPath();
      g.moveTo(x.p[0], x.p[1]);
      for (let i = 2; i < x.p.length - 2; i += 2) g.quadraticCurveTo(x.p[i], x.p[i + 1], (x.p[i] + x.p[i + 2]) / 2, (x.p[i + 1] + x.p[i + 3]) / 2);
      g.lineTo(x.p[x.p.length - 2], x.p[x.p.length - 1]);
      g.stroke();
    };
    const tout = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, L, H); if (fond) g.drawImage(fond, 0, 0, L, H); traits.forEach(tracer); };
    const point = (e) => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * L), Math.round(((e.clientY - r.top) / r.height) * H)]; };
    cv.addEventListener('pointerdown', (e) => { if (ctx.fini()) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); trait = { c: couleur, l: taille, p: point(e) }; traits.push(trait); tout(); maj(); });
    cv.addEventListener('pointermove', (e) => {
      if (!trait) return;
      const l = e.getCoalescedEvents?.();
      for (const x of l?.length ? l : [e]) trait.p.push(...point(x));
      tout();
    });
    const fin = () => { if (trait) { trait = null; ctx.garder(); } };
    cv.addEventListener('pointerup', fin);
    cv.addEventListener('pointercancel', fin);
    const palette = h('div', { class: 'palette', role: 'group', 'aria-label': t('Couleurs') }, COULEURS.map((c) => h('button', { type: 'button', class: c === couleur ? 'on' : '', style: { background: c }, 'aria-label': t('Couleur'), onclick: (e) => { couleur = c; [...palette.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } })));
    const tailles = h('div', { class: 'palette tailles', role: 'group', 'aria-label': t('Épaisseur') }, [5, 10, 24, 60].map((v) => h('button', { type: 'button', class: v === taille ? 'on' : '', 'aria-label': t('Épaisseur {n}', { n: v }), onclick: (e) => { taille = v; [...tailles.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, h('i', { style: { width: `${6 + v / 3}px`, height: `${6 + v / 3}px` } }))));
    const annuler = h('button', { type: 'button', class: 'btn rond secondaire', 'aria-label': t('Annuler le dernier trait'), onclick: () => { traits.pop(); tout(); maj(); ctx.garder(); } }, icone('undo-2'));
    const ok = valider(async () => {
      ok.disabled = true;
      const id = await ctx.ajouterPreuve({ blob: await enBlob(cv, 'image/jpeg', 0.85), l: L, h: H, type: 'dessin' });
      ctx.etat.traits = [];
      ctx.juste({ preuves: [id] });
    });
    const maj = () => { ok.disabled = !traits.length; annuler.disabled = !traits.length; };
    const info = consigneValidation(m.validation);
    zone.append(cv, h('div', { class: 'outils-dessin' }, palette, h('div', { class: 'rang' }, tailles, annuler)), info ? h('p', { class: 'aide' }, info) : '', ok);
    const u = m.image && ctx.media(m.image);
    if (u) chargerImage(u).then((im) => { fond = im; H = Math.round((L * im.naturalHeight) / im.naturalWidth); cv.height = H; tout(); }).catch(() => {});
    tout();
    maj();
  },

  regler: (m, o) => [o.media('Dessiner sur une image', 'image', { aide: 'Facultatif : sinon, une page blanche' }), o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS))],
  verifier: () => [],
  solution: () => 'Dessin libre',
};
