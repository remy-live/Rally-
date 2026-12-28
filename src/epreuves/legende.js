/* Une photo, et ce qu'on écrit dessus : « Je me suis fait Bernay ! » devant le panneau de la ville. */
import { h, t, valider, casePhoto, consigneValidation } from './commun.js';
import { VALIDATIONS } from './catalogue.js';
import { differer } from '../noyau/dom.js';
import { chargerImage, enBlob } from '../noyau/images.js';
import { ecrireSurPhoto, policesPretes, LOOKS } from '../noyau/affiche.js';

export const LONGUEUR = 70;
export default {
  defaut: () => ({ face: 'avant', amorce: '', validation: 'vote' }),

  jouer(zone, m, ctx) {
    const e = ctx.etat, amorce = (m.amorce || '').trim();
    let im = null, vivant = true;
    e.look = LOOKS[e.look] ? e.look : 'carte';
    const apercu = h('div', { class: 'apercu-mot', hidden: true, 'aria-hidden': 'true' });
    const champ = h('input', { class: 'champ', maxlength: LONGUEUR, enterkeyhint: 'done', 'aria-label': t('Ce que vous écrivez sur la photo'), placeholder: amorce ? `${amorce}…` : t('Votre jeu de mots'), value: e.texte ?? (amorce ? `${amorce} ` : ''), oninput: () => { e.texte = champ.value; ctx.garder(); bientot(); maj(); } });
    const looks = h('div', { class: 'segments looks', role: 'radiogroup', 'aria-label': t('Présentation') }, Object.entries(LOOKS).map(([k, nom]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === e.look), onclick: (x) => { e.look = k; [...looks.children].forEach((b) => b.setAttribute('aria-checked', String(b === x.currentTarget))); ctx.garder(); dessiner(); } }, t(nom))));
    const c = casePhoto({ url: null, prendre: async () => {
      const p = await ctx.photo({ face: m.face, titre: ctx.titre });
      if (!p) return null;
      if (e.photo) ctx.jeter(e.photo);
      e.photo = p.id;
      ctx.garder();
      await montrer(p.url);
      return p.url;
    } });
    const dit = () => champ.value.trim(), pret = () => !!im && dit().length > 1 && dit() !== amorce;
    const ok = valider(async () => {
      ok.disabled = true;
      await policesPretes();
      const cv = ecrireSurPhoto(im, dit(), e.look), avant = e.photo, id = await ctx.ajouterPreuve({ blob: await enBlob(cv, 'image/jpeg', 0.85), l: cv.width, h: cv.height, type: 'affiche' });
      // Une quête se reprend : on garde la photo nue, et l'image d'avant cède la place à la nouvelle
      if (m.reprise) { if (e.affiche) ctx.jeter(e.affiche); e.affiche = id; } else { e.photo = null; if (avant) ctx.jeter(avant); }
      ctx.juste({ preuves: [id], texte: dit(), detail: dit() });
    });
    /* La photo telle qu'elle partira, avec le texte : elle remplace l'aperçu simple */
    function dessiner() {
      if (!im || !vivant) return;
      const cv = ecrireSurPhoto(im, dit(), e.look, 900);
      cv.setAttribute('role', 'img');
      apercu.replaceChildren(cv);
      apercu.hidden = false;
      c.classList.add('seulement-refaire');
    }
    const bientot = differer(dessiner, 120);
    async function montrer(u) { im = await chargerImage(u).catch(() => null); await policesPretes(); dessiner(); maj(); }
    const maj = () => { ok.disabled = !pret(); looks.hidden = !im; };
    if (e.photo) ctx.adressePhoto(e.photo).then((u) => u && (c.montrer(u), montrer(u)));
    const info = consigneValidation(m.validation);
    zone.append(champ, apercu, c, looks, info ? h('p', { class: 'aide' }, info) : '', ok);
    maj();
    return () => { vivant = false; };
  },

  regler: (m, o) => [
    o.texte('Début imposé', 'amorce', { max: 40, placeholder: 'Facultatif : « Je me suis fait »', aide: 'Laissez vide pour les laisser tout inventer' }),
    o.choix('Appareil photo', 'face', [['avant', 'Selfie'], ['arriere', 'Devant soi']]),
    o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS)),
  ],
  verifier: () => [],
  solution: () => 'Une photo, avec un jeu de mots écrit dessus',
};
