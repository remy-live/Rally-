import { h, t, bouton } from './commun.js';
import { scanner } from '../noyau/qr.js';
import { lireFragment } from '../noyau/liens.js';
import { identifiant } from '../noyau/dom.js';
import { cle, motAuHasard } from '../noyau/texte.js';

export default {
  defaut: () => ({ code: identifiant(8), mot: motAuHasard() }),

  jouer(zone, m, ctx) {
    const bonCode = (texte) => lireFragment(texte).e === m.code;
    const mot = h('input', { class: 'champ', autocomplete: 'off', autocapitalize: 'off', 'aria-label': t('Mot écrit sous le QR') });
    zone.append(
      bouton(t('Scanner le QR'), { icone: 'scan-qr-code', classe: 'grand', onclick: async () => {
        const r = await scanner({ titre: t('Scanner le QR caché'), accepter: (x) => bonCode(x) || t('Ce QR n’est pas le bon.') });
        if (r) ctx.juste({ detail: t('QR trouvé') });
      } }),
      h('details', { class: 'repli' }, h('summary', t('Le QR ne se lit pas ?')), h('form', { class: 'form-reponse', onsubmit: (e) => { e.preventDefault(); if (mot.value.trim() && cle(mot.value) === cle(m.mot)) ctx.juste({ detail: m.mot }); else ctx.faux({ message: t('Ce n’est pas le bon mot.') }); } },
        h('label', { class: 'etiquette' }, t('Mot écrit sous le QR')), mot, h('button', { type: 'submit', class: 'btn' }, t('Valider')))));
    // Le QR peut aussi être lu avec l'appareil photo du téléphone : la page se rouvre avec le code
    if (ctx.codeRecu && ctx.codeRecu === m.code) queueMicrotask(() => ctx.juste({ detail: t('QR trouvé') }));
  },

  regler: (m, o) => [
    h('p', { class: 'aide' }, 'Ce QR s’imprime avec la planche, sous le nom « Preuve ». Collez-le près de ce qu’il faut trouver.'),
    o.texte('Mot imprimé sous le QR', 'mot', { max: 30 }),
  ],
  verifier: () => [],
  solution: (m) => `QR « Preuve » ou mot « ${m.mot} »`,
};
