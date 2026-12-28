/* Un mot écrit avec le décor : chaque lettre est une photo de quelque chose qui lui ressemble. Une échelle fait un H, une roue fait un O. */
import { h, t, valider, casePhoto, consigneValidation, icone } from './commun.js';
import { VALIDATIONS } from './catalogue.js';
import { chargerImage, enBlob } from '../noyau/images.js';
import { normaliser } from '../noyau/texte.js';
import { composerMot, fantomeLettre, policesPretes, rangees } from '../noyau/affiche.js';

export const MAX = 8;
export const lettresDuMot = (mot) => normaliser(mot).replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, MAX).split('');
/* Où chercher ? De quoi débloquer une équipe qui ne voit pas de lettre */
export const PISTES = {
  A: 'un toit pointu, un escabeau ouvert', B: 'des lunettes posées debout, deux anses de panier', C: 'une anse de tasse, un croissant', D: 'une poignée de porte, un arc avec sa corde',
  E: 'un peigne, une étagère, un râteau', F: 'une clé, un robinet vu de côté', G: 'un crochet, un escargot', H: 'une échelle, un banc vu de face',
  I: 'un poteau, un bougeoir', J: 'un parapluie à l’envers, une canne', K: 'une branche qui se sépare en deux contre un mur', L: 'une équerre, le coin d’un cadre',
  M: 'deux toits côte à côte, une grille', N: 'une barrière avec sa barre en travers', O: 'une roue, une assiette, une plaque d’égout', P: 'un panneau rond sur son poteau, un drapeau',
  Q: 'une poêle, une loupe', R: 'quelqu’un de profil, une jambe en avant', S: 'une route qui tourne, un crochet de boucher', T: 'un panneau, une croix de chemin, un poteau électrique',
  U: 'un porte-vélos, un aimant, un verre', V: 'deux branches, un livre ouvert', W: 'une guirlande, deux V côte à côte', X: 'un croisement, une barrière croisée',
  Y: 'un arbre qui se divise en deux', Z: 'un escalier vu de côté, un éclair', 0: 'une roue, un ballon', 1: 'un poteau', 2: 'un cygne', 3: 'un oiseau en vol, tourné', 4: 'une chaise à l’envers', 5: 'un crochet', 6: 'un escargot', 7: 'un coin de toit', 8: 'des lunettes debout', 9: 'un ballon au bout d’une ficelle',
};
export default {
  defaut: () => ({ mot: '', validation: 'vote' }),

  jouer(zone, m, ctx) {
    const e = ctx.etat, impose = lettresDuMot(m.mot || ''), grille = h('ol', { class: 'lettres-photo' }), tableau = h('div', { class: 'apercu-mot', hidden: true }), images = new Map();
    const pistes = h('ul'), aide = h('details', { class: 'pistes' }, h('summary', icone('lightbulb', 20), t('Des idées, lettre par lettre')), pistes);
    let vivant = true;
    e.photos ||= {};
    const lettres = () => (impose.length ? impose : lettresDuMot(e.mot || '')), complet = () => { const l = lettres(); return l.length >= (impose.length ? 1 : 3) && l.every((_, i) => images.get(i)); };
    const ok = valider(async () => {
      ok.disabled = true;
      await policesPretes();
      const l = lettres(), cv = composerMot(l.map((_, i) => images.get(i)), l), id = await ctx.ajouterPreuve({ blob: await enBlob(cv, 'image/jpeg', 0.85), l: cv.width, h: cv.height, type: 'affiche' });
      Object.values(e.photos).forEach((x) => ctx.jeter(x.id));
      e.photos = {};
      ctx.juste({ preuves: [id], texte: l.join(''), detail: l.join('') });
    });
    function maj() {
      ok.disabled = !complet();
      const l = lettres();
      tableau.hidden = !complet();
      aide.hidden = !l.length || complet();
      if (complet()) policesPretes().then(() => vivant && complet() && tableau.replaceChildren(composerMot(l.map((_, i) => images.get(i)), l)));
    }
    async function poser(i, url) { const im = await chargerImage(url).catch(() => null); if (im) images.set(i, im); maj(); }
    function dessiner() {
      const l = lettres();
      // Un mot changé en route garde les photos des lettres qui n'ont pas bougé
      for (const [i, x] of Object.entries(e.photos)) if (l[i] !== x.l) { ctx.jeter(x.id); delete e.photos[i]; images.delete(+i); }
      grille.hidden = !l.length;
      grille.style.gridTemplateColumns = `repeat(${Math.max(3, ...rangees(l.length))}, 1fr)`;
      grille.replaceChildren(...l.map((x, i) => {
        const c = casePhoto({ petite: true, url: null, titre: x, prendre: async () => {
          const p = await ctx.photo({ face: 'arriere', titre: t('Quelque chose en forme de {l}', { l: x }), calque: fantomeLettre(x), carre: true });
          if (!p) return null;
          if (e.photos[i]) ctx.jeter(e.photos[i].id);
          e.photos[i] = { id: p.id, l: x };
          ctx.garder();
          await poser(i, p.url);
          return p.url;
        } });
        if (e.photos[i]) ctx.adressePhoto(e.photos[i].id).then((u) => { if (u && vivant) { c.montrer(u); poser(i, u); } });
        return h('li', c, h('b', { 'aria-hidden': 'true' }, x));
      }));
      pistes.replaceChildren(...[...new Set(l)].map((x) => h('li', h('b', x), ' ', t(PISTES[x] || ''))));
      maj();
    }
    const champ = !impose.length && h('input', { class: 'champ mot-libre', maxlength: 12, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done', placeholder: t('Votre mot, de 3 à {n} lettres', { n: MAX }), 'aria-label': t('Votre mot, de 3 à {n} lettres', { n: MAX }), value: e.mot || '', oninput: () => { e.mot = champ.value; ctx.garder(); }, onchange: dessiner, onkeydown: (x) => { if (x.key === 'Enter') { x.preventDefault(); champ.blur(); } } });
    const info = consigneValidation(m.validation);
    zone.append(...[champ, h('p', { class: 'aide' }, t('Ne photographiez pas des lettres écrites : trouvez ce qui leur ressemble. La lettre apparaît dans le viseur pour vous aider.')), grille, tableau, aide, info && h('p', { class: 'aide' }, info), ok].filter(Boolean));
    dessiner();
    return () => { vivant = false; };
  },

  regler: (m, o) => [
    o.texte('Le mot à écrire', 'mot', { max: 12, placeholder: 'Vide : chaque équipe choisit le sien', aide: `${MAX} lettres au plus : le nom de la ville, le prénom de la fête…` }),
    o.choix('Qui valide ?', 'validation', Object.entries(VALIDATIONS)),
  ],
  verifier: (m) => ((m.mot || '').trim() && lettresDuMot(m.mot).length < 2 ? ['le mot à écrire est trop court'] : []),
  solution: (m) => (lettresDuMot(m.mot || '').length ? `${lettresDuMot(m.mot).join(' ')}, une photo par lettre` : 'Un mot au choix, une photo par lettre'),
};
