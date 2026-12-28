/* La fiche d'une étape : lieu, épreuve, indices, récompense, médias, scénario, note. */
import { h, icone, bouton, menu, dialogue, identifiant } from '../noyau/dom.js';
import { MOMENTS, nouveauMedia, dupliquerEtape, situerEtape } from '../noyau/format.js';
import { motAuHasard } from '../noyau/texte.js';
import { ANIMATIONS } from '../noyau/animations.js';
import { EPREUVES, chargerEpreuve } from '../epreuves/catalogue.js';
import { mesurer } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { repere } from '../noyau/dessins.js';
import { extrait } from '../noyau/sons.js';
import { outils, carte, choisirType } from './formulaire.js';
import { GENRES } from '../../donnees/lieux.js';
import { demanderSurPlace, reconnaissance } from './reconnaissance.js';
import { choisirMedia, choisirDetail, vignette, couperSon, importerFichier } from './medias.js';

export function ficheEtape(A, id) {
  const { projet } = A, e0 = projet.etape(id);
  if (!e0) return h('div', { class: 'vide' }, icone('flag', 40), h('p', 'Cette étape n’existe plus.'));
  const e = () => projet.etape(id) || e0, P = () => projet.P, n = P().etapes.findIndex((x) => x.id === id) + 1;
  const o = outils(projet, e, { groupe: id, etape: e, placer: A.placer, refaire: () => A.dessiner() });
  const zone = h('article', { class: 'fiche' });

  const nom = h('input', { class: 'champ titre', maxlength: 120, placeholder: 'Nom de l’étape', value: e().nom, 'aria-label': 'Nom de l’étape', oninput: () => projet.changer(() => { e().nom = nom.value; }, `${id}.nom`) });
  zone.append(h('header', { class: 'fiche-tete' }, repere(n || '', 46), nom, bouton('', { icone: 'ellipsis-vertical', classe: 'rond discret', titre: 'Autres actions', onclick: () => menu(e().nom || `Étape ${n}`, [
    { icone: 'play', texte: 'Tester cette étape', faire: () => A.tester(id) },
    { icone: 'copy', texte: 'Dupliquer', faire: () => { let c; projet.changer((p) => { c = dupliquerEtape(p, e()); p.etapes.splice(n, 0, c); }); A.ouvrirEtape(c.id); } },
    { icone: 'library', texte: 'Ranger l’épreuve dans ma banque', inactif: !e().question.trim(), faire: () => A.rangerDansBanque(e()) },
    { icone: 'trash-2', texte: 'Enlever du rallye', aide: 'Elle reste dans la corbeille', danger: true, faire: () => A.enleverEtape(id) },
  ]) })));

  if (e().averifier) zone.append(h('div', { class: 'a-verifier' }, icone('eye', 22), h('p', h('b', 'À vérifier sur place. '), 'Cette étape a été proposée sans que personne n’y soit allé. L’endroit existe-t-il encore, est-il ouvert, visible, sans danger ?'), h('div', { class: 'rang' }, bouton('C’est vérifié', { icone: 'check', classe: 'petit', onclick: () => { projet.changer(() => { e().averifier = false; }); A.dessiner(); } }), bouton('Aller voir, étape par étape', { icone: 'footprints', classe: 'petit secondaire', onclick: () => reconnaissance(A) }))));
  zone.append(lieu(A, id, e, o), epreuve(A, id, e, o), indices(A, id, e), recompense(A, id, e, o), medias(A, id, e), scenario(A, id, e, o), note(A, id, e, o));
  zone.append(h('div', { class: 'rang fiche-pied' }, bouton('Tester cette étape', { icone: 'play', classe: 'secondaire', onclick: () => A.tester(id) }), n > 0 && n < P().etapes.length && bouton('Étape suivante', { icone: 'arrow-right', classe: 'secondaire', onclick: () => A.ouvrirEtape(P().etapes[n].id) })));
  return zone;
}

/* ---------- Le lieu ---------- */
const resumeLieu = (e) => [e.position ? 'placée' : 'pas placée', e.photo ? 'photo' : 'sans photo', [e.deblocage.position && 'position', e.deblocage.qr && 'QR', e.deblocage.mot && 'mot'].filter(Boolean).join(' ou ')].filter(Boolean).join(' · ');
function lieu(A, id, e, o) {
  const { projet } = A;
  const c = carte(`${id}.lieu`, 'map-pin', 'Le lieu', resumeLieu(e()), () => {
    const maj = () => c.resumer(resumeLieu(e()));
    /* Photo */
    const zp = h('div', { class: 'fiche-photo' });
    const photo = () => {
      const x = e(), m = projet.P.medias[x.photo];
      const poser = (v) => { projet.changer(() => { Object.assign(e(), { photo: v, recadrage: null }); }); photo(); maj(); };
      if (!m) { zp.replaceChildren(h('button', { type: 'button', class: 'case-vide', onclick: async () => { const r = await choisirMedia(projet, 'image'); if (r) { poser(r); await A.positionDePhoto?.(id, r); } } }, icone('camera', 30), h('b', 'Ajouter une photo du lieu'), h('small', 'Ou déposez-la ici')) ); return; }
      const im = vignette(projet, x.photo), r = x.recadrage;
      zp.replaceChildren(h('div', { class: 'photo-vue', style: r ? { aspectRatio: String((m.l || 4) / (m.h || 3)) } : null }, im, r && h('i', { class: 'cadre-detail', style: { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.l * 100}%`, height: `${r.h * 100}%` } })),
        h('div', { class: 'rang' }, bouton('Changer', { icone: 'image', classe: 'secondaire petit', onclick: async () => { const v = await choisirMedia(projet, 'image'); if (v) poser(v); } }), bouton(r ? 'Détail choisi' : 'Montrer un détail', { icone: 'crop', classe: 'secondaire petit', onclick: async () => { const v = await choisirDetail(projet, x.photo, r); if (v) { projet.changer(() => { e().recadrage = v.tout ? null : v; }); photo(); } } }), bouton('', { icone: 'trash-2', classe: 'rond petit discret', titre: 'Retirer la photo', onclick: () => poser(null) })));
    };
    photo();
    A.accepterDepot(zp, async (f) => { const r = await importerFichier(projet, f); if (r?.type === 'image') { projet.changer(() => { Object.assign(e(), { photo: r.id, recadrage: null }); if (!e().position && r.position) e().position = { ...r.position, rayon: 25 }; }); photo(); position(); maj(); } });

    /* Position */
    const zpos = h('div', { class: 'fiche-position' }), etat = h('p', { class: 'aide', role: 'status' });
    const position = () => {
      const p = e().position;
      const sur = navigator.geolocation && h('button', { type: 'button', class: 'btn secondaire petit', onclick: async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        etat.textContent = 'Je cherche votre position…';
        try { const f = await mesurer({ duree: 14000, bonne: 7, surProgres: (x) => { etat.textContent = `Précision : ${Math.round(x.precision)} m. Restez immobile…`; } }); projet.changer(() => situerEtape(e(), f, { precision: Math.round(f.precision) })); deblocage(); etat.textContent = f.precision > 25 ? `Position prise, à ${Math.round(f.precision)} m près. Recommencez à découvert pour faire mieux.` : ''; position(); maj(); } catch (x) { etat.textContent = expliquerPosition(x); } finally { b.disabled = false; }
      } }, icone('focus', 18), h('span', p ? 'Remesurer ici' : 'Je suis sur place'));
      zpos.replaceChildren(...[h('span', { class: 'etiquette' }, 'Position'), h('div', { class: 'rang' }, p ? h('span', { class: `pastille ${p.precision > 25 ? 'ko' : 'ok'}` }, icone('map-pin', 16), p.precision != null ? `à ${Math.round(p.precision)} m près` : 'placée') : h('span', { class: 'pastille' }, icone('map-pin-off', 16), 'pas placée'),
        bouton(p ? 'Déplacer' : 'Placer sur la carte', { icone: 'map-pin-plus', classe: 'secondaire petit', onclick: async () => { const r = await A.placer(p, e().nom || 'Cette étape'); if (r) { projet.changer(() => situerEtape(e(), r)); deblocage(); position(); maj(); } } }), sur, p && bouton('', { icone: 'x', classe: 'rond petit discret', titre: 'Retirer la position', onclick: () => { projet.changer(() => { e().position = null; }); position(); maj(); } })), etat,
      p && outils(projet, () => e().position || {}, { groupe: `${id}.pos` }).nombre('Arrivé à moins de', 'rayon', { min: 8, max: 300, unite: 'm', aide: 'La précision du téléphone s’ajoute toute seule. 25 m convient presque partout.', pas: 5 }),
      p && o.choix('Pour s’y rendre, les joueurs voient', 'guidage', [['fleche', 'Le lieu sur la carte'], ['distance', 'La distance seule'], ['aucun', 'Rien']])].filter(Boolean));
    };
    position();

    /* Déblocage */
    const zd = h('div', { class: 'bloc' });
    const deblocage = () => {
      const d = outils(projet, () => e().deblocage, { groupe: `${id}.deb` }), refaire = { apres: () => { deblocage(); maj(); } };
      zd.replaceChildren(...[h('span', { class: 'etiquette' }, 'Ce qui débloque l’épreuve (un seul suffit)'), d.coche('Être sur place (GPS)', 'position', refaire), d.coche('Scanner le QR collé sur place', 'qr', refaire), d.coche('Taper un mot trouvé sur place', 'mot', refaire),
        (e().deblocage.qr || e().deblocage.mot) && h('div', { class: 'mot-secret' }, o.texte(e().deblocage.qr ? 'Mot imprimé sous le QR' : 'Le mot à trouver', 'mot', { max: 40, aide: e().deblocage.qr ? 'Il dépanne si le QR est abîmé.' : 'Un mot vraiment visible sur place : une enseigne, une plaque…' }), bouton('', { icone: 'shuffle', classe: 'rond petit secondaire', titre: 'Un autre mot', onclick: () => { projet.changer((P) => { e().mot = motAuHasard(P.etapes.map((x) => x.mot)); }); deblocage(); } })),
        h('p', { class: 'aide' }, !e().deblocage.position && !e().deblocage.qr && !e().deblocage.mot ? 'Rien : l’épreuve s’affiche tout de suite.' : `Code de secours de l’étape : ${e().secours}`)].filter(Boolean));
    };
    deblocage();
    return [zp, zpos, o.long('Comment y aller, ou l’énigme qui y mène', 'aller', { placeholder: 'Cherchez la maison aux volets bleus…', aide: 'Affiché avec la photo, avant d’arriver. La photo reste visible pendant l’épreuve.' }), zd];
  }, { ouverte: true });
  return c;
}

/* ---------- L'épreuve ---------- */
const resumeEpreuve = (e) => (e.repondre.length ? e.repondre.map((m) => EPREUVES[m.type]?.nom || m.type).join(e.enchainer ? ' puis ' : ' ou ') : 'aucune : il suffit de passer');
function epreuve(A, id, e, o) {
  const { projet } = A;
  const c = carte(`${id}.epreuve`, 'puzzle', 'L’épreuve', resumeEpreuve(e()), () => {
    const zone = h('div', { class: 'facons-liste' });
    const dessiner = () => {
      c.resumer(resumeEpreuve(e()));
      const l = e().repondre;
      zone.replaceChildren(...[
        l.length > 1 && h('div', { class: 'bloc' }, h('span', { class: 'etiquette' }, 'Plusieurs façons de répondre'), h('div', { class: 'segments' }, [[false, 'Au choix de l’équipe'], [true, 'Toutes, à la suite']].map(([v, x]) => h('button', { type: 'button', 'aria-pressed': String(e().enchainer === v), 'aria-checked': String(e().enchainer === v), onclick: () => { projet.changer(() => { e().enchainer = v; }); dessiner(); } }, x)))),
        ...l.map((m, i) => facon(m.id, i)),
        !l.length && o.nombre('Points pour le passage', 'passage', { max: 100, unite: 'points' }),
        h('div', { class: 'rang' }, bouton(l.length ? 'Ajouter une autre façon de répondre' : 'Choisir l’épreuve', { icone: 'plus', classe: l.length ? 'secondaire petit' : '', onclick: ajouter }), (!l.length || GENRES[e().genre]) && bouton(l.length ? 'Une autre pour ce lieu' : 'Depuis la banque', { icone: 'library', classe: l.length ? 'secondaire petit' : 'secondaire', onclick: () => A.banque(id) }), e().position && bouton('Une question à lire sur place', { icone: 'eye', classe: l.length ? 'secondaire petit' : 'secondaire', onclick: async () => { if (await demanderSurPlace(A, id)) A.dessiner(); } })),
      ].filter(Boolean));
    };
    const ajouter = async () => {
      const t = await choisirType({ titre: e().repondre.length ? 'Une autre façon de répondre' : 'Quelle épreuve ?' });
      if (!t) return;
      const mod = await chargerEpreuve(t), nid = identifiant(5);
      const depart = !e().question.trim() && EPREUVES[t].depart;
      projet.changer(() => { e().repondre.push({ id: nid, type: t, points: e().repondre.length ? 5 : 10, ...mod.defaut() }); if (depart) e().question = depart; });
      if (depart) return A.dessiner();
      dessiner();
      zone.querySelector(`[data-facon="${nid}"] input.champ:not([inputmode=decimal]), [data-facon="${nid}"] textarea`)?.focus();
    };
    const facon = (mid, i) => {
      const m = () => e().repondre.find((x) => x.id === mid) || {}, E = EPREUVES[m().type], corps = h('div', { class: 'facon-corps' });
      const refaire = () => chargerEpreuve(m().type).then((mod) => { const oo = outils(projet, m, { groupe: `${id}.${mid}`, etape: e, placer: A.placer, refaire }); corps.replaceChildren(...mod.regler(m(), oo).flat().filter(Boolean), e().repondre.length > 1 ? oo.texte('Consigne propre à cette façon', 'consigne', { placeholder: 'Facultatif', max: 300 }) : ''); });
      refaire();
      const pts = outils(projet, m, { groupe: `${id}.${mid}` }).nombre('', 'points', { min: 0, max: 200, unite: 'points', pas: 1 });
      pts.classList.add('points');
      return h('section', { class: 'facon', dataset: { facon: mid } }, h('header', icone(E?.icone || 'circle', 22), h('b', E?.nom || m().type), pts, bouton('', { icone: 'ellipsis-vertical', classe: 'rond petit discret', titre: 'Actions', onclick: () => menu(E?.nom, [
        i > 0 && { icone: 'chevron-up', texte: 'Mettre avant', faire: () => { projet.changer(() => { const l = e().repondre; l.splice(i - 1, 0, l.splice(i, 1)[0]); }); dessiner(); } },
        { icone: 'refresh-cw', texte: 'Changer de type d’épreuve', faire: async () => { const t = await choisirType(); if (!t || t === m().type) return; const mod = await chargerEpreuve(t); projet.changer(() => { const l = e().repondre; l[i] = { ...mod.defaut(), id: mid, type: t, points: l[i].points }; }); dessiner(); } },
        { icone: 'trash-2', texte: 'Enlever', danger: true, faire: () => { projet.changer(() => { e().repondre.splice(i, 1); if (e().repondre.length < 2) e().enchainer = false; }); dessiner(); } },
      ]) })), corps);
    };
    dessiner();
    return [o.long('La question ou la consigne', 'question', { placeholder: 'Quel animal est sculpté sur la porte ?' }), zone];
  }, { ouverte: true });
  return c;
}

/* ---------- Indices ---------- */
function indices(A, id, e) {
  const { projet } = A, resume = () => (e().indices.length ? `${e().indices.length} indice${e().indices.length > 1 ? 's' : ''}` : 'aucun');
  const c = carte(`${id}.indices`, 'lightbulb', 'Les indices', resume(), () => {
    const zone = h('div', { class: 'pile' });
    const dessiner = () => {
      c.resumer(resume());
      zone.replaceChildren(...e().indices.map((x, i) => {
        const oo = outils(projet, () => e().indices[i] || {}, { groupe: `${id}.ind${i}` }), cout = oo.nombre('Coûte', 'cout', { max: 50, unite: 'points' });
        return h('div', { class: 'indice-bloc' }, oo.long(`Indice ${i + 1}`, 'texte', { lignes: 2 }), h('div', { class: 'rang bout' }, cout, bouton('', { icone: 'trash-2', classe: 'rond petit discret', titre: 'Enlever', onclick: () => { projet.changer(() => e().indices.splice(i, 1)); dessiner(); } })));
      }), bouton('Ajouter un indice', { icone: 'plus', classe: 'secondaire petit', onclick: () => { projet.changer(() => e().indices.push({ texte: '', cout: projet.P.options.points ? 2 : 0 })); dessiner(); [...zone.querySelectorAll('textarea')].pop()?.focus(); } }));
    };
    dessiner();
    return [h('p', { class: 'aide' }, 'Du plus vague au plus clair. Après le dernier, l’équipe peut voir la réponse et continuer.'), zone];
  });
  return c;
}

/* ---------- Réussite et récompense ---------- */
const EMOJIS = ['🗝️', '🔦', '🧭', '🗺️', '💎', '👑', '📜', '🔮', '🪶', '🍎', '🐚', '🌰', '🎁', '🧪', '⚔️', '🛡️', '🕯️', '💰', '🥇', '🧲', '🔔', '🍄', '🦴', '📷'];
export async function choisirEmoji(actuel, liste = EMOJIS) {
  return dialogue({ titre: 'Choisir un dessin', boutons: [], corps: (fermer) => { const libre = h('input', { class: 'champ', maxlength: 8, value: actuel || '', 'aria-label': 'Ou tapez le vôtre', placeholder: 'Ou tapez un emoji' }); return h('div', { class: 'pile' }, h('div', { class: 'emojis' }, liste.map((x) => h('button', { type: 'button', onclick: () => fermer(x) }, x))), h('form', { class: 'rang serre', onsubmit: (ev) => { ev.preventDefault(); if (libre.value.trim()) fermer(libre.value.trim()); } }, libre, h('button', { type: 'submit', class: 'btn' }, 'OK'))); } });
}
function recompense(A, id, e, o) {
  const { projet } = A, resume = () => { const r = e().recompense, l = [e().explication && 'explication', r.objet?.nom && `${r.objet.emoji} ${r.objet.nom}`, r.morceau && `morceau « ${r.morceau} »`, r.lettre && `lettre ${r.lettre.toUpperCase()}`, r.indice && 'indice'].filter(Boolean); return l.length ? l.join(' · ') : 'rien de spécial'; };
  const c = carte(`${id}.recompense`, 'gift', 'Réussite et récompense', resume(), () => {
    const rec = outils(projet, () => e().recompense, { groupe: `${id}.rec` }), zo = h('div', { class: 'bloc' });
    const objet = () => {
      const x = e().recompense.objet;
      const nom = h('input', { class: 'champ', maxlength: 40, placeholder: 'Clé rouillée', value: x?.nom || '', 'aria-label': 'Nom de l’objet', oninput: () => projet.changer(() => { const r = e().recompense; r.objet = nom.value.trim() ? { emoji: r.objet?.emoji || '🗝️', nom: nom.value } : null; }, `${id}.objet`), onchange: objet });
      zo.replaceChildren(h('span', { class: 'etiquette' }, 'Un objet pour le sac'), h('div', { class: 'rang serre' }, h('button', { type: 'button', class: 'btn rond secondaire emoji', 'aria-label': 'Choisir le dessin', onclick: async () => { const y = await choisirEmoji(x?.emoji); if (y) { projet.changer(() => { const r = e().recompense; r.objet = { emoji: y, nom: r.objet?.nom || nom.value || 'Objet' }; }); objet(); } } }, x?.emoji || '🎁'), nom), h('p', { class: 'aide' }, 'Une autre étape peut l’exiger (voir Scénario).'));
    };
    objet();
    const majR = () => c.resumer(resume());
    zo.addEventListener('change', majR);
    return [o.long('Message de réussite', 'reussite', { lignes: 2, placeholder: 'Bien vu !' }), o.long('Le fin mot de l’histoire', 'explication', { aide: 'L’explication, l’anecdote : après l’épreuve, et sur l’écran de fin.' }), rec.long('Un indice gagné', 'indice', { lignes: 2, aide: 'Pour l’énigme finale. Il reste visible dans le sac.' }), zo,
      h('div', { class: 'deux-col' }, rec.texte('Morceau du code final', 'morceau', { max: 12, placeholder: '7', aide: 'Le code du trésor se règle dans « Fin »' }), rec.texte('Lettre', 'lettre', { max: 1, placeholder: 'A', aide: 'Pour la quête « Lettres ramassées »' }))];
  });
  return c;
}

/* ---------- Médias ---------- */
const TYPES = { image: ['image', 'Image'], son: ['music', 'Son ou musique'], voix: ['mic', 'Voix, personnage'], video: ['film', 'Vidéo'], animation: ['sparkles', 'Animation'], lien: ['link', 'Lien'] };
function medias(A, id, e) {
  const { projet } = A, resume = () => (e().medias.length ? e().medias.map((m) => TYPES[m.type]?.[1]).join(' · ') : 'aucun');
  const c = carte(`${id}.medias`, 'images', 'Images, sons, animations', resume(), () => {
    const zone = h('div', { class: 'pile' });
    const dessiner = () => {
      c.resumer(resume());
      zone.replaceChildren(...e().medias.map((m, i) => unMedia(m.id, i)), bouton('Ajouter', { icone: 'plus', classe: 'secondaire petit', onclick: () => menu('Ajouter', Object.entries(TYPES).map(([t, [ico, x]]) => ({ icone: ico, texte: x, aide: { voix: 'Enregistrée, ou lue par le téléphone', animation: 'Coffre, parchemin, confettis…', lien: 'Une page web : demande du réseau' }[t], faire: () => ajouter(t) }))) }));
    };
    const ajouter = async (t) => {
      const ch = {};
      if (['image', 'son', 'video'].includes(t)) { ch.media = await choisirMedia(projet, t); if (!ch.media) return; }
      projet.changer(() => e().medias.push(nouveauMedia(t, { ...ch, ...(t === 'animation' ? { moment: 'reussite' } : {}) })));
      dessiner();
    };
    const unMedia = (mid, i) => {
      const m = () => e().medias.find((x) => x.id === mid) || {}, oo = outils(projet, m, { groupe: `${id}.${mid}`, refaire: dessiner }), t = m().type;
      const moments = Object.entries(MOMENTS).filter(([k]) => k !== 'fin');
      const reg = [oo.choix('Quand ?', 'moment', moments)];
      if (t === 'image') reg.push(oo.choix('Effet', 'effet', [['aucun', 'Aucun'], ['cacher', 'Cachée : toucher pour découvrir'], ['pixel', 'Pixelisée, se dévoile peu à peu'], ['flou', 'Floue, se dévoile peu à peu'], ['zoom', 'Très zoomée, se dévoile peu à peu']], { apres: dessiner }), ['pixel', 'flou', 'zoom'].includes(m().effet) && oo.nombre('Chaque cran dévoilé coûte', 'cout', { max: 10, unite: 'point' }), oo.texte('Légende', 'texte', { max: 200 }));
      if (t === 'son') {
        const p = projet.P.medias[m().media];
        reg.push(h('div', { class: 'rang' }, bouton('Écouter', { icone: 'play', classe: 'secondaire petit', onclick: async () => extrait(await projet.adresse(m().media), m().debut, m().fin, { forcer: true }) }), bouton('Choisir l’extrait', { icone: 'scissors', classe: 'secondaire petit', onclick: async () => { const r = await couperSon(projet, m()); if (r) { projet.changer(() => Object.assign(m(), r)); dessiner(); } } }), h('span', { class: 'aide' }, [p?.nom, m().fin ? `${Math.round(m().fin - m().debut)} s` : p?.duree ? `${Math.round(p.duree)} s` : ''].filter(Boolean).join(' · '))), oo.texte('Texte du bouton', 'texte', { max: 60, placeholder: 'Écouter l’extrait' }), oo.coche('Démarre tout seul', 'auto', { aide: 'Si le téléphone le permet' }));
      }
      if (t === 'voix') {
        const zp = h('div', { class: 'bloc' });
        const persos = () => zp.replaceChildren(h('span', { class: 'etiquette' }, 'Qui parle ?'), choixPersonnage(A, () => m().personnage, (v) => { projet.changer(() => { m().personnage = v; }); persos(); }));
        persos();
        reg.push(zp, oo.long('Ce qu’il dit', 'texte', { lignes: 2 }), h('div', { class: 'rang' }, m().media ? [bouton('Écouter', { icone: 'play', classe: 'secondaire petit', onclick: async () => extrait(await projet.adresse(m().media), 0, 0, { forcer: true }) }), bouton('Retirer l’enregistrement', { icone: 'x', classe: 'discret petit', onclick: () => { projet.changer(() => { m().media = null; }); dessiner(); } })] : bouton('Enregistrer ou choisir un son', { icone: 'mic', classe: 'secondaire petit', onclick: async () => { const r = await choisirMedia(projet, 'son'); if (r) { projet.changer(() => { m().media = r; }); dessiner(); } } })), h('p', { class: 'aide' }, m().media ? '' : 'Sans enregistrement, le téléphone lit le texte à voix haute.'));
      }
      if (t === 'video') reg.push(oo.texte('Légende', 'texte', { max: 200 }));
      if (t === 'animation') reg.push(oo.choix('Animation', 'animation', Object.entries(ANIMATIONS)), oo.long('Texte montré avec', 'texte', { lignes: 2 }));
      if (t === 'lien') reg.push(oo.texte('Adresse', 'url', { placeholder: 'https://…', max: 1000, mode: 'url' }), oo.texte('Texte du bouton', 'texte', { max: 60 }));
      return h('section', { class: 'facon' }, h('header', t === 'image' && m().media ? h('span', { class: 'mini-image' }, vignette(projet, m().media)) : icone(TYPES[t][0], 22), h('b', TYPES[t][1]), i > 0 && bouton('', { icone: 'chevron-up', classe: 'rond petit discret', titre: 'Monter', onclick: () => { projet.changer(() => { const l = e().medias; l.splice(i - 1, 0, l.splice(i, 1)[0]); }); dessiner(); } }), bouton('', { icone: 'trash-2', classe: 'rond petit discret', titre: 'Enlever', onclick: () => { projet.changer(() => e().medias.splice(i, 1)); dessiner(); } })), h('div', { class: 'facon-corps' }, reg.filter(Boolean)));
    };
    dessiner();
    A.accepterDepot(zone, async (f) => { const r = await importerFichier(projet, f); if (r) { projet.changer(() => e().medias.push(nouveauMedia(r.type, { media: r.id }))); dessiner(); } });
    return zone;
  });
  return c;
}

/* ---------- Personnages ---------- */
export function choixPersonnage(A, valeur, poser) {
  const { projet } = A, l = projet.P.personnages;
  return h('div', { class: 'persos' }, h('button', { type: 'button', 'aria-pressed': String(!valeur()), onclick: () => poser('') }, h('span', '🚫'), 'Personne'), l.map((p) => h('button', { type: 'button', 'aria-pressed': String(valeur() === p.id), onclick: () => poser(p.id) }, p.image ? vignette(projet, p.image) : h('span', p.emoji), p.nom || 'Sans nom')), h('button', { type: 'button', onclick: async () => { const id = await editerPersonnage(A); if (id) poser(id); } }, h('span', icone('plus', 22)), 'Nouveau'));
}
const TETES = ['🧙', '🧑‍🌾', '👮', '🕵️', '🏴‍☠️', '👸', '🤴', '🧛', '👻', '🤖', '👽', '🦉', '🦊', '🐉', '🦁', '🐸', '🧚', '👩‍🔬', '👨‍🍳', '🧑‍🚀', '🗿', '🎅', '🧟', '🐭'];
export async function editerPersonnage(A, id = null) {
  const { projet } = A, p = projet.P.personnages.find((x) => x.id === id), etat = { nom: p?.nom || '', emoji: p?.emoji || '🧙', image: p?.image || null };
  const r = await dialogue({ titre: id ? 'Le personnage' : 'Nouveau personnage', boutons: [], corps: (fermer) => {
    const nom = h('input', { class: 'champ', maxlength: 40, placeholder: 'Le gardien du parc', value: etat.nom }), tete = h('div', { class: 'perso-choix' });
    const dessiner = () => tete.replaceChildren(h('div', { class: 'perso' }, etat.image ? vignette(projet, etat.image) : h('span', etat.emoji)), h('div', { class: 'rang' }, bouton('Un dessin', { classe: 'secondaire petit', onclick: async () => { const x = await choisirEmoji(etat.emoji, TETES); if (x) { etat.emoji = x; etat.image = null; dessiner(); } } }), bouton('Une image', { icone: 'image', classe: 'secondaire petit', onclick: async () => { const x = await choisirMedia(projet, 'image'); if (x) { etat.image = x; dessiner(); } } })));
    dessiner();
    return h('form', { class: 'pile', onsubmit: (ev) => { ev.preventDefault(); fermer({ ...etat, nom: nom.value.trim() || 'Personnage' }); } }, tete, h('label', { class: 'etiquette' }, 'Son nom'), nom, h('div', { class: 'boite-pied' }, id && h('button', { type: 'button', class: 'btn danger', onclick: () => fermer('enlever') }, 'Enlever'), h('button', { type: 'submit', class: 'btn' }, 'Garder')));
  } });
  if (!r) return null;
  if (r === 'enlever') { projet.changer((P) => { P.personnages = P.personnages.filter((x) => x.id !== id); }); return null; }
  const nid = id || identifiant(5);
  projet.changer((P) => { const x = P.personnages.find((y) => y.id === nid); x ? Object.assign(x, r) : P.personnages.push({ id: nid, ...r }); });
  return nid;
}

/* ---------- Scénario ---------- */
function scenario(A, id, e, o) {
  const { projet } = A, vide = () => ({ personnage: '', replique: '', objetRequis: '', suiteReussie: '', suiteRatee: '', parChoix: {} });
  const resume = () => { const s = e().scenario, l = [e().secrete && 'étape secrète', s?.personnage && projet.P.personnages.find((p) => p.id === s.personnage)?.nom, s?.objetRequis && `demande « ${s.objetRequis} »`, (s?.suiteReussie || s?.suiteRatee || Object.values(s?.parChoix || {}).some(Boolean)) && 'mène ailleurs'].filter(Boolean); return l.length ? l.join(' · ') : 'personnage, objet demandé, embranchements'; };
  const c = carte(`${id}.scenario`, 'route', 'Scénario', resume(), () => {
    const zone = h('div', { class: 'pile' });
    const dessiner = () => {
      c.resumer(resume());
      const s = () => e().scenario || vide(), poser = (k, v) => projet.changer(() => { e().scenario = { ...vide(), ...e().scenario, [k]: v }; }, `${id}.sc.${k}`);
      const autres = projet.P.etapes.filter((x) => x.id !== id), suites = [['', 'L’étape suivante, comme prévu'], ...autres.map((x) => [x.id, `${projet.P.etapes.indexOf(x) + 1}. ${x.nom || 'Sans nom'}${x.secrete ? ' (secrète)' : ''}`]), ['fin', 'La fin du rallye']];
      const liste = (label, v, mettre) => o.bloc(label, h('select', { class: 'champ', value: v || '', onchange: (ev) => { mettre(ev.target.value); dessiner(); } }, suites.map(([x, t]) => h('option', { value: x }, t))));
      const rep = h('textarea', { class: 'champ', rows: 2, value: s().replique, placeholder: 'Halte ! Qui va là ?', oninput: () => poser('replique', rep.value) });
      const objets = [...new Set(projet.P.etapes.filter((x) => x.id !== id).map((x) => x.recompense?.objet?.nom).filter(Boolean))], qcm = e().repondre.find((m) => m.type === 'choix');
      zone.replaceChildren(...[
        o.bloc('Un personnage accueille l’équipe', choixPersonnage(A, () => s().personnage, (v) => { poser('personnage', v); dessiner(); })), s().personnage && o.bloc('Il dit', rep),
        o.bloc('Il faut avoir dans le sac', h('select', { class: 'champ', value: s().objetRequis, onchange: (ev) => { poser('objetRequis', ev.target.value); dessiner(); } }, h('option', { value: '' }, 'Rien'), [...new Set([...objets, s().objetRequis].filter(Boolean))].map((x) => h('option', { value: x }, x))), objets.length ? '' : 'Donnez d’abord un objet dans une autre étape, sous « Réussite et récompense ».'),
        liste('Après une réussite, on va vers', s().suiteReussie, (v) => poser('suiteReussie', v)), liste('Si l’équipe passe ou abandonne', s().suiteRatee, (v) => poser('suiteRatee', v)),
        qcm && h('div', { class: 'bloc' }, h('span', { class: 'etiquette' }, 'Selon la réponse choisie au QCM'), qcm.propositions.map((p, i) => (p.trim() || qcm.images?.[i]) && h('div', { class: 'branche' }, h('span', p || `Image ${i + 1}`), icone('arrow-right', 18), h('select', { class: 'champ', 'aria-label': `Suite de ${p}`, value: s().parChoix?.[i] || '', onchange: (ev) => { poser('parChoix', { ...s().parChoix, [i]: ev.target.value }); dessiner(); } }, suites.map(([x, t]) => h('option', { value: x }, x ? t : 'Comme prévu'))))), h('p', { class: 'aide' }, 'Pour un vrai choix, cochez « Toutes les réponses sont bonnes » dans le QCM.')),
        o.coche('Étape secrète', 'secrete', { aide: 'Hors du parcours normal : on n’y arrive que par un embranchement.', apres: dessiner }),
      ].filter(Boolean));
    };
    dessiner();
    return zone;
  });
  return c;
}

function note(A, id, e, o) {
  return carte(`${id}.note`, 'pencil', 'Ma note', e().note ? e().note.slice(0, 60) : 'pour vous seul', () => [o.long('', 'note', { placeholder: 'Une idée, un détail à vérifier…', aide: 'Jamais montrée aux joueurs.' }), e().noteVoix && bouton('Écouter la note vocale', { icone: 'play', classe: 'secondaire petit', onclick: async () => extrait(await A.projet.adresse(e().noteVoix), 0, 0, { forcer: true }) })]);
}
