import { h, t, tn, valider, secouer } from './commun.js';
import { melanger, icone } from '../noyau/dom.js';

const LETTRES = 'ABCDEF';
export default {
  defaut: () => ({ propositions: ['', '', '', ''], images: [], bonnes: [], multiple: false, melanger: true, tousBons: false }),

  jouer(zone, m, ctx) {
    const existe = m.propositions.map((p, i) => i).filter((i) => String(m.propositions[i] || '').trim() || m.images?.[i]);
    const vraiFaux = existe.length === 2;
    if (!ctx.etat.ordre || ctx.etat.ordre.length !== existe.length) ctx.etat.ordre = m.melanger !== false && !vraiFaux ? melanger(existe) : existe;
    const exclus = new Set(ctx.etat.exclus || []);
    const choisis = new Set();
    const plusieurs = m.multiple && m.bonnes.length > 1;
    const enImages = existe.some((i) => m.images?.[i]);
    const boutons = new Map();
    const ok = valider(() => {
      if (!choisis.size) return;
      if (m.tousBons) return ctx.juste({ part: 1, choix: [...choisis][0], detail: m.propositions[[...choisis][0]] });
      const bon = plusieurs ? choisis.size === m.bonnes.length && m.bonnes.every((b) => choisis.has(b)) : m.bonnes.includes([...choisis][0]);
      if (bon) {
        choisis.forEach((i) => boutons.get(i).classList.add('juste'));
        // Par élimination, la réponse vaut de moins en moins
        const part = plusieurs ? undefined : 1 - exclus.size / Math.max(1, existe.length - m.bonnes.length);
        return ctx.juste({ part, sansPenalite: !plusieurs, choix: [...choisis][0], detail: [...choisis].map((i) => m.propositions[i] || LETTRES[i]).join(', ') });
      }
      if (plusieurs) {
        const n = [...choisis].filter((i) => m.bonnes.includes(i)).length;
        ctx.faux({ message: tn(n, '{n} bonne réponse dans votre sélection. Il en faut {total}, et rien d’autre.', '{n} bonnes réponses dans votre sélection. Il en faut {total}, et rien d’autre.', { total: m.bonnes.length }) });
      } else {
        const i = [...choisis][0];
        exclus.add(i);
        ctx.etat.exclus = [...exclus];
        choisis.clear();
        boutons.get(i).classList.add('faux');
        boutons.get(i).disabled = true;
        boutons.get(i).setAttribute('aria-pressed', 'false');
        secouer(boutons.get(i));
        ctx.faux({ message: t('Ce n’est pas ça. Essayez encore.') });
      }
      ok.disabled = !choisis.size;
    });
    ok.disabled = true;
    const liste = h('div', { class: ['props', enImages && 'images', vraiFaux && 'deux'], role: 'group', 'aria-label': t('Propositions') }, ctx.etat.ordre.map((i, k) => {
      const b = h('button', { type: 'button', class: ['prop', exclus.has(i) && 'faux'], disabled: exclus.has(i), 'aria-pressed': 'false', onclick: () => {
        if (!plusieurs) { choisis.forEach((x) => boutons.get(x).setAttribute('aria-pressed', 'false')); if (!choisis.has(i)) choisis.clear(); }
        choisis.has(i) ? choisis.delete(i) : choisis.add(i);
        b.setAttribute('aria-pressed', String(choisis.has(i)));
        ok.disabled = !choisis.size;
      } }, !vraiFaux && h('i', { class: 'prop-lettre' }, LETTRES[k]), m.images?.[i] && h('img', { src: ctx.media(m.images[i]), alt: m.propositions[i] || t('Image {n}', { n: k + 1 }) }), m.propositions[i] && h('span', m.propositions[i]), icone('check', 20, 'prop-ok'));
      boutons.set(i, b);
      return b;
    }));
    zone.append(plusieurs ? h('p', { class: 'aide' }, t('Plusieurs réponses à cocher.')) : '', liste, ok);
  },

  regler: (m, o) => [
    o.propositions(m),
    o.coche('Il faut cocher toutes les bonnes réponses', 'multiple', { aide: 'Quand il y en a plusieurs' }),
    o.coche('Mélanger les propositions', 'melanger'),
    o.coche('Toutes les réponses sont bonnes', 'tousBons', { aide: 'Le choix décide de la suite (voir Scénario)' }),
  ],
  verifier(m) {
    const n = m.propositions.filter((p, i) => String(p || '').trim() || m.images?.[i]).length;
    if (n < 2) return ['le QCM a besoin d’au moins deux propositions'];
    if (!m.tousBons && !m.bonnes.some((b) => String(m.propositions[b] || '').trim() || m.images?.[b])) return ['aucune bonne réponse n’est cochée dans le QCM'];
    return [];
  },
  solution: (m) => (m.tousBons ? t('Toutes les réponses sont bonnes') : m.bonnes.map((b) => m.propositions[b] || t('Image {n}', { n: LETTRES[b] })).join(', ')),
};
