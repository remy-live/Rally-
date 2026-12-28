/* Les autres rubriques de l'Atelier : quêtes, écran de fin, réglages. */
import { h, icone, bouton, menu, dialogue, confirmer, identifiant, message } from '../noyau/dom.js';
import { REGLAGES, MUSIQUES } from '../noyau/format.js';
import { dureePrevue } from '../noyau/trace.js';
import { QUETES, IDEES, chargerQuete } from '../quetes/catalogue.js';
import { EPREUVES, chargerEpreuve } from '../epreuves/catalogue.js';
import { ANIMATIONS } from '../noyau/animations.js';
import { extrait } from '../noyau/sons.js';
import { outils, carte, choisirType, rangement } from './formulaire.js';
import { choisirMedia, vignette, choisirFichiers, importerFichier } from './medias.js';
import { choixPersonnage, editerPersonnage } from './fiche.js';
import { traductionCarte } from './traduction.js';
import { poidsTexte } from '../noyau/texte.js';
import { adresseScriptOk, essayerScript, motLecture, retenirLecture } from '../services/reception.js';

/* ---------- Quêtes ---------- */
export function rubriqueQuetes(A) {
  const { projet } = A, zone = h('div', { class: 'rubrique' });
  const dessiner = () => {
    const P = projet.P;
    zone.replaceChildren(h('header', { class: 'rubrique-tete' }, h('h2', 'Quêtes et surprises'), h('p', { class: 'aide' }, 'À côté du parcours, facultatives. Leur bonus est plafonné pour que le rallye compte toujours le plus.')),
      ...P.quetes.map((q, i) => uneQuete(q.id, i)),
      h('div', { class: 'rang' }, bouton('Ajouter une quête', { icone: 'plus', onclick: ajouter }), bouton('Prendre une idée toute prête', { icone: 'lightbulb', classe: 'secondaire', onclick: idees })),
      P.quetes.length > 0 && P.options.points ? outils(projet, () => projet.P.options, { groupe: 'opt' }).nombre('Bonus des quêtes, au plus', 'plafondQuetes', { max: 500, unite: 'points' }) : '', surprises());
  };
  /* Les surprises : rien à faire, juste passer à côté */
  const surprises = () => {
    const l = projet.P.surprises;
    return h('section', { class: 'pile surprises' }, h('header', { class: 'rubrique-tete' }, h('h2', 'Surprises en passant'), h('p', { class: 'aide' }, 'Une anecdote, une photo ou un son qui s’ouvre quand une équipe passe à côté. Ni point ni obligation : c’est pour ceux qui flânent.')),
      ...l.map((s, i) => uneSurprise(s.id, i)),
      h('div', { class: 'rang' }, bouton('Ajouter une surprise', { icone: 'binoculars', classe: l.length ? 'secondaire' : '', onclick: async () => { const p = await A.placer(null, 'Où est cette surprise ?'); if (p) A.ajouterSurprise({ nom: p.nom || '', position: { lat: p.lat, lon: p.lon, rayon: 30 } }); } })));
  };
  const uneSurprise = (id, i) => {
    const s = () => projet.P.surprises.find((x) => x.id === id) || {}, ouverte = A.vue.surprise === id;
    const c = carte(`s.${id}`, 'binoculars', s().nom || `Surprise ${i + 1}`, s().position ? `à moins de ${s().position.rayon} m` : 'pas placée', () => {
      const o = outils(projet, s, { groupe: `s.${id}`, refaire: dessiner }), p = s().position;
      return [o.texte('Nom', 'nom', { max: 80, placeholder: 'Le chat de pierre' }), o.long('Ce qu’on découvre', 'texte', { lignes: 3, placeholder: 'Levez les yeux : le sculpteur a caché son chat sous la gouttière.' }), h('div', { class: 'deux-col' }, o.media('Image', 'image', { type: 'image' }), o.media('Son', 'son', { type: 'son' })), o.texte('Lien', 'lien', { max: 1000, mode: 'url', placeholder: 'https://…' }),
        o.bloc('Sa place', h('div', { class: 'rang' }, h('span', { class: `pastille ${p ? 'ok' : 'ko'}` }, icone(p ? 'map-pin' : 'map-pin-off', 16), p ? 'placée' : 'pas placée'), bouton(p ? 'Déplacer' : 'Placer sur la carte', { icone: 'map-pin-plus', classe: 'secondaire petit', onclick: async () => { const r = await A.placer(s().position, s().nom || 'Cette surprise'); if (r) { projet.changer(() => { s().position = { ...r, rayon: s().position?.rayon || 30 }; }); dessiner(); } } }))),
        p && outils(projet, () => s().position || {}, { groupe: `s.${id}.pos` }).nombre('S’ouvre à moins de', 'rayon', { min: 10, max: 200, unite: 'm', pas: 5 }), o.coche('Montrer un « ? » sur la carte des joueurs', 'visible', { aide: 'Sinon, ils tombent dessus par hasard' }),
        h('div', { class: 'rang' }, bouton('En faire une étape', { icone: 'flag', classe: 'discret petit', onclick: () => { const x = structuredClone(s()); projet.changer((P) => { P.surprises = P.surprises.filter((y) => y.id !== id); }); A.ajouterEtape({ nom: x.nom, position: x.position, photo: x.image, explication: x.texte }); } }), bouton('Enlever', { icone: 'trash-2', classe: 'discret petit', onclick: () => { projet.changer((P) => { P.surprises = P.surprises.filter((y) => y.id !== id); }); dessiner(); message('Surprise enlevée.', { action: 'Annuler', surAction: () => projet.annuler() }); } }))];
    }, { ouverte });
    if (ouverte && !c.open) c.ouvrir();
    c.dataset.surprise = id;
    return c;
  };
  const creer = async (type, champs = {}) => {
    const mod = await chargerQuete(type), q = { ...mod.defaut(), ...structuredClone(QUETES[type].depart), bonus: 5, apres: null, ...structuredClone(champs), type, id: identifiant(5) };
    if (P0().reglage !== 'fete' || P0().fiche.public) { if (q.validation === 'vote') q.validation = 'honneur'; if (q.epreuve?.validation === 'vote') q.epreuve.validation = 'honneur'; }
    projet.changer((P) => P.quetes.push(q));
    A.vue.quete = q.id;
    dessiner();
    zone.querySelector(`[data-quete="${q.id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const P0 = () => projet.P;
  const ajouter = () => dialogue({ titre: 'Quelle quête ?', large: true, boutons: [], corps: (fermer) => h('div', { class: 'types' }, h('section', h('div', Object.entries(QUETES).map(([k, q]) => h('button', { type: 'button', onclick: () => { fermer(); creer(k); } }, icone(q.icone, 26), h('span', h('b', q.nom), h('small', q.aide))))))) });
  const idees = () => dialogue({ titre: 'Des idées toutes prêtes', large: true, boutons: [], corps: (fermer) => h('div', { class: 'types' }, h('section', h('div', IDEES.map((x) => h('button', { type: 'button', onclick: () => { fermer(); const { type, ...c } = x; creer(type, c); } }, icone(QUETES[x.type].icone, 26), h('span', h('b', x.nom), h('small', x.consigne))))))) });
  const uneQuete = (id, i) => {
    const q = () => projet.quete(id) || {}, Q = QUETES[q().type], ouverte = A.vue.quete === id;
    const c = carte(`q.${id}`, Q?.icone || 'star', q().nom || Q?.nom || 'Quête', `${Q?.nom || ''} · +${q().bonus} points${q().apres ? ' · surprise' : ''}`, () => {
      const o = outils(projet, q, { groupe: `q.${id}`, refaire: dessiner, placer: A.placer }), propres = h('div', { class: 'pile' });
      chargerQuete(q().type).then((m) => propres.append(...m.regler(q(), o).flat().filter(Boolean)));
      const etapes = [['', 'Dès le départ'], ...projet.P.etapes.map((e, k) => [e.id, `Après l’étape ${k + 1}${e.nom ? ` (${e.nom})` : ''}`])];
      return [o.texte('Nom', 'nom', { max: 80 }), o.long('Consigne', 'consigne', { lignes: 2 }), propres, h('div', { class: 'deux-col une-sur-telephone' }, o.nombre('Bonus', 'bonus', { max: 200, unite: 'points' }), o.bloc('Apparaît', h('select', { class: 'champ', value: q().apres || '', onchange: (e) => projet.changer(() => { q().apres = e.target.value || null; }) }, etapes.map(([v, t]) => h('option', { value: v }, t))))),
        h('div', { class: 'rang' }, i > 0 && bouton('Monter', { icone: 'chevron-up', classe: 'discret petit', onclick: () => { projet.changer((P) => P.quetes.splice(i - 1, 0, P.quetes.splice(i, 1)[0])); dessiner(); } }), bouton('Dupliquer', { icone: 'copy', classe: 'discret petit', onclick: () => { projet.changer((P) => P.quetes.splice(i + 1, 0, { ...structuredClone(q()), id: identifiant(5) })); dessiner(); } }), bouton('Enlever', { icone: 'trash-2', classe: 'discret petit', onclick: async () => { if (await confirmer(`Enlever la quête « ${q().nom} » ?`, { ok: 'Enlever', danger: true })) { projet.changer((P) => { P.quetes = P.quetes.filter((x) => x.id !== id); }); dessiner(); } } }))];
    }, { ouverte });
    if (ouverte && !c.open) c.ouvrir();
    c.dataset.quete = id;
    return c;
  };
  dessiner();
  return zone;
}

/* ---------- Écran de fin ---------- */
const BLOCS = {
  score: ['trophy', 'Score', 'Points, titre obtenu, carton poinçonné'], texte: ['message-circle', 'Mot de la fin', 'Un texte, une image, un son ou une vidéo'], tresor: ['gift', 'Trésor', 'Un code de cadenas, ou l’endroit où il est caché'],
  explications: ['book-open', 'Réponses et explications', 'Pour chaque étape : la réponse et le fin mot de l’histoire'], promenade: ['route', 'Promenade', 'La carte du chemin parcouru, la distance et les photos là où elles ont été prises'], souvenir: ['image', 'Souvenir', 'Une image à partager, un album en PDF, un diplôme à imprimer'], defi: ['send', 'Défi', '« Fais mieux que moi », avec le score à battre'], lien: ['external-link', 'Suite', 'Un bouton vers un site ou un autre rallye'],
};
export function rubriqueFin(A) {
  const { projet } = A, zone = h('div', { class: 'rubrique' });
  const dessiner = () => {
    const F = projet.P.fin, liste = h('div', { class: 'blocs-fin' }, F.blocs.map((b, i) => unBloc(b.id, i)));
    rangement(liste, (de, vers) => { projet.changer((P) => P.fin.blocs.splice(vers, 0, P.fin.blocs.splice(de, 1)[0])); dessiner(); });
    zone.replaceChildren(h('header', { class: 'rubrique-tete' }, h('h2', 'La fin'), h('p', { class: 'aide' }, 'L’énigme finale, puis l’écran que verront les joueurs. Empilez les blocs dans l’ordre que vous voulez.')), enigme(), h('h3', 'L’écran de fin'), liste,
      h('div', { class: 'rang' }, bouton('Ajouter un bloc', { icone: 'plus', classe: 'secondaire', onclick: () => menu('Ajouter un bloc', Object.entries(BLOCS).map(([k, [ico, t, a]]) => ({ icone: ico, texte: t, aide: a, faire: () => { projet.changer((P) => P.fin.blocs.push({ id: identifiant(6), type: k })); dessiner(); } }))) }), bouton('Voir l’écran de fin', { icone: 'eye', classe: 'secondaire', onclick: () => A.tester(null, 'fin') })));
  };
  const enigme = () => {
    const F = () => projet.P.fin.enigme;
    if (!F()) return h('section', { class: 'facon vide-enigme' }, h('div', { class: 'facon-corps' }, h('p', 'Une dernière épreuve avant le trésor : le code formé par les morceaux gagnés en route, par exemple.'), bouton('Ajouter une énigme finale', { icone: 'lock', classe: 'secondaire', onclick: async () => {
      const code = projet.P.etapes.map((e) => e.recompense.morceau).join('');
      projet.changer((P) => { P.fin.enigme = { titre: 'L’énigme finale', question: 'Réunissez tout ce que vous avez trouvé en route.', points: 20, epreuve: { type: 'cadenas', code } }; });
      dessiner();
    } })));
    const o = outils(projet, F, { groupe: 'finale', refaire: dessiner }), e = F().epreuve, corps = h('div', { class: 'pile' });
    chargerEpreuve(e.type).then((m) => corps.append(...m.regler(e, outils(projet, () => F().epreuve, { groupe: 'finale.ep', refaire: dessiner, placer: A.placer })).flat().filter(Boolean))).catch(() => {});
    const code = projet.P.etapes.map((x) => x.recompense.morceau).filter(Boolean);
    return h('section', { class: 'facon' }, h('header', icone('lock', 22), h('b', 'L’énigme finale'), bouton('', { icone: 'trash-2', classe: 'rond petit discret', titre: 'Enlever l’énigme finale', onclick: () => { projet.changer((P) => { P.fin.enigme = null; }); dessiner(); } })), h('div', { class: 'facon-corps' }, o.texte('Titre', 'titre', { max: 80 }), o.long('Consigne', 'question', { lignes: 2 }),
      o.bloc('L’épreuve', h('button', { type: 'button', class: 'choix-type', onclick: async () => { const t = await choisirType({ sauf: ['lieu', 'chaud', 'cap', 'photo', 'refaire', 'legende', 'alphabet', 'dessin', 'texte'] }); if (!t) return; const m = await chargerEpreuve(t); projet.changer(() => { F().epreuve = { ...m.defaut(), type: t }; }); dessiner(); } }, icone(EPREUVES[e.type]?.icone || 'circle', 24), h('span', h('b', EPREUVES[e.type]?.nom || e.type), h('small', 'Changer')), icone('chevron-right', 20))), corps, o.nombre('Points', 'points', { max: 500, unite: 'points' }),
      code.length ? h('p', { class: 'aide' }, `Morceaux donnés par les étapes, dans l’ordre : ${code.join(' ')}`) : h('p', { class: 'aide' }, 'Aucune étape ne donne de morceau de code : ajoutez-en dans « Réussite et récompense ».')));
  };
  const unBloc = (id, i) => {
    const b = () => projet.P.fin.blocs.find((x) => x.id === id) || {}, [ico, nom, aide] = BLOCS[b().type] || ['circle', b().type, ''], o = outils(projet, b, { groupe: `fin.${id}`, refaire: dessiner }), t = b().type, reg = [];
    if (t === 'score') reg.push(h('p', { class: 'aide' }, projet.P.options.points ? aide : 'Les points sont coupés : le titre et le carton s’afficheront seuls.'));
    if (t === 'texte') reg.push(o.texte('Titre', 'titre', { max: 80 }), o.long('Texte', 'texte', { lignes: 3 }), h('div', { class: 'rang' }, o.media('Image', 'media', { type: 'image' })));
    if (t === 'tresor') reg.push(o.texte('Titre', 'titre', { max: 80, placeholder: 'Le trésor' }), o.long('Ce qu’on découvre', 'texte', { lignes: 2, placeholder: 'Le coffre est derrière le vieux four à pain.' }), h('div', { class: 'deux-col' }, o.texte('Code du cadenas', 'code', { max: 12, placeholder: '4729' }), o.choix('Animation', 'animation', Object.entries(ANIMATIONS))));
    if (t === 'explications') reg.push(o.texte('Titre', 'titre', { max: 80, placeholder: 'Les réponses' }));
    if (t === 'promenade') reg.push(o.texte('Titre', 'titre', { max: 80, placeholder: 'Votre promenade' }), h('p', { class: 'aide' }, 'Le chemin reste dans le téléphone de l’équipe, qui peut le garder en fichier GPX. Sans GPS, ce bloc ne s’affiche pas.'));
    if (t === 'souvenir') reg.push(o.texte('Titre', 'titre', { max: 80, placeholder: 'Le souvenir' }), h('p', { class: 'aide' }, 'L’image reprend la dernière photo de l’équipe, son nom et ses points. Dans un rallye public, elle prend la photo du parcours.'));
    if (t === 'defi') reg.push(o.texte('Titre', 'titre', { max: 80, placeholder: 'Fais mieux que moi' }), o.long('Texte', 'texte', { lignes: 2 }));
    if (t === 'lien') reg.push(o.texte('Titre', 'titre', { max: 80 }), o.long('Texte', 'texte', { lignes: 2 }), o.texte('Adresse', 'url', { max: 1000, placeholder: 'https://…', mode: 'url' }), o.texte('Texte du bouton', 'bouton', { max: 60, placeholder: 'Continuer' }));
    const c = carte(`fin.${id}`, ico, nom, b().titre || aide, () => [...reg, bouton('Enlever ce bloc', { icone: 'trash-2', classe: 'discret petit', onclick: () => { projet.changer((P) => { P.fin.blocs = P.fin.blocs.filter((x) => x.id !== id); }); dessiner(); } })]);
    c.classList.add('triable');
    c.querySelector('summary').prepend(h('span', { class: 'poignee', 'aria-hidden': 'true' }, icone('grip-vertical', 20)));
    return c;
  };
  dessiner();
  return zone;
}

/* ---------- Réglages ---------- */
export function rubriqueReglages(A) {
  const { projet } = A, zone = h('div', { class: 'rubrique' });
  const dessiner = () => {
    const P = () => projet.P, o = outils(projet, P, { groupe: 'P', refaire: dessiner }), O = outils(projet, () => projet.P.options, { groupe: 'opt', refaire: dessiner }), F = outils(projet, () => projet.P.fiche, { groupe: 'fiche', refaire: dessiner }), opt = P().options;
    zone.replaceChildren(...[
      h('header', { class: 'rubrique-tete' }, h('h2', 'Réglages')),
      carte('r.titre', 'flag', 'Présentation', P().titre || 'sans titre', () => [o.texte('Titre', 'titre', { max: 120, placeholder: 'Le secret du vieux moulin' }), o.texte('Sous-titre', 'sousTitre', { max: 160, placeholder: 'Rallye photo à Saint-Leu' }), o.long('Présentation', 'intro', { placeholder: 'Il était une fois…', aide: 'Le début de l’histoire et les règles, sur l’écran de départ.' }), h('div', { class: 'deux-col' }, F.texte('Durée annoncée', 'duree', { max: 30, placeholder: `environ ${dureePrevue(P())}`, aide: 'Vide : elle est calculée.' }), o.texte('Signé', 'auteur', { max: 80 })), bouton('Couverture, couleurs, photos : le Style', { icone: 'palette', classe: 'secondaire petit', onclick: () => { A.vue.section = 'style'; A.dessiner(); } })], { ouverte: true }),
      carte('r.jeu', 'users', 'Équipes et déroulé', [REGLAGES[P().reglage].nom, { nom: 'équipes', numero: 'équipes numérotées', aucune: 'sans équipe' }[opt.equipes], { impose: 'ordre imposé', libre: 'ordre libre', rotation: 'départs décalés' }[opt.ordre]].join(' · '), () => [
        o.bloc('Réglage de départ', h('div', { class: 'reglages' }, Object.entries(REGLAGES).map(([k, r]) => h('button', { type: 'button', 'aria-pressed': String(P().reglage === k), onclick: async () => { if (P().reglage === k) return; if (!(await confirmer(`Les options seront celles de « ${r.nom} » : ${r.resume} Vos étapes ne changent pas.`, { titre: `Passer en ${r.nom}`, ok: 'Changer' }))) return; projet.changer((p) => { p.reglage = k; Object.assign(p.options, structuredClone(r.options)); }); dessiner(); } }, icone(r.icone, 24), h('b', r.nom), h('small', r.resume))))),
        O.choix('Équipes', 'equipes', [['nom', 'Nom et couleur'], ['numero', 'Un numéro'], ['aucune', 'Pas d’équipe']], { apres: dessiner }), opt.equipes !== 'aucune' && O.nombre('Nombre d’équipes', 'nbEquipes', { min: 1, max: 30 }), opt.equipes !== 'aucune' && O.coche('Un rôle pour chacun, qui tourne à chaque étape', 'roles', { aide: 'Navigateur, lecteur, scribe, photographe, gardien du temps' }),
        O.choix('Ordre des étapes', 'ordre', [['impose', 'Imposé'], ['libre', 'Libre'], ['rotation', 'Départs décalés']], { aide: { rotation: 'Chaque équipe commence ailleurs et fait le tour complet : pas de bouchon.', libre: 'Les équipes choisissent sur le plan.', impose: 'De la première à la dernière.' }[opt.ordre], apres: dessiner }),
        O.coche('Compter les points', 'points', { apres: dessiner }), opt.points && O.nombre('Une erreur coûte', 'penaliteErreur', { max: 20, unite: 'points' }),
        O.choix('Les explications s’affichent', 'explications', [['apres', 'Après chaque épreuve'], ['fin', 'Seulement à la fin']]), O.texte('Heure limite', 'heureLimite', { type: 'time', aide: 'Facultatif. Un quart d’heure avant, l’appli demande de rentrer.' }),
        h('div', { class: 'bloc' }, h('span', { class: 'etiquette' }, 'Déblocage des nouvelles étapes'), ...(() => { const d = outils(projet, () => projet.P.options.deblocage, { groupe: 'opt.d' }); return [d.coche('Être sur place (GPS)', 'position'), d.coche('Scanner un QR', 'qr'), d.coche('Taper un mot', 'mot')]; })(), P().etapes.length > 0 && bouton('Appliquer à toutes les étapes', { classe: 'secondaire petit', onclick: () => { projet.changer((p) => p.etapes.forEach((e) => { e.deblocage = { ...p.options.deblocage }; })); message('Toutes les étapes sont réglées ainsi.', { type: 'succes' }); } })),
      ].filter(Boolean)),
      carte('r.orga', 'phone', 'Organisateur et retour', [opt.organisateur, opt.telephone].filter(Boolean).join(' · ') || 'téléphone, point de rendez-vous, code', () => [
        h('div', { class: 'deux-col' }, O.texte('Votre nom', 'organisateur', { max: 60 }), O.texte('Votre téléphone', 'telephone', { type: 'tel', mode: 'tel', max: 20, aide: 'Un bouton « Appeler » pour les équipes' })),
        ...(() => { const r = outils(projet, () => projet.P.options.rendezVous, { groupe: 'opt.rv', placer: A.placer }); return [r.texte('Point de rendez-vous', 'texte', { max: 200, placeholder: 'La place de l’église' }), r.position('Sa place sur le plan', 'position')]; })(),
        O.texte('Code organisateur', 'codeOrga', { mode: 'numeric', max: 4, aide: '4 chiffres. Il ouvre l’espace organisateur sur n’importe quel téléphone.' }), O.texte('Adresse pour signaler un problème', 'contact', { max: 200, mode: 'email', placeholder: 'moi@exemple.fr', aide: 'Surtout utile pour un rallye public.' })]),
      carte('r.photos', 'camera', 'Photos et direct', { organisateur: 'envoyées à l’organisateur', telephone: 'restent dans le téléphone', aucune: 'restent dans le téléphone' }[opt.photos] + (opt.direct ? ' · classement en direct' : '') + (opt.suivi ? ' · équipes sur la carte' : ''), () => [
        O.choix('Les photos des joueurs', 'photos', [['organisateur', 'Envoyées à l’organisateur'], ['telephone', 'Restent dans l’appareil']], { apres: dessiner, aide: P().reglage === 'classe' ? 'En classe, elles restent dans l’appareil.' : '' }),
        opt.photos === 'organisateur' && O.choix('Par quel chemin ?', 'envoi', [['direct', 'Le direct, sans rien régler'], ['drive', 'Mon Google Drive']], { apres: dessiner, aide: opt.envoi === 'drive' ? 'Une photo, un fichier, rangés par équipe dans votre Drive. Demande le petit script fourni (voir MISE-EN-ROUTE).' : 'Gardez le tableau de bord ouvert pendant le rallye : il reçoit les photos au fur et à mesure. Passé 3 heures, une photo non reçue est perdue.' }),
        opt.photos === 'organisateur' && opt.envoi === 'drive' && [O.texte('Adresse du script', 'urlEnvoi', { max: 300, placeholder: 'https://script.google.com/macros/s/…/exec', mode: 'url' }), O.texte('Mot de passe d’envoi', 'cleEnvoi', { max: 80, aide: 'Il part avec le rallye et ne permet que d’envoyer.' }), champLecture(O, projet), bouton('Essayer', { icone: 'cloud-check', classe: 'secondaire petit', onclick: async (e) => { const b = e.currentTarget; if (!adresseScriptOk(projet.P.options.urlEnvoi)) return message('Cette adresse n’est pas celle d’un script Google (elle finit par /exec).', { type: 'erreur' }); b.disabled = true; try { await essayerScript(projet.P.options.urlEnvoi, projet.P.options.cleEnvoi, await motLecture(projet.P.options.urlEnvoi)); message('Le script répond. Les photos iront dans votre Drive.', { type: 'succes' }); } catch (x) { message(`Le script ne répond pas comme prévu : ${x.message}`, { type: 'erreur', duree: 6000 }); } finally { b.disabled = false; } } })],
        O.coche('Classement en direct', 'direct', { aide: 'Le nom d’équipe, l’étape et les points, chiffrés. Coupé, le score se lit sur un QR à la fin.' }),
        !P().fiche.public && O.coche('Voir les équipes sur la carte', 'suivi', { aide: 'Sur votre tableau de bord, pendant le jeu. Chaque équipe choisit au départ d’accepter ou non, et peut arrêter à tout moment. Rien n’est gardé.', apres: (v) => { if (v) dialogue({ titre: 'Avant d’activer', corps: [h('p', 'La position d’une équipe est une information personnelle. Dites-le aux participants avant le jour J, et acceptez qu’une équipe refuse : elle jouera pareil.'), h('p', h('b', 'Avec des enfants ou des élèves'), ' : prévenez les familles. Au collège ou à l’école, demandez d’abord l’accord de la direction.')], boutons: [{ texte: 'Renoncer', valeur: false, classe: 'secondaire' }, { texte: 'C’est compris', valeur: true }] }).then((ok) => { if (!ok) { projet.changer((p) => { p.options.suivi = false; }); } dessiner(); }); else dessiner(); } })].flat().filter(Boolean)),
      carte('r.persos', 'user', 'Personnages', P().personnages.length ? P().personnages.map((p) => `${p.image ? '' : p.emoji} ${p.nom}`).join(', ') : 'aucun', () => { const z = h('div', { class: 'pile' }); const d = () => z.replaceChildren(h('p', { class: 'aide' }, 'Touchez un personnage pour le changer. On le place ensuite dans une étape, sous « Scénario » ou comme « Voix ».'), choixPersonnage(A, () => null, async (id) => { if (id) { await editerPersonnage(A, id); } d(); })); d(); return z; }),
      carte('r.public', 'globe', 'Rallye public', P().fiche.public ? `dans le catalogue · ${P().fiche.lieu || 'lieu à préciser'}` : 'privé : seulement avec le lien', () => [
        F.coche('Proposer ce rallye dans le catalogue public', 'public', { aide: 'N’importe qui pourra le trouver et y jouer, à toute heure, sans organisateur.', apres: (v) => { if (v) projet.changer((p) => { Object.assign(p.options, { photos: 'telephone', direct: false, suivi: false }); }); dessiner(); } }),
        P().fiche.public && [h('p', { class: 'note' }, icone('triangle-alert', 20), 'Pas d’adresse privée, pas de personne reconnaissable sans son accord, seulement des lieux ouverts à tous.'), F.texte('Lieu', 'lieu', { max: 100, placeholder: 'Chantilly (Oise)' }), F.long('En deux phrases', 'resume', { lignes: 2, max: 300 }), h('div', { class: 'deux-col' }, F.texte('Distance', 'distance', { max: 30, placeholder: '2,4 km' }), F.choix('Difficulté', 'difficulte', [['Facile', 'Facile'], ['Moyen', 'Moyen'], ['Difficile', 'Difficile']]), F.texte('Âge conseillé', 'age', { max: 40, placeholder: 'Dès 8 ans' })), F.coche('Accessible en poussette ou en fauteuil', 'poussette'), F.texte('Vérifié sur place le', 'controle', { type: 'date' })],
      ].flat().filter(Boolean)),
      traductionCarte(A),
      h('p', { class: 'aide' }, `Poids du rallye : ${poidsTexte(projet.poids())}`),
    ].filter(Boolean));
  };
  dessiner();
  return zone;
}

/* Gardé dans cet appareil, jamais dans le rallye */
function champLecture(O, projet) {
  const champ = h('input', { id: 'lecture', class: 'champ', maxlength: 80, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', onchange: () => retenirLecture(projet.P.options.urlEnvoi, champ.value.trim()) });
  motLecture(projet.P.options.urlEnvoi).then((v) => { champ.value ||= v; });
  return O.bloc('Mot de passe de lecture', champ, 'Pour voir les photos dans le tableau de bord. Il reste dans vos appareils, les joueurs ne l’ont pas.');
}

/* Musiques d'ambiance : plusieurs par moment, tirées au sort. Un fichier nommé « depart 1.mp3 » se range tout seul. */
const RANGER = [[/^(depart|accueil|lobby|intro)/, 'depart'], [/^(marche|chemin|ambiance|route)/, 'marche'], [/^(enigme|question|epreuve|suspens)/, 'enigme'], [/^(bonne|juste|reussite|bravo|gagne)/, 'bonne'], [/^(fin|podium|final)/, 'fin']];
export function musiques(A) {
  const { projet } = A, zone = h('div', { class: 'bloc' });
  const poser = (k, id) => projet.changer((P) => { (P.musiques[k] ||= []).push(id); });
  const dessiner = () => zone.replaceChildren(h('p', { class: 'aide' }, 'Facultatives, à la charge du téléphone. Plusieurs par moment : elles sont tirées au sort. Dans un rallye public, seulement des musiques dont vous avez les droits.'),
    ...Object.entries(MUSIQUES).map(([k, nom]) => h('div', { class: 'musique' }, h('b', nom), (projet.P.musiques[k] || []).map((id) => h('span', { class: 'pastille' }, h('button', { type: 'button', 'aria-label': 'Écouter', onclick: async () => extrait(await projet.adresse(id), 0, 12, { forcer: true }) }, icone('play', 14)), (projet.P.medias[id]?.nom || 'son').replace(/\.\w+$/, '').slice(0, 24), h('button', { type: 'button', 'aria-label': 'Retirer', onclick: () => { projet.changer((P) => { P.musiques[k] = P.musiques[k].filter((x) => x !== id); }); dessiner(); } }, icone('x', 14)))), bouton('', { icone: 'plus', classe: 'rond petit discret', titre: `Ajouter une musique : ${nom}`, onclick: async () => { const id = await choisirMedia(projet, 'son'); if (id) { poser(k, id); dessiner(); } } }))),
    bouton('Ajouter plusieurs fichiers', { icone: 'folder-open', classe: 'secondaire petit', titre: 'Un fichier nommé « depart 1.mp3 » se range tout seul', onclick: async () => {
      let n = 0;
      for (const f of await choisirFichiers({ accept: 'audio/*,.mp3,.m4a,.wav', multiple: true })) { const nom = f.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), r = await importerFichier(projet, f); if (r) { poser((RANGER.find(([x]) => x.test(nom)) || [0, 'marche'])[1], r.id); n++; } }
      if (n) { dessiner(); message(`${n} musique${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''}.`, { type: 'succes' }); }
    } }));
  dessiner();
  return zone;
}
