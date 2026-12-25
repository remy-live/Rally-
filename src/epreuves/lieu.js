import { h, t, bouton } from './commun.js';
import { mesurer, arrive } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { distanceTexte } from '../noyau/texte.js';
import { scanner } from '../noyau/qr.js';
import { lireFragment } from '../noyau/liens.js';

export default {
  defaut: () => ({ image: null, position: true, qr: false }),

  jouer(zone, m, ctx) {
    const e = ctx.etape, cible = e.position, src = ctx.media(m.image) || ctx.photoEtape();
    const etat = h('p', { class: 'aide', role: 'status' });
    let rates = 0;
    const ici = m.position && cible && bouton(t('C’est ici !'), { icone: 'map-pin', classe: 'grand', onclick: async () => {
      ici.disabled = true;
      etat.textContent = t('Je cherche votre position…');
      try {
        const f = await mesurer({ surProgres: (p) => { etat.textContent = t('Précision : {n} m', { n: Math.round(p.precision) }); } }), r = arrive(f, cible);
        if (r.ok) return ctx.juste({ detail: t('Lieu retrouvé') });
        rates++;
        etat.textContent = '';
        if (r.imprecis) ctx.dire(t('Le GPS est trop imprécis ici ({n} m). Éloignez-vous des murs et recommencez.', { n: Math.round(f.precision) }));
        else ctx.faux({ message: r.distance < 120 ? t('Pas tout à fait, mais vous brûlez !') : t('Ce n’est pas ici. Vous êtes à {d}.', { d: distanceTexte(r.distance) }), leger: true });
      } catch (x) {
        etat.textContent = expliquerPosition(x);
      } finally {
        ici.disabled = false;
      }
    } });
    const qr = (m.qr || !cible) && bouton(t('Scanner le QR du lieu'), { icone: 'scan-qr-code', classe: ici ? 'secondaire' : 'grand', onclick: async () => {
      if (await scanner({ accepter: (x) => lireFragment(x).e === e.code || t('Ce QR n’est pas le bon.') })) ctx.juste({ detail: t('Lieu retrouvé') });
    } });
    zone.append(src ? h('button', { type: 'button', class: 'image-loupe', onclick: () => ctx.agrandir(src) }, h('img', { src, alt: t('Détail à retrouver') })) : '', h('div', { class: 'pile' }, ici || '', qr || ''), etat);
    if (ctx.codeRecu && ctx.codeRecu === e.code) queueMicrotask(() => ctx.juste({ detail: t('Lieu retrouvé') }));
    void rates;
  },

  regler: (m, o) => [
    h('p', { class: 'aide' }, 'Les joueurs voient le détail et doivent aller au bon endroit : celui de l’étape. Utilisez « Choisir le détail » sous la photo de l’étape pour zoomer.'),
    o.media('Une autre image que celle de l’étape', 'image'),
    o.coche('Vérifier avec le GPS', 'position'),
    o.coche('Accepter le QR collé sur place', 'qr'),
  ],
  verifier(m, e) {
    const r = [];
    if (!m.image && !e?.photo) r.push('le détail à retrouver n’a pas d’image');
    if (m.position && !e?.position) r.push('le lieu à retrouver n’est pas placé sur la carte');
    if (!m.position && !m.qr) r.push('choisissez le GPS ou le QR pour vérifier le lieu');
    return r;
  },
  solution: () => 'Le lieu de l’étape',
};
