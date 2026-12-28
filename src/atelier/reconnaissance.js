/* La reconnaissance : on fait le parcours à pied une fois avant les joueurs. À chaque étape : une photo, la position exacte,
   une question dont la réponse se lit sur place, et « c'est vérifié ». */
import { h, icone, bouton, message, dialogue } from '../noyau/dom.js';
import { suivre, mesurer, distance, cap, cardinal } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { distanceTexte } from '../noyau/texte.js';
import { prendrePhoto } from '../noyau/camera.js';
import { garderAllume } from '../noyau/ecran.js';
import { EPREUVES } from '../epreuves/catalogue.js';
import { GENRES } from '../../donnees/lieux.js';
import { situerEtape } from '../noyau/format.js';
import { banqueFournie } from './banque.js';
import { poserEnigme } from './convertir.js';
import { vignette } from './medias.js';

/* Ce qu'on peut demander devant ce genre de lieu ; sinon, devant n'importe quoi */
const PARTOUT = ['Quelle date est gravée ici ?', 'Combien de fenêtres comptez-vous sur la façade ?', 'Quel est le numéro au-dessus de la porte ?', 'Quel mot est écrit en plus gros ?', 'De quelle couleur sont les volets ?'];
export async function idees(genre) {
  const l = (await banqueFournie().catch(() => [])).filter((e) => e.role === 'observer' && genre && [genre, GENRES[genre]?.aussi].includes(e.lieu));
  return [...l, ...PARTOUT.filter((q) => !l.some((e) => e.q === q)).map((q) => ({ q, t: 'libre' }))];
}
/* « Combien de marches ? » + « 14 » : une question juste, que personne ne trouvera ailleurs que sur place */
export function poserObservation(etape, { q, t = 'libre', u = '' }, reponse) {
  const r = String(reponse).trim(), chiffres = r.replace(/\s/g, '');
  if (t === 'cadenas' && /^\d{2,8}$/.test(chiffres)) poserEnigme(etape, { q, t, code: chiffres });
  else if (t === 'estimation' && /^\d+([.,]\d+)?$/.test(chiffres)) poserEnigme(etape, { q, t, r: chiffres.replace(',', '.'), u });
  else poserEnigme(etape, { q, t: 'libre', b: r.split(/\s*\/\s*/).filter(Boolean) });
  return etape;
}
/* Choisir ce qu'on demande, écrire la réponse qu'on a sous les yeux. Rend true si la question est posée. */
export async function demanderSurPlace(A, id) {
  const { projet } = A, e = () => projet.etape(id), l = await idees(e().genre);
  let choisie = null;
  const question = h('textarea', { class: 'champ', rows: 2, maxlength: 400, placeholder: 'Votre question', 'aria-label': 'La question', oninput: () => { choisie = null; maj(); } }), reponse = h('input', { class: 'champ', maxlength: 200, placeholder: 'Ce que vous lisez, comptez ou voyez', 'aria-label': 'La réponse', oninput: () => maj() });
  const boutons = h('div', { class: 'idees-lieu' }, l.slice(0, 6).map((x) => h('button', { type: 'button', onclick: (ev) => { choisie = x; question.value = x.q; [...boutons.children].forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); reponse.focus(); maj(); } }, x.q)));
  const ok = bouton('Poser cette question', { icone: 'check' }), maj = () => { ok.disabled = question.value.trim().length < 4 || !reponse.value.trim(); };
  return dialogue({ titre: 'Une question à lire sur place', boutons: [], corps: (fermer) => {
    ok.onclick = () => { projet.changer(() => poserObservation(e(), { ...(choisie || {}), q: question.value.trim() }, reponse.value)); fermer(true); };
    maj();
    return h('div', { class: 'pile' }, h('p', { class: 'aide' }, 'Choisissez une idée, ou écrivez la vôtre.'), boutons, question, h('div', { class: 'bloc' }, reponse, h('p', { class: 'aide' }, 'Plusieurs écritures acceptées ? Séparez-les par une barre : 14 / quatorze.')), ok);
  } });
}

export async function reconnaissance(A) {
  const { projet } = A, ordre = projet.P.etapes.filter((e) => e.position || e.averifier).map((e) => e.id);
  if (!ordre.length) return message('Placez d’abord des étapes sur la carte.');
  let k = Math.max(0, ordre.findIndex((id) => projet.etape(id)?.averifier)), fix = null, vivant = true;
  const lampe = garderAllume(), ou = h('p', { class: 'reco-ou', role: 'status' }), zone = h('div', { class: 'reco' });
  const etape = () => projet.etape(ordre[k]);
  const situer = () => {
    const e = etape(), p = e?.position;
    if (!p) return ou.replaceChildren(icone('map-pin-off', 22), h('span', 'Pas encore placée'));
    if (!fix) return ou.replaceChildren(icone('compass', 22), h('span', 'Je cherche votre position…'));
    const d = distance(fix, p);
    ou.classList.toggle('la', d < Math.max(30, p.rayon || 25));
    return ou.replaceChildren(icone(d < 30 ? 'map-pin' : 'navigation', 22), h('b', d < 15 ? 'Vous y êtes' : distanceTexte(d)), d >= 15 ? h('span', `vers ${cardinal(cap(fix, p))}`) : '');
  };
  const arret = suivre((p) => { fix = p; if (vivant) situer(); }, (e) => { if (vivant) ou.replaceChildren(icone('map-pin-off', 22), h('span', expliquerPosition(e))); });

  function dessiner(fermer) {
    const e = etape();
    if (!e) return fermer(true);
    const n = projet.P.etapes.indexOf(e) + 1, photo = h('div', { class: 'reco-photo' }, e.photo ? vignette(projet, e.photo) : icone('image', 34));
    const placer = bouton(e.position ? 'Recaler la position ici' : 'Placer l’étape ici', { icone: 'map-pin', classe: 'secondaire', onclick: async (ev) => {
      const b = ev.currentTarget; b.disabled = true; b.lastChild.textContent = 'Restez devant quelques secondes…';
      try { const f = await mesurer({ duree: 8000 }), avant = etape().position; projet.changer(() => situerEtape(etape(), f, { precision: Math.round(f.precision) })); message(avant ? `Repère déplacé de ${distanceTexte(distance(avant, f))}, à ${Math.round(f.precision)} m près.` : 'Étape placée.', { type: 'succes' }); } catch (x) { message(expliquerPosition(x), { type: 'erreur', duree: 5000 }); }
      if (vivant) dessiner(fermer);
    } });
    const suivre2 = (d) => { k += d; dessiner(fermer); zone.closest('.boite-corps')?.scrollTo(0, 0); };
    zone.replaceChildren(h('div', { class: 'reco-tete' }, h('div', h('small', `Étape ${n} sur ${projet.P.etapes.length}`), h('h3', e.nom || 'Sans nom')), e.averifier ? h('span', { class: 'pastille' }, 'À vérifier') : h('span', { class: 'pastille ok' }, icone('check', 14), 'Vérifiée')), ou,
      h('div', { class: 'reco-bloc' }, photo, h('div', { class: 'pile' }, bouton(e.photo ? 'Refaire la photo' : 'Prendre la photo', { icone: 'camera', classe: 'secondaire', onclick: async () => { const p = await prendrePhoto({ titre: e.nom || 'Photo de l’étape', galerie: true, max: 1600, qualite: 0.82 }); if (!p) return; const m = await projet.ajouterMedia({ octets: await p.blob.arrayBuffer(), type: 'image', mime: 'image/jpeg', nom: `etape-${n}.jpg`, l: p.l, h: p.h }); projet.changer(() => { etape().photo = m; etape().recadrage = null; }); if (vivant) dessiner(fermer); } }), placer)),
      h('div', { class: 'reco-question' }, h('small', e.repondre.length ? e.repondre.map((m) => EPREUVES[m.type]?.nom).join(' ou ') : 'Pas d’épreuve'), h('p', e.question || 'Rien à faire ici pour l’instant.'), bouton('Une question à lire sur place', { icone: 'eye', classe: 'secondaire petit', onclick: async () => { if (await demanderSurPlace(A, ordre[k])) { message('Question posée.', { type: 'succes', duree: 1800 }); if (vivant) dessiner(fermer); } } })),
      h('p', { class: 'aide' }, 'L’endroit est-il ouvert, visible de la rue, et sans danger ?'),
      bouton(e.averifier ? 'C’est vérifié, étape suivante' : k < ordre.length - 1 ? 'Étape suivante' : 'Terminer', { icone: 'check', classe: 'grand', onclick: () => { if (etape().averifier) projet.changer(() => { etape().averifier = false; }); suivre2(1); } }),
      h('div', { class: 'rang bout' }, k > 0 ? bouton('Précédente', { icone: 'chevron-left', classe: 'discret petit', onclick: () => suivre2(-1) }) : h('span'), bouton('Enlever l’étape', { icone: 'trash-2', classe: 'discret petit', onclick: () => { const x = etape(); projet.changer((P) => { P.etapes = P.etapes.filter((y) => y.id !== x.id); P.corbeille.unshift(x); }); ordre.splice(k, 1); message('Étape mise à la corbeille.', { action: 'Annuler', surAction: () => { ordre.splice(k, 0, x.id); projet.annuler(); if (vivant) dessiner(fermer); } }); if (!ordre.length) return fermer(true); k = Math.min(k, ordre.length - 1); return dessiner(fermer); } }), e.averifier && k < ordre.length - 1 && bouton('Plus tard', { icone: 'chevron-right', classe: 'discret petit', onclick: () => suivre2(1) })));
    situer();
    return undefined;
  }
  const fait = await dialogue({ titre: 'La reconnaissance', classe: 'reconnaissance', large: true, boutons: [], corps: (fermer) => { dessiner(fermer); return zone; } });
  vivant = false;
  arret?.();
  lampe?.();
  A.dessiner();
  const reste = projet.P.etapes.filter((e) => e.averifier).length;
  if (fait) message(reste ? `Encore ${reste} étape${reste > 1 ? 's' : ''} à vérifier.` : 'Tout est vérifié. Le rallye peut partir.', { type: 'succes', duree: 4500 });
  return fait;
}
