/* Les champs de l'Atelier. Chaque champ lit et écrit directement dans le parcours, à travers projet.changer (annulable).
   Les épreuves et les quêtes reçoivent ces outils pour dessiner leurs réglages : elles ne connaissent rien de l'Atelier. */
import { h, icone, bouton, message, dialogue, identifiant } from '../noyau/dom.js';
import { nombre } from '../noyau/texte.js';
import { triable } from '../noyau/triable.js';
import { EPREUVES, chargerEpreuve } from '../epreuves/catalogue.js';
import { choisirMedia, vignette, placerCibles } from './medias.js';

/* objet() rend toujours l'objet à jour (après « annuler », ce n'est plus le même) */
export function outils(projet, objet, { refaire = () => {}, groupe = 'champ', etape = () => null, placer } = {}) {
  const poser = (k, v, g) => projet.changer(() => { objet()[k] = v; }, g === false ? null : `${groupe}.${k}`);
  const bloc = (label, champ, aide, classe = '') => h('div', { class: `bloc ${classe}`.trim() }, label && h('label', { class: 'etiquette', for: champ.id || null }, label), champ, aide && h('p', { class: 'aide' }, aide));
  const id = () => 'c' + identifiant(6);
  const o = {
    refaire, objet, bloc,
    texte(label, k, { placeholder, max = 200, aide, mode, apres, type = 'text' } = {}) {
      const c = h('input', { class: 'champ', id: id(), type, inputmode: mode, maxlength: max, placeholder, value: objet()[k] ?? '', autocomplete: 'off', oninput: () => poser(k, c.value), onchange: () => apres?.(c.value) });
      return bloc(label, c, aide);
    },
    long(label, k, { placeholder, aide, lignes = 3, max = 4000 } = {}) {
      const c = h('textarea', { class: 'champ', id: id(), rows: lignes, maxlength: max, placeholder, value: objet()[k] ?? '', oninput: () => { poser(k, c.value); ajuster(); } });
      const ajuster = () => { c.style.height = 'auto'; c.style.height = `${Math.max(c.scrollHeight + 4, 48)}px`; };
      requestAnimationFrame(() => c.isConnected && c.value && ajuster());
      return bloc(label, c, aide);
    },
    nombre(label, k, { min = 0, max = 1e6, unite, aide, pas = 1, apres } = {}) {
      const c = h('input', { class: 'champ', id: id(), type: 'text', inputmode: 'decimal', value: String(objet()[k] ?? '').replace('.', ','), oninput: () => { const v = nombre(c.value); if (v !== null) poser(k, Math.min(max, Math.max(min, v))); }, onblur: () => { c.value = String(objet()[k] ?? '').replace('.', ','); apres?.(); } });
      const plus = (d) => { const v = Math.min(max, Math.max(min, (+objet()[k] || 0) + d * pas)); poser(k, Math.round(v * 100) / 100); c.value = String(objet()[k]).replace('.', ','); apres?.(); };
      return bloc(label, h('div', { class: 'pas' }, h('button', { type: 'button', 'aria-label': 'Moins', onclick: () => plus(-1) }, icone('minus', 18)), c, unite && h('span', unite), h('button', { type: 'button', 'aria-label': 'Plus', onclick: () => plus(1) }, icone('plus', 18))), aide);
    },
    coche(label, k, { aide, apres } = {}) {
      const c = h('input', { type: 'checkbox', checked: !!objet()[k], onchange: () => { poser(k, c.checked, false); apres?.(c.checked); } });
      return h('label', { class: 'case' }, c, h('span', label, aide && h('small', aide)));
    },
    /* Peu d'options courtes : des boutons ; sinon une liste déroulante */
    choix(label, k, options, { aide, apres, nombre: enNombre = false } = {}) {
      const v = objet()[k], lire = (x) => (enNombre ? +x : x), choisir = (x) => { poser(k, lire(x), false); apres?.(lire(x)); };
      if (options.length <= 4 && options.every(([, x]) => x.length < 22)) {
        const g = h('div', { class: 'segments', role: 'radiogroup', 'aria-label': label }, options.map(([x, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(String(x) === String(v)), onclick: (e) => { [...g.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); choisir(x); } }, t)));
        return bloc(label, g, aide);
      }
      const s = h('select', { class: 'champ', id: id(), value: v ?? '', onchange: () => choisir(s.value) }, options.map(([x, t]) => h('option', { value: x }, t)));
      return bloc(label, s, aide);
    },
    media(label, k, { type = 'image', aide, apres } = {}) {
      const zone = h('div', { class: 'choix-media' });
      const dessiner = () => {
        const v = objet()[k], m = v && projet.P.medias[v];
        const changer = async () => { const r = await choisirMedia(projet, type); if (r) { poser(k, r, false); dessiner(); apres?.(r); } };
        zone.replaceChildren(...(m ? [h('button', { type: 'button', class: 'media-pris', onclick: changer, 'aria-label': 'Changer' }, type === 'image' ? vignette(projet, v) : [icone(type === 'son' ? 'music' : 'film', 24), h('span', m.nom || 'Média')]), h('button', { type: 'button', class: 'btn rond petit secondaire', 'aria-label': 'Retirer', onclick: () => { poser(k, null, false); dessiner(); apres?.(null); } }, icone('x', 18))]
          : [bouton({ image: 'Ajouter une image', son: 'Ajouter un son', video: 'Ajouter une vidéo' }[type], { icone: { image: 'image', son: 'music', video: 'film' }[type], classe: 'secondaire petit', onclick: changer })]));
      };
      dessiner();
      return bloc(label, zone, aide);
    },
    /* Une liste de textes : écritures acceptées, éléments à ranger, cases d'un bingo… */
    liste(label, k, { ajouter = 'Ajouter', placeholder = '', aide, max = 12, min = 1, images } = {}) {
      const zone = h('div', { class: 'liste-textes' });
      const maj = (faire) => { projet.changer(() => { const x = objet(); x[k] ||= []; if (images) x[images] ||= []; faire(x[k], images && x[images]); }); dessiner(); };
      const dessiner = () => {
        const l = objet()[k] || [];
        zone.replaceChildren(...l.map((v, i) => {
          const c = h('input', { class: 'champ', maxlength: 200, value: v, placeholder: i ? '' : placeholder, 'aria-label': `${label} ${i + 1}`, oninput: () => projet.changer(() => { objet()[k][i] = c.value; }, `${groupe}.${k}.${i}`), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (i === l.length - 1 && l.length < max) { maj((x, im) => { x.push(''); im?.push(null); }); zone.querySelectorAll('input.champ')[i + 1]?.focus(); } else zone.querySelectorAll('input.champ')[i + 1]?.focus(); } } });
          const im = images && objet()[images]?.[i];
          return h('div', { class: 'ligne' }, images && h('span', { class: 'rang-n' }, i + 1), c,
            images && (im ? h('button', { type: 'button', class: 'mini-image', 'aria-label': 'Retirer l’image', onclick: () => maj((x, y) => { y[i] = null; }) }, vignette(projet, im)) : h('button', { type: 'button', class: 'btn rond petit discret', 'aria-label': 'Ajouter une image', onclick: async () => { const r = await choisirMedia(projet, 'image'); if (r) maj((x, y) => { y[i] = r; }); } }, icone('image', 18))),
            images && h('button', { type: 'button', class: 'btn rond petit discret', disabled: !i, 'aria-label': 'Monter', onclick: () => maj((x, y) => { x.splice(i - 1, 0, x.splice(i, 1)[0]); y.length = Math.max(y.length, x.length); y.splice(i - 1, 0, y.splice(i, 1)[0]); }) }, icone('chevron-up', 18)),
            h('button', { type: 'button', class: 'btn rond petit discret', disabled: l.length <= min, 'aria-label': 'Enlever', onclick: () => maj((x, y) => { x.splice(i, 1); y?.splice(i, 1); }) }, icone('x', 18)));
        }), l.length < max ? h('button', { type: 'button', class: 'lien', onclick: () => { maj((x, y) => { x.push(''); y?.push(null); }); zone.querySelectorAll('input.champ')[l.length]?.focus(); } }, `+ ${ajouter}`) : '');
      };
      if (!Array.isArray(objet()[k])) objet()[k] = [''];
      dessiner();
      return bloc(label, zone, aide);
    },
    /* Les propositions d'un QCM : texte, image, et la case « bonne réponse » */
    propositions() {
      const zone = h('div', { class: 'liste-textes' });
      const maj = (faire) => { projet.changer(() => faire(objet())); dessiner(); };
      const dessiner = () => {
        const m = objet();
        m.images ||= [];
        zone.replaceChildren(h('p', { class: 'aide' }, 'Cochez la bonne réponse.'), ...m.propositions.map((v, i) => {
          const c = h('input', { class: 'champ', maxlength: 160, value: v, placeholder: i === 0 ? 'Une réponse' : '', 'aria-label': `Proposition ${i + 1}`, oninput: () => projet.changer(() => { objet().propositions[i] = c.value; }, `${groupe}.p.${i}`), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); zone.querySelectorAll('input.champ')[i + 1]?.focus(); } } });
          return h('div', { class: 'ligne' }, h('input', { type: 'checkbox', checked: m.bonnes.includes(i), 'aria-label': 'Bonne réponse', onchange: (e) => maj((x) => { x.bonnes = e.target.checked ? [...(x.multiple ? x.bonnes : []), i].sort() : x.bonnes.filter((b) => b !== i); }) }), c,
            m.images[i] ? h('button', { type: 'button', class: 'mini-image', 'aria-label': 'Retirer l’image', onclick: () => maj((x) => { x.images[i] = null; }) }, vignette(projet, m.images[i])) : h('button', { type: 'button', class: 'btn rond petit discret', 'aria-label': 'Ajouter une image', onclick: async () => { const r = await choisirMedia(projet, 'image'); if (r) maj((x) => { while (x.images.length < x.propositions.length) x.images.push(null); x.images[i] = r; }); } }, icone('image', 18)),
            h('button', { type: 'button', class: 'btn rond petit discret', disabled: m.propositions.length <= 2, 'aria-label': 'Enlever', onclick: () => maj((x) => { x.propositions.splice(i, 1); x.images.splice(i, 1); x.bonnes = x.bonnes.filter((b) => b !== i).map((b) => (b > i ? b - 1 : b)); }) }, icone('x', 18)));
        }), m.propositions.length < 6 ? h('button', { type: 'button', class: 'lien', onclick: () => { maj((x) => { x.propositions.push(''); x.images.push(null); }); zone.querySelectorAll('input.champ')[m.propositions.length - 1]?.focus(); } }, '+ Ajouter une proposition') : '');
      };
      dessiner();
      return bloc('Les propositions', zone);
    },
    cibles() {
      const zone = h('div'), image = () => objet().image || etape()?.photo;
      const dessiner = () => { const n = objet().cibles?.length || 0; zone.replaceChildren(bouton(n ? `${n} endroit${n > 1 ? 's' : ''} à trouver : modifier` : 'Montrer la réponse sur l’image', { icone: 'crosshair', classe: n ? 'secondaire petit' : 'petit', onclick: async () => { if (!image()) return message('Ajoutez d’abord une image.', { type: 'erreur' }); const r = await placerCibles(projet, image(), objet().cibles); if (r) { poser('cibles', r, false); dessiner(); } } })); };
      dessiner();
      return bloc('La réponse', zone);
    },
    position(label, k, { aide } = {}) {
      const zone = h('div', { class: 'rang' });
      const dessiner = () => {
        const p = objet()[k];
        zone.replaceChildren(p ? h('span', { class: 'pastille' }, icone('map-pin', 16), `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`) : h('span', { class: 'aide' }, 'Pas de point particulier'), placer ? bouton(p ? 'Déplacer' : 'Choisir sur la carte', { icone: 'map-pin-plus', classe: 'secondaire petit', onclick: async () => { const r = await placer(p || etape()?.position, label); if (r) { poser(k, { lat: r.lat, lon: r.lon }, false); dessiner(); } } }) : '', p ? h('button', { type: 'button', class: 'btn rond petit discret', 'aria-label': 'Retirer', onclick: () => { poser(k, null, false); dessiner(); } }, icone('x', 18)) : '');
      };
      dessiner();
      return bloc(label, zone, aide);
    },
    choixEpreuve() {
      const q = objet(), E = EPREUVES[q.epreuve?.type];
      return bloc('L’épreuve', h('button', { type: 'button', class: 'choix-type', onclick: async () => { const t = await choisirType({ sauf: ['lieu'] }); if (!t) return; const m = await chargerEpreuve(t); projet.changer(() => { objet().epreuve = { ...m.defaut(), type: t, validation: 'honneur' }; }); refaire(); } }, icone(E?.icone || 'circle', 24), h('span', h('b', E?.nom || 'Choisir'), h('small', E?.aide || '')), icone('chevron-right', 20)));
    },
    reglagesEpreuve() {
      const zone = h('div', { class: 'pile' }), t = objet().epreuve?.type;
      if (EPREUVES[t]) chargerEpreuve(t).then((m) => { zone.append(...m.regler(objet().epreuve, outils(projet, () => objet().epreuve, { refaire, groupe: `${groupe}.ep`, etape, placer })).flat().filter(Boolean)); });
      return zone;
    },
    /* Distribuer automatiquement les lettres du mot caché dans les étapes */
    actionLettres() {
      return bouton('Répartir les lettres dans les étapes', { icone: 'shuffle', classe: 'secondaire petit', onclick: () => {
        const mot = objet().mot.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase(), l = mot.split('').sort(() => Math.random() - 0.5), n = projet.P.etapes.length;
        if (!mot) return message('Écrivez d’abord le mot.', { type: 'erreur' });
        if (n < l.length) return message(`Il faut au moins ${l.length} étapes pour ce mot ; il y en a ${n}.`, { type: 'erreur' });
        projet.changer((P) => P.etapes.forEach((e, i) => { e.recompense.lettre = i < l.length ? l[i] : ''; }));
        return message(`${l.length} lettres réparties dans les ${l.length} premières étapes.`, { type: 'succes' });
      } });
    },
  };
  return o;
}

/* Choisir un type d'épreuve : rangées par famille */
export function choisirType({ titre = 'Quelle épreuve ?', sauf = [] } = {}) {
  const groupes = {};
  for (const [k, e] of Object.entries(EPREUVES)) if (!sauf.includes(k)) (groupes[e.groupe] ||= []).push([k, e]);
  return dialogue({ titre, large: true, boutons: [], corps: (fermer) => h('div', { class: 'types' }, Object.entries(groupes).map(([g, l]) => h('section', h('h3', g), h('div', l.map(([k, e]) => h('button', { type: 'button', onclick: () => fermer(k) }, icone(e.icone, 26), h('span', h('b', e.nom), h('small', e.aide)))))))) });
}
/* Une liste qu'on réordonne au doigt */
export function rangement(liste, surDepot) { triable(liste, { poignee: '.poignee', surDepot }); return liste; }

/* Une carte repliable de la fiche, avec un résumé quand elle est fermée */
const ouvertes = new Map();
export function carte(cle, ico, titre, resume, corps, { ouverte = false } = {}) {
  const d = h('details', { class: 'section', open: ouvertes.has(cle) ? ouvertes.get(cle) : ouverte }, h('summary', icone(ico, 22), h('span', h('b', titre), h('small', resume)), icone('chevron-down', 20, 'chevron')));
  let fait = false;
  const remplir = () => { if (!fait && d.open) { fait = true; d.append(h('div', { class: 'section-corps' }, corps())); } };
  d.addEventListener('toggle', () => { ouvertes.set(cle, d.open); remplir(); });
  queueMicrotask(remplir); // une fois la carte rendue à l'appelant, qui met à jour son résumé
  d.resumer = (x) => { d.querySelector('summary small').textContent = x; };
  d.ouvrir = () => { d.open = true; ouvertes.set(cle, true); remplir(); };
  return d;
}
