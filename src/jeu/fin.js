/* L'énigme finale, puis l'écran de fin composé par le créateur. */
import { h, icone, bouton, texteRiche, message, partagerLien, donnerFichiers, nomFichier, lienSur, confirmer } from '../noyau/dom.js';
import { t, dp, tn, langueActive } from '../noyau/langue.js';
import { jingle, vibrer } from '../noyau/sons.js';
import { confettis, animation } from '../noyau/animations.js';
import { pince, repere } from '../noyau/dessins.js';
import { chargerEpreuve } from '../epreuves/catalogue.js';
import { qrSvg } from '../noyau/qr.js';
import { compacter } from '../noyau/paquet.js';
import { lienJouer, lienResultat } from '../noyau/liens.js';
import { dureeTexte } from '../noyau/texte.js';
import { agrandir } from '../noyau/zoom.js';
import { imageSouvenir } from './souvenir.js';
import { boutonLire, boutonSon } from './medias.js';
import { photoDe, solutionDe } from './etape.js';
import { blocPromenade } from './promenade.js';
import { surprisesTrouvees } from './surprises.js';
import * as M from './partie.js';

/* ---------- L'énigme finale ---------- */
export function ecranFinale(jeu, zone) {
  const { P, partie } = jeu, F = P.fin.enigme, s = M.sac(P, partie), etat = (partie.finale ||= { erreurs: 0, donnees: {} });
  const corps = h('div', { class: 'ep' }), retour = h('p', { class: 'retour', role: 'status', hidden: true }), abandon = h('button', { type: 'button', class: 'lien', hidden: etat.erreurs < 3, onclick: async () => { if (await confirmer(t('Vous n’aurez pas les points de l’énigme finale.'), { titre: t('Abandonner l’énigme'), ok: t('Abandonner'), non: t('Chercher encore') })) finir(0); } }, t('On abandonne l’énigme'));
  let nettoyer = null, fait = false;
  zone.append(h('header', { class: 'etape-tete' }, repere('fin', 58), h('div', h('p', { class: 'surtitre' }, t('Dernière épreuve')), h('h1', { tabindex: '-1' }, F.titre || t('L’énigme finale')))));
  if (F.question) zone.append(h('div', { class: 'consigne' }, boutonLire(F.question), texteRiche(F.question)));
  if (s.morceaux.length || s.lettres.length || s.indices.length) {
    zone.append(h('section', { class: 'carte' }, h('h3', t('Ce que vous avez ramassé')), (s.morceaux.length || s.lettres.length) > 0 && h('div', { class: 'tuiles' }, [...s.morceaux.map((m) => m.texte), ...s.lettres].map((x) => h('span', { class: 'tuile' }, x))), s.indices.length > 0 && h('ul', { class: 'indices-gagnes' }, s.indices.map((i) => h('li', i.texte)))));
  }
  const finir = (points) => { fait = true; Object.assign(etat, { points, fait: true }); jeu.garder(); if (points) { jingle('juste'); confettis(); } jeu.terminer(true); };
  const dire = (x, type = '') => { retour.hidden = !x; retour.className = `retour ${type}`; retour.textContent = x || ''; };
  chargerEpreuve(F.epreuve.type).then((m) => {
    nettoyer = m.jouer(corps, F.epreuve, {
      P, etape: { photo: null, position: null, recompense: {} }, etat: etat.donnees ||= {}, titre: F.titre, garder: jeu.garder, media: jeu.media, agrandir, fini: () => fait, dire, photoEtape: () => null,
      photo: (o) => jeu.album.prendre(o, { o: 'q', ref: 'finale' }), adressePhoto: (id) => jeu.album.adresse(id), jeter: (id) => jeu.album.jeter(id), ajouterPreuve: (x) => jeu.album.ranger(x, { o: 'q', ref: 'finale' }).then((r) => r.id),
      juste: (r = {}) => !fait && finir(Math.max(P.options.points ? 1 : 0, Math.round(M.pointsDe(F) * (r.part ?? 1) - etat.erreurs * (P.options.penaliteErreur ?? 2)))),
      faux: ({ message: x } = {}) => { etat.erreurs++; jeu.garder(); jingle('faux'); vibrer(40); dire(x || t('Ce n’est pas ça. Essayez encore.'), 'non'); abandon.hidden = etat.erreurs < 3; },
    }) || null;
  }).catch(() => finir(0));
  zone.append(corps, retour, abandon);
  return () => nettoyer?.();
}

/* ---------- L'écran de fin ---------- */
export function ecranFin(jeu, zone) {
  const { P, partie } = jeu, b = M.bilan(P, partie), rang = M.titreObtenu(b), neuf = jeu.vientDeFinir;
  jeu.vientDeFinir = false;
  if (neuf) { jingle('fin'); vibrer([90, 60, 90, 60, 300]); confettis({ nombre: 200, duree: 3600 }); }
  const blocs = {
    score: (x) => h('section', { class: 'fin-score' },
      h('div', { class: 'carton grand', role: 'img', 'aria-label': t('{n} étapes validées sur {total}', { n: b.faites, total: partie.ordre.length }) }, partie.ordre.map((id, i) => h('span', { class: ['case-carton', partie.etapes[id]?.etat === 'faite' && 'fait'] }, partie.etapes[id]?.etat === 'faite' ? pince(i, 34) : h('i', i + 1)))),
      h('p', { class: 'surtitre' }, partie.equipe.nom || t('Votre titre')), h('h1', t(rang)),
      P.options.points && x.points !== false && h('p', { class: 'fin-points' }, b.total, h('small', ` ${tn(b.total, 'point', 'points')}`)),
      P.options.points && x.points !== false && h('p', { class: 'aide' }, b.quetes || b.ajustements ? t('{n} sur {max} pour le parcours, {q} de bonus', { n: b.etapes + b.finale, max: b.max, q: b.quetes + b.ajustements }) : t('sur {max} possibles', { max: b.max })),
      h('ul', { class: 'fin-detail' }, h('li', h('b', `${b.faites}/${partie.ordre.length}`), tn(b.faites, 'étape', 'étapes')), P.quetes.length > 0 && h('li', h('b', b.quetesFaites), tn(b.quetesFaites, 'quête', 'quêtes')), surprisesTrouvees(jeu).length > 0 && h('li', h('b', surprisesTrouvees(jeu).length), tn(surprisesTrouvees(jeu).length, 'surprise', 'surprises')), h('li', h('b', b.erreurs), tn(b.erreurs, 'erreur', 'erreurs')), h('li', h('b', b.indices), tn(b.indices, 'indice', 'indices')), h('li', h('b', dureeTexte(b.duree)), t('de promenade')))),
    texte: (x) => (x.titre || x.texte || x.media) && h('section', { class: 'fin-bloc' }, x.titre && h('h2', x.titre), mediaFin(jeu, x), x.texte && [boutonLire(x.texte), texteRiche(x.texte)]),
    tresor: (x) => {
      const zoneTresor = h('div'), bt = bouton(x.bouton || t('Ouvrir le trésor'), { icone: 'gift', classe: 'grand vif', onclick: () => { bt.remove(); jingle('recompense'); zoneTresor.append(animation(x.animation || 'coffre', x.texte), x.code ? h('p', { class: 'tresor-code' }, x.code) : ''); } });
      return h('section', { class: 'fin-bloc tresor' }, h('h2', x.titre || t('Le trésor')), bt, zoneTresor);
    },
    explications: (x) => h('section', { class: 'fin-bloc' }, h('h2', x.titre || t('Les réponses')), partie.ordre.concat(Object.keys(partie.etapes).filter((id) => !partie.ordre.includes(id) && jeu.finie(id))).map((id) => {
      const e = M.etapeDe(P, id), s = partie.etapes[id];
      if (!e || (!s && P.options.ordre !== 'libre')) return null;
      const rep = h('p', { class: 'fin-reponse' });
      solutionDe(P, e).then((r) => { if (r) rep.append(h('b', t('Réponse'), dp()), r); else rep.remove(); });
      return h('details', { class: 'fin-etape' }, h('summary', repere(jeu.rang(id) || '★', 34, s?.etat === 'faite' ? 'plein' : ''), h('span', e.nom || t('Étape')), P.options.points && h('i', `+${s?.points || 0}`)), h('div', photoDe(jeu, e, { entiere: true }), e.question && texteRiche(e.question), rep, texteRiche(e.explication)));
    })),
    promenade: (x) => blocPromenade(jeu, x, b),
    souvenir: (x) => {
      const cadre = h('div', { class: 'souvenir' }, h('div', { class: 'chargement' }));
      let fichier = null;
      premierePhoto(jeu).then((photo) => imageSouvenir({ titre: P.titre, sousTitre: P.sousTitre, equipe: partie.equipe.nom, couleur: partie.equipe.couleur, points: b.total, max: b.max, montrerPoints: P.options.points, rang: t(rang), etapes: partie.ordre.map((id) => partie.etapes[id]?.etat), photo, logo: jeu.media(P.habillage?.logo), date: new Date(partie.fin || Date.now()).toLocaleDateString(langueActive() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) })).then((blob) => {
        fichier = new File([blob], `${nomFichier(P.titre)}.jpg`, { type: 'image/jpeg' });
        cadre.replaceChildren(h('img', { src: URL.createObjectURL(blob), alt: t('Image souvenir') }));
      }).catch((e) => { console.error(e); cadre.replaceChildren(h('p', { class: 'aide' }, t('L’image n’a pas pu être fabriquée.'))); });
      return h('section', { class: 'fin-bloc' }, h('h2', x.titre || t('Le souvenir')), cadre, h('div', { class: 'rang' }, bouton(t('Partager l’image'), { icone: 'share-2', onclick: () => fichier && donnerFichiers([fichier], P.titre) }), boutonAlbum(jeu, 'secondaire'), x.diplome !== false && bouton(t('Diplôme à imprimer'), { icone: 'printer', classe: 'secondaire', onclick: () => diplome(jeu, b, rang) })));
    },
    defi: (x) => jeu.pub && h('section', { class: 'fin-bloc defi' }, h('h2', x.titre || t('Fais mieux que moi')), h('p', x.texte || t('Envoyez le rallye à un ami, avec votre score à battre.')), bouton(t('Lancer le défi'), { icone: 'send', onclick: () => partagerLien(lienJouer(jeu.pub, { b: `${b.total}~${partie.equipe.nom || ''}` }), { titre: P.titre, texte: t('J’ai fait {n} points au rallye « {titre} ». Fais mieux !', { n: b.total, titre: P.titre }) }) })),
    lien: (x) => { const u = lienSur(x.url); return u && h('section', { class: 'fin-bloc' }, x.titre && h('h2', x.titre), x.texte && texteRiche(x.texte), h('a', { class: 'btn secondaire', href: u, target: '_blank', rel: 'noopener' }, icone('external-link', 20), h('span', x.bouton || t('Continuer')))); },
  };
  const l = P.fin.blocs.length ? P.fin.blocs : [{ type: 'score' }];
  const orga = P.options.equipes !== 'aucune' && !jeu.demo && !P.fiche.public && pourOrganisateur(jeu);
  l.forEach((x, i) => { const el = blocs[x.type]?.(x); if (el) zone.append(el); if (i === 0 && orga) zone.append(orga); });
  if (!l.length && orga) zone.append(orga);
  zone.append(h('div', { class: 'pile fin-pied' }, !l.some((x) => x.type === 'souvenir') && boutonAlbum(jeu, 'secondaire'), bouton(t('Revoir mes étapes'), { icone: 'list-ordered', classe: 'secondaire', onclick: () => jeu.revoir() }), bouton(t('Rejouer'), { icone: 'rotate-ccw', classe: 'discret', onclick: async () => { if (await confirmer(t('Cette partie sera effacée, avec ses photos.'), { titre: t('Rejouer'), ok: t('Rejouer'), non: t('Annuler') })) jeu.recommencer(); } })));
}
/* L'album ne se charge que si on le demande */
const boutonAlbum = (jeu, classe) => bouton(t('Notre album'), { icone: 'book-open', classe, onclick: (e) => { const b = e.currentTarget; b.disabled = true; import('./album.js').then((m) => m.albumEquipe(jeu)).catch((x) => { console.error(x); message(t('L’album n’a pas pu être fabriqué.'), { type: 'erreur' }); }).finally(() => { b.disabled = false; }); } });
function mediaFin(jeu, x) {
  const src = x.media && jeu.media(x.media), mime = jeu.P.medias[x.media]?.mime || '';
  if (!src) return null;
  if (/^audio/.test(mime)) return boutonSon(src, { auto: false });
  if (/^video/.test(mime)) return h('video', { src, controls: true, playsinline: true });
  return h('img', { src, alt: '', class: 'fin-image' });
}
async function premierePhoto(jeu) {
  const l = (await jeu.album.toutes().catch(() => [])).filter((x) => x.prete && x.type !== 'dessin');
  if (l.length && !jeu.P.fiche.public) return jeu.album.adresse(l[l.length - 1].id);
  return jeu.media(jeu.P.image) || jeu.media(jeu.P.etapes.find((e) => e.photo)?.photo) || null;
}

/* Le QR que l'organisateur scanne : le classement se remplit sans réseau */
function pourOrganisateur(jeu) {
  const boite = h('div', { class: 'qr-cadre' });
  compacter(M.resultat(jeu.P, jeu.partie)).then((r) => qrSvg(jeu.pub ? lienResultat(jeu.pub, r) : `RALLYE-R:${r}`, { correction: 'L' })).then((q) => boite.append(q)).catch(() => boite.append(h('p', t('QR indisponible.'))));
  const etat = h('p', { class: 'aide' });
  jeu.album.aEnvoyer().then((x) => { etat.textContent = x.length ? tn(x.length, '{n} photo encore à envoyer : gardez la page ouverte.', '{n} photos encore à envoyer : gardez la page ouverte.') : ''; });
  return h('details', { class: 'fin-bloc pour-orga', open: !jeu.direct }, h('summary', icone('qr-code', 22), t('À montrer à l’organisateur')), boite, etat);
}

function diplome(jeu, b, rang) {
  const { P, partie } = jeu;
  document.querySelector('.diplome')?.remove();
  const date = new Date(partie.fin || Date.now()).toLocaleDateString(langueActive() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  document.body.append(h('div', { class: 'diplome' }, h('div', { class: 'diplome-cadre' }, repere('fin', 90), h('p', t('Diplôme')), h('h1', t(rang)), h('p', { class: 'diplome-nom' }, partie.equipe.nom || '………………………………'), h('p', t('a terminé le rallye « {titre} »', { titre: P.titre }), P.options.points && [h('br'), t('avec {n} points sur {max}.', { n: b.total, max: b.max })]), h('div', { class: 'carton grand' }, partie.ordre.map((id, i) => h('span', { class: 'case-carton' }, partie.etapes[id]?.etat === 'faite' ? pince(i, 40) : ''))), h('p', { class: 'diplome-date' }, date))));
  document.documentElement.classList.add('imprime-diplome');
  const fin = () => { document.documentElement.classList.remove('imprime-diplome'); document.querySelector('.diplome')?.remove(); };
  addEventListener('afterprint', fin, { once: true });
  setTimeout(() => { try { window.print(); } catch { message(t('L’impression n’est pas possible ici.')); fin(); } }, 100);
}
