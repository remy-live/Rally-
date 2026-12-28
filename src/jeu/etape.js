/* L'écran d'une étape : y aller, débloquer, répondre, gagner. */
import { h, icone, bouton, texteRiche, message, confirmer, mouvementReduit } from '../noyau/dom.js';
import { t, tn } from '../noyau/langue.js';
import { repere, pince } from '../noyau/dessins.js';
import { mesurer, arrive } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { distanceTexte, cle as cleMot } from '../noyau/texte.js';
import { scanner } from '../noyau/qr.js';
import { lireFragment } from '../noyau/liens.js';
import { jingle, vibrer, arreterTous, taire } from '../noyau/sons.js';
import { agrandir } from '../noyau/zoom.js';
import { confettis } from '../noyau/animations.js';
import { EPREUVES, chargerEpreuve } from '../epreuves/catalogue.js';
import { mediasDe, bulle, personnageDe, boutonLire } from './medias.js';
import { guider } from './guide.js';
import { ecranCarte, suivreEtape, sonnerArrivee, aDesLieux, bandeau } from './ecran-carte.js';
import * as M from './partie.js';

/* La photo de l'étape, recadrée sur le détail si l'Atelier l'a demandé */
export function photoDe(jeu, e, { entiere = false } = {}) {
  const src = e.photo && jeu.media(e.photo);
  if (!src) return null;
  const r = !entiere && e.recadrage, info = jeu.P.medias[e.photo] || {};
  const img = h('img', { src, alt: t('Photo de l’étape') });
  const b = h('button', { type: 'button', class: `photo-etape ${r ? 'detail' : ''}`, 'aria-label': t('Agrandir la photo'), onclick: async () => agrandir(r ? await detailDe(src, r) : src) }, img);
  if (r) {
    b.style.aspectRatio = String((r.l * (info.l || 4)) / (r.h * (info.h || 3)));
    Object.assign(img.style, { position: 'absolute', maxWidth: 'none', width: `${100 / r.l}%`, height: `${100 / r.h}%`, left: `${(-r.x / r.l) * 100}%`, top: `${(-r.y / r.h) * 100}%` });
    b.append(h('span', { class: 'photo-mot' }, icone('focus', 16), t('Un détail')));
  }
  return b;
}
const details = new Map();
async function detailDe(src, r) {
  const k = src + JSON.stringify(r);
  if (!details.has(k)) details.set(k, import('../noyau/images.js').then((m) => m.recadrer(src, r)).then((b) => URL.createObjectURL(b)));
  return details.get(k);
}

export function ecranEtape(jeu, zone) {
  const { P, partie } = jeu, e = M.etapeDe(P, partie.courante);
  if (!e) return choixLibre(jeu, zone);
  const s = M.etatEtape(partie, e.id), n = jeu.rang(e.id);
  const tete = h('header', { class: 'etape-tete' }, repere(e.secrete ? '★' : n, 58), h('div', h('p', { class: 'surtitre' }, e.secrete ? t('Étape secrète') : t('Étape {n} sur {total}', { n, total: partie.ordre.length })), h('h1', { tabindex: '-1' }, e.nom || (e.secrete ? t('Étape secrète') : t('Étape {n}', { n })))));
  // En chemin, ou quand trouver l'endroit fait partie du jeu : la carte d'abord. Devant une question, plus de carte.
  if (aDesLieux(P) && (s.etat === 'aller' || (s.etat === 'epreuve' && M.estChercheur(e)))) {
    const F = ecranCarte(jeu, zone, { part: s.etat === 'aller' ? 0.46 : 0.58 }), distanceEl = h('b', { class: 'etape-distance' }), note = h('p', { class: 'note', role: 'status', hidden: true });
    if (s.etat === 'aller') tete.querySelector('.surtitre').append(' ', distanceEl);
    F.tete.append(tete, note);
    const fin = s.etat === 'aller' ? aller(jeu, F.corps, e, s, F) : epreuve(jeu, F.corps, e, s);
    const arret = suivreEtape(jeu, e, { etat: distanceEl, note, surArrivee: F.surArrivee, surProche: F.surProche });
    return () => { arret(); F.fermer(); fin?.(); };
  }
  zone.append(tete);
  if (s.etat === 'aller') return aller(jeu, zone, e, s);
  if (s.etat === 'epreuve') { const fin = epreuve(jeu, zone, e, s); if (jeu.simu && aDesLieux(P) && e.repondre.some((m) => M.TROUVER.has(m.type))) bandeau(jeu, zone); return fin; }
  return reussite(jeu, zone, e, s);
}

/* ---------- Ordre libre : choisir l'étape ---------- */
function choixLibre(jeu, zone) {
  const { P, partie } = jeu, reste = M.resteLibre(P, partie);
  const F = aDesLieux(P) && ecranCarte(jeu, zone, { cadrer: 'tout' });
  jeu.choisirEtape = (id) => { M.ouvrir(P, partie, id); jeu.evenement('etape'); jeu.dessiner(); };
  if (F) zone = F.corps;
  (F?.tete || zone).append(h('header', { class: 'etape-tete' }, repere('depart', 58), h('div', h('p', { class: 'surtitre' }, tn(reste.length, '{n} étape à faire', '{n} étapes à faire')), h('h1', { tabindex: '-1' }, t('Où allez-vous ?')))));
  zone.append(h('ul', { class: 'choix-etapes' }, M.etapesPrincipales(P).map((e, i) => {
    const s = partie.etapes[e.id], fini = jeu.finie(e.id), d = jeu.dernierePosition && e.position && e.guidage !== 'aucun' && !jeu.chercheur(e) ? distanceTexte(jeu.distanceA(e.position)) : '';
    return h('li', h('button', { type: 'button', disabled: fini, onclick: () => jeu.choisirEtape(e.id) }, repere(i + 1, 42, fini ? 'plein' : ''), h('span', h('b', e.nom || t('Étape {n}', { n: i + 1 })), h('small', fini ? tn(s.points, '{n} point', '{n} points') : s?.debut ? t('Commencée') : d)), icone(fini ? 'check' : 'chevron-right')));
  })));
  if (partie.ordre.some((id) => jeu.finie(id))) zone.append(bouton(t('Terminer le rallye'), { icone: 'flag', classe: 'secondaire', onclick: async () => { if (await confirmer(tn(reste.length, 'Il reste {n} étape. Terminer quand même ?', 'Il reste {n} étapes. Terminer quand même ?'), { titre: t('Terminer le rallye'), ok: t('Terminer'), non: t('Continuer') })) jeu.terminer(); } }));
  return () => F && F.fermer();
}

/* ---------- Y aller et débloquer ---------- */
function aller(jeu, zone, e, s, F = null) {
  const { P } = jeu, d = e.deblocage, manque = M.objetManquant(P, jeu.partie, e);
  const perso = e.scenario?.personnage && personnageDe(P, e.scenario.personnage);
  const photo = photoDe(jeu, e), consigne = e.aller && h('div', { class: 'consigne' }, boutonLire(e.aller), texteRiche(e.aller));
  // Posées sur la carte, la photo et la consigne se tiennent côte à côte : la carte garde la place
  zone.append(...[jeu.roles?.(), F && photo && consigne ? h('div', { class: ['aller-duo', e.aller.length > 160 && 'long'] }, photo, consigne) : [photo, consigne], !e.aller && !e.photo && h('p', { class: 'consigne' }, d.qr && !(d.position && e.position) ? t('Cherchez le QR de l’étape.') : t('Allez jusqu’à l’étape.'))].flat().filter(Boolean));
  if (manque) {
    zone.append(bulle(jeu, perso, t('Il vous manque quelque chose : {o}. Cherchez d’abord cet objet.', { o: manque })) || h('p', { class: 'note' }, icone('lock', 20), t('Il vous manque quelque chose : {o}. Cherchez d’abord cet objet.', { o: manque })));
    if (P.options.ordre === 'libre') zone.append(retourChoix(jeu));
  }
  // Sur la carte, le bouton principal reste sous le pouce ; le reste se lit dans la feuille
  const etat = h('p', { class: 'aide centre', role: 'status' }), actions = h('div', { class: 'pile actions' }), pied = F ? h('div', { class: 'rang-actions' }) : actions;
  const debloquer = (methode) => {
    if (manque) return message(t('Il vous manque quelque chose : {o}. Cherchez d’abord cet objet.', { o: manque }), { type: 'erreur' });
    jeu.debloquer(e.id, methode);
  };
  const ici = d.position && e.position;
  if (ici) {
    if (e.guidage === 'fleche') pied.append(bouton(t('Me guider'), { icone: 'navigation', classe: 'secondaire', onclick: async () => { if (await guider({ cible: e.position, titre: e.nom || t('Étape {n}', { n: jeu.rang(e.id) }) })) debloquer('position'); } }));
    const b = bouton(t('Je suis arrivé'), { icone: 'map-pin', classe: 'grand', onclick: async () => {
      b.disabled = true;
      etat.textContent = t('Je cherche votre position…');
      try {
        const f = await mesurer({ surProgres: (p) => { etat.textContent = t('Précision : {n} m', { n: Math.round(p.precision) }); } }), r = arrive(f, e.position);
        jeu.dernierePosition = f;
        etat.textContent = '';
        if (r.ok) return debloquer('position');
        s.rates++;
        jeu.garder();
        const m = r.imprecis ? t('Le GPS est trop imprécis ici ({n} m). Éloignez-vous des murs et recommencez.', { n: Math.round(f.precision) })
          : e.guidage === 'aucun' ? t('Ce n’est pas encore ici. Relisez la consigne.') : t('Encore {d} environ.', { d: distanceTexte(Math.max(5, r.distance - (e.position.rayon || 25))) });
        etat.textContent = m;
        jingle('faux');
        if (s.rates >= 2) secours.hidden = false;
      } catch (x) {
        etat.textContent = expliquerPosition(x);
        s.rates++;
        secours.hidden = false;
      } finally { b.disabled = false; }
    } });
    pied.append(b);
    if (F) F.surArrivee = (la) => { if (la && !b.classList.contains('arrive') && !manque) sonnerArrivee(); b.classList.toggle('arrive', la); };
    if (F) F.surProche = () => { if (!b.disabled) etat.textContent = ''; }; // « encore 90 m » n'est plus vrai
  }
  if (d.qr || !ici && !d.mot) {
    (ici ? actions : pied).append(bouton(t('Scanner le QR de l’étape'), { icone: 'scan-qr-code', classe: ici ? 'secondaire' : 'grand', onclick: async () => {
      const r = await scanner({ titre: t('Le QR de l’étape'), accepter: (x) => lireFragment(x).e === e.code || (P.etapes.some((y) => y.code === lireFragment(x).e) ? t('Ce QR est celui d’une autre étape.') : t('Ce QR n’est pas le bon.')) });
      if (r) debloquer('qr');
    } }));
  }
  if (d.mot || d.qr) {
    const champ = h('input', { class: 'champ', autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'done', 'aria-label': t('Le mot trouvé sur place'), placeholder: t('Le mot trouvé sur place') });
    const f = h('form', { class: 'form-mot', onsubmit: (x) => { x.preventDefault(); if (!champ.value.trim()) return; if (cleMot(champ.value) === cleMot(e.mot)) return debloquer('mot'); etat.textContent = t('Ce n’est pas le bon mot.'); jingle('faux'); champ.select(); } }, champ, h('button', { type: 'submit', class: 'btn' }, t('Valider')));
    actions.append(d.mot && !d.qr && !ici ? f : h('details', { class: 'repli' }, h('summary', d.qr ? t('Taper le mot écrit sous le QR') : t('Taper le mot trouvé sur place')), f));
  }
  const secours = h('button', { type: 'button', class: 'lien', hidden: s.rates < 2 && !(manque && P.options.ordre !== 'libre'), onclick: () => jeu.codeSecours(e) }, t('Ça ne marche pas ? Utiliser le code de secours'));
  if (F) F.pied.append(etat, pied.children.length ? pied : '');
  zone.append(...[!F && etat, actions, secours].filter(Boolean));
  if (jeu.codeRecu === e.code) queueMicrotask(() => { jeu.codeRecu = null; debloquer('qr'); });
  if (P.options.ordre === 'libre' && !manque) zone.append(retourChoix(jeu));
}
const retourChoix = (jeu) => h('button', { type: 'button', class: 'lien', onclick: () => { jeu.partie.courante = null; jeu.garder(); jeu.dessiner(); } }, t('Choisir une autre étape'));

/* ---------- Répondre ---------- */
const SUR_PHOTO = new Set(['trouver', 'puzzle', 'lieu', 'refaire']);
function epreuve(jeu, zone, e, s) {
  const { P, partie } = jeu, chercheur = M.estChercheur(e), perso = e.scenario?.personnage && personnageDe(P, e.scenario.personnage);
  // La photo du lieu reste sous les yeux, sauf si l'épreuve la montre déjà ou consiste à trouver ce lieu
  const rappel = !chercheur && !e.repondre.some((m) => SUR_PHOTO.has(m.type) && (!m.image || m.image === e.photo)) && photoDe(jeu, e);
  if (rappel) rappel.classList.add('rappel');
  zone.append(...[jeu.roles?.(), rappel, ...mediasDe(jeu, e, 'arrivee'), perso && bulle(jeu, perso, e.scenario.replique, boutonLire(e.scenario.replique)), ...mediasDe(jeu, e, 'consigne')].filter(Boolean));
  // Rien à débloquer : le chemin et la question se lisent sur le même écran
  if ((chercheur || !M.besoinArriver(e)) && e.aller) zone.append(h('div', { class: 'consigne' }, boutonLire(e.aller), texteRiche(e.aller)));
  if (e.question) zone.append(h('div', { class: 'consigne question' }, boutonLire(e.question), texteRiche(e.question)));
  if (!e.repondre.length) {
    zone.append(bouton(t('Continuer'), { icone: 'arrow-right', classe: 'grand', onclick: () => { M.terminer(P, partie, e.id, 'faite'); jeu.gagner(e); } }));
    return undefined;
  }
  const scene = h('div', { class: 'epreuve' }), retour = h('p', { class: 'retour', role: 'status', hidden: true }), bas = h('div', { class: 'epreuve-bas' });
  let nettoyer = null, tour = 0;
  const reste = () => e.repondre.filter((m) => !s.reponses[m.id]?.juste);
  const dire = (x, type = '') => { retour.hidden = !x; retour.className = `retour ${type}`; retour.textContent = x || ''; if (x && type) retour.scrollIntoView({ block: 'nearest', behavior: mouvementReduit() ? 'auto' : 'smooth' }); };

  const montrer = async (m) => {
    const moi = ++tour;
    nettoyer?.();
    nettoyer = null;
    s.facon = m.id;
    jeu.garder();
    scene.replaceChildren(h('div', { class: 'chargement' }));
    dire('');
    let mod;
    try { mod = await chargerEpreuve(m.type); } catch { scene.replaceChildren(h('p', { class: 'note' }, icone('wifi-off'), t('Cette épreuve n’est pas dans la mémoire du téléphone. Retrouvez du réseau, puis réessayez.')), bouton(t('Réessayer'), { icone: 'refresh-cw', onclick: () => montrer(m) })); return; }
    if (moi !== tour || !scene.isConnected) return;
    const corps = h('div', { class: `ep ep-${m.type}` });
    scene.replaceChildren(...[plusieurs() && h('div', { class: 'facon-tete' }, icone(EPREUVES[m.type].icone, 20), h('b', e.enchainer ? t('Réponse {n} sur {total}', { n: e.repondre.indexOf(m) + 1, total: e.repondre.length }) : t(EPREUVES[m.type].nom)), P.options.points && h('span', { class: 'pastille' }, tn(M.pointsDe(m), '{n} point', '{n} points')), !e.enchainer && h('button', { type: 'button', class: 'lien', onclick: choisir }, t('Autre façon'))), m.consigne && h('div', { class: 'consigne' }, texteRiche(m.consigne)), corps].filter(Boolean));
    let fait = false, refusLe = 0;
    const etat = ((s.donnees ||= {})[m.id] ||= {});
    const ctx = {
      P, etape: e, etat, titre: e.nom, codeRecu: jeu.codeRecu,
      garder: jeu.garder, media: jeu.media, agrandir, fini: () => fait || jeu.finie(e.id), dire: (x) => dire(x),
      photoEtape: () => { const r = e.photo && jeu.media(e.photo); return r && !e.recadrage ? r : (e.photo ? ctx.detail : null); },
      photo: (o) => jeu.album.prendre(o, { o: 'e', ref: e.id }), adressePhoto: (id) => jeu.album.adresse(id), jeter: (id) => jeu.album.jeter(id), ajouterPreuve: (x) => jeu.album.ranger(x, { o: 'e', ref: e.id }).then((r) => r.id),
      juste: (r = {}) => {
        if (fait) return;
        fait = true;
        jeu.codeRecu = null;
        dire('');
        if (r.preuves?.length || r.texte) jeu.preuve({ o: 'e', ref: e.id, type: m.type, validation: m.validation || 'honneur', texte: r.texte || r.legende || '', photos: r.preuves || [], nom: e.nom });
        const suite = () => {
          if (M.repondreJuste(P, partie, e.id, m.id, r)) return jeu.gagner(e);
          jingle('juste');
          message(t('Bien joué ! Encore une réponse.'), { type: 'succes' });
          jeu.garder();
          montrer(reste()[0]);
        };
        r.delai && !mouvementReduit() ? setTimeout(suite, r.delai) : suite();
      },
      faux: ({ message: x, silencieux, leger, reponse } = {}) => {
        if (fait) return;
        // La même réponse renvoyée (un doigt qui tape deux fois) ne coûte qu'une erreur
        const meme = reponse != null && String(reponse).trim().toLowerCase() === etat.refusee;
        if (reponse != null) etat.refusee = String(reponse).trim().toLowerCase();
        if (meme) { if (Date.now() - refusLe > 1200) dire(t('Vous avez déjà essayé cette réponse.'), 'non'); refusLe = Date.now(); return; }
        refusLe = Date.now();
        if (!leger) M.repondreFaux(partie, e.id);
        jeu.garder();
        jingle('faux');
        vibrer(40);
        if (!silencieux) dire(x || t('Ce n’est pas ça. Essayez encore.'), 'non');
        dessinerBas();
      },
    };
    if (e.photo && e.recadrage) ctx.detail = await detailDe(jeu.media(e.photo), e.recadrage).catch(() => jeu.media(e.photo));
    if (moi !== tour) return;
    try { nettoyer = mod.jouer(corps, m, ctx) || null; } catch (x) { console.error(x); corps.replaceChildren(h('p', { class: 'note' }, icone('triangle-alert'), t('Cette épreuve est mal réglée. Passez à la suite avec « On bloque ».'))); }
  };
  const plusieurs = () => e.repondre.length > 1;
  const choisir = () => {
    tour++;
    nettoyer?.();
    nettoyer = null;
    s.facon = null;
    dire('');
    scene.replaceChildren(h('p', { class: 'surtitre' }, t('Choisissez votre façon de répondre')), h('div', { class: 'facons' }, e.repondre.map((m) => h('button', { type: 'button', onclick: () => montrer(m) }, icone(EPREUVES[m.type]?.icone || 'circle', 26), h('span', h('b', t(EPREUVES[m.type]?.nom || m.type)), P.options.points && h('small', tn(M.pointsDe(m), '{n} point', '{n} points')))))));
  };

  /* Indices, et sortie de secours quand on bloque */
  const dessinerBas = () => {
    const pris = e.indices.slice(0, s.indices), suivant = e.indices[s.indices], mi = s.indices > 0 ? mediasDe(jeu, e, 'indice') : [];
    const bloque = !suivant && (s.erreurs >= 3 || s.indices > 0) || s.erreurs >= 6;
    bas.replaceChildren(...[
      ...pris.map((i, k) => h('div', { class: 'indice' }, icone('lightbulb', 20), h('div', h('b', t('Indice {n}', { n: k + 1 })), texteRiche(i.texte)))), ...mi,
      suivant && h('button', { type: 'button', class: 'btn secondaire', onclick: async () => {
        const c = +suivant.cout || 0;
        if (c && P.options.points && !(await confirmer(tn(c, 'Cet indice coûte {n} point.', 'Cet indice coûte {n} points.'), { titre: t('Prendre un indice'), ok: t('Voir l’indice'), non: t('Non merci') }))) return;
        M.prendreIndice(P, partie, e.id);
        jingle('indice');
        jeu.garder();
        dessinerBas();
      } }, icone('lightbulb', 20), h('span', +suivant.cout && P.options.points ? t('Un indice (−{n})', { n: suivant.cout }) : t('Un indice'))),
      h('button', { type: 'button', class: 'lien', hidden: !bloque, onclick: async () => {
        if (!(await confirmer(t('Vous verrez la réponse. L’étape ne rapportera aucun point, mais vous garderez ce qu’elle cache.'), { titre: t('Donner sa langue au chat'), ok: t('Voir la réponse'), non: t('Chercher encore') }))) return;
        tour++;
        nettoyer?.();
        M.terminer(P, partie, e.id, 'passee');
        jeu.gagner(e);
      } }, t('On bloque : voir la réponse')),
    ].filter(Boolean));
  };
  dessinerBas();
  zone.append(scene, retour, bas);
  const deja = e.repondre.find((m) => m.id === s.facon && !s.reponses[m.id]?.juste);
  if (e.enchainer) montrer(reste()[0]); else if (deja) montrer(deja); else if (plusieurs()) choisir(); else montrer(e.repondre[0]);
  if (P.options.ordre === 'libre') zone.append(retourChoix(jeu));
  return () => { tour++; nettoyer?.(); arreterTous(); taire(); };
}

/* ---------- Gagné (ou passé) ---------- */
function reussite(jeu, zone, e, s) {
  const { P, partie } = jeu, gagne = s.etat === 'faite', neuf = jeu.vientDeGagner === e.id, k = partie.ordre.indexOf(e.id);
  jeu.vientDeGagner = null;
  zone.classList.toggle('gagne', gagne);
  const suite = M.apres(P, partie, e.id), rec = e.recompense || {}, bilan = Object.values(s.reponses || {}).map((r) => r.bilan).filter(Boolean);
  const coup = h('div', { class: ['poincon', neuf && gagne && 'anime'] }, gagne ? pince(k < 0 ? 19 : k, 104) : icone('minus', 60));
  if (neuf && gagne) { jingle('poincon'); setTimeout(() => jingle('juste'), 220); vibrer([40, 50, 90]); confettis({ nombre: 90, duree: 2100 }); }
  zone.append(h('div', { class: 'bravo' }, coup, h('div', h('p', { class: 'bravo-mot' }, gagne ? t('Étape validée') : s.etat === 'impossible' ? t('Étape signalée impossible') : t('Étape passée')), P.options.points && h('p', { class: 'bravo-points' }, `+${s.points}`, h('small', ` ${tn(s.points, 'point', 'points')}`)))));
  if (P.options.points && gagne && (s.erreurs || s.indices)) zone.append(h('p', { class: 'aide' }, [s.erreurs > 0 && tn(s.erreurs, '{n} erreur', '{n} erreurs'), s.indices > 0 && tn(s.indices, '{n} indice', '{n} indices')].filter(Boolean).join(' · ')));
  zone.append(...bilan.map((x) => h('p', { class: 'note' }, icone('ruler', 20), x)));
  if (gagne && e.reussite) zone.append(h('div', { class: 'consigne' }, boutonLire(e.reussite), texteRiche(e.reussite)));
  if (gagne) zone.append(...mediasDe(jeu, e, 'reussite'));
  // Une image fabriquée par l'équipe : on la montre, et elle s'envoie
  const oeuvre = h('div', { class: 'oeuvre', hidden: true });
  zone.append(oeuvre);
  if (gagne && e.repondre.some((m) => ['legende', 'alphabet'].includes(m.type))) jeu.album.toutes().then(async (l) => {
    const x = l.filter((y) => y.o === 'e' && y.ref === e.id && y.type === 'affiche').pop(), u = x && (await jeu.album.adresse(x.id));
    if (!u || !zone.isConnected) return;
    oeuvre.append(h('button', { type: 'button', 'aria-label': t('Agrandir la photo'), onclick: () => agrandir(u, x.legende) }, h('img', { src: u, alt: x.legende || '' })), P.reglage === 'classe' ? '' : bouton(t('L’envoyer à quelqu’un'), { icone: 'share-2', classe: 'secondaire petit', onclick: () => donnerFichiers([new File([x.donnees], `${nomFichier(x.legende || P.titre)}.jpg`, { type: x.mime })], x.legende || P.titre) }));
    oeuvre.hidden = false;
  }).catch(() => {});
  if (!gagne) { const r = h('div', { class: 'note' }, icone('key-round', 20), h('span', t('La réponse…'))); zone.append(r); solutionDe(P, e).then((x) => { r.lastChild.textContent = x ? t('La réponse : {r}', { r: x }) : t('Pas de réponse à montrer.'); }); }
  if (M.recompensee(e, s.etat)) {
    const dons = [rec.objet?.nom && [rec.objet.emoji || '🎁', t('Dans le sac : {o}', { o: rec.objet.nom })], rec.morceau && ['🧩', t('Un morceau du code : {m}', { m: rec.morceau })], rec.lettre && ['🔤', t('Une lettre : {l}', { l: rec.lettre.toUpperCase() })], rec.indice && ['🗝️', rec.indice]].filter(Boolean);
    if (dons.length) { zone.append(h('ul', { class: ['dons', neuf && 'anime'] }, dons.map(([x, y]) => h('li', h('span', { 'aria-hidden': 'true' }, x), h('b', y))))); if (neuf) setTimeout(() => jingle('recompense'), 900); }
  }
  if (P.options.explications !== 'fin') zone.append(...explicationDe(jeu, e));
  const nouvelles = P.quetes.filter((q) => q.apres === e.id);
  if (nouvelles.length) zone.append(h('button', { type: 'button', class: 'note bouton', onclick: () => jeu.aller('quetes') }, icone('sparkles', 20), h('span', t('Une quête surprise vient d’apparaître !')), icone('chevron-right', 20)));
  zone.append(suite === 'fin'
    ? bouton(M.enigmeFinale(P) ? t('L’énigme finale') : t('Voir le résultat'), { icone: 'flag', classe: 'grand', onclick: () => jeu.terminer() })
    : suite === null ? bouton(t('Choisir l’étape suivante'), { icone: 'arrow-right', classe: 'grand', onclick: () => { partie.courante = null; jeu.garder(); jeu.dessiner(); } })
      : bouton(t('Étape suivante'), { icone: 'arrow-right', classe: 'grand', onclick: () => { M.ouvrir(P, partie, suite); jeu.evenement('etape'); jeu.garder(); jeu.dessiner(); } }));
  return () => { arreterTous(); taire(); };
}
export function explicationDe(jeu, e) {
  const m = mediasDe(jeu, e, 'explication');
  if (!e.explication && !m.length) return [];
  return [h('div', { class: 'explication' }, h('h2', icone('book-open', 22), t('Le fin mot de l’histoire'), boutonLire(e.explication)), texteRiche(e.explication), m)];
}
/* Seules ces épreuves ont une réponse à lire ; un puzzle ou une photo n'en ont pas */
const A_REPONSE = ['choix', 'libre', 'estimation', 'cadenas', 'ordre'];
export async function solutionDe(P, e) {
  const r = [];
  for (const m of e.repondre.filter((x) => A_REPONSE.includes(x.type))) {
    try { r.push((await chargerEpreuve(m.type)).solution(m, e)); } catch { /* type inconnu */ }
  }
  return e.enchainer ? r.filter(Boolean).join(' · ') : r.filter(Boolean)[0] || '';
}
