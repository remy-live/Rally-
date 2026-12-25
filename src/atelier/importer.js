/* Ouvrir un fichier venu d'ailleurs : un rallye, un quiz (json ou zip), un circuit d'À bicyclette, une liste de questions. */
import { h, message, dialogue, confirmer, bouton, identifiant } from '../noyau/dom.js';
import { depaqueter } from '../noyau/paquet.js';
import { nettoyer, nouvelleEtape } from '../noyau/format.js';
import { ouvrirZip } from '../noyau/zip.js';
import { ecrire } from '../noyau/stockage.js';
import { estCircuit, lireCircuit, lireQuiz } from './convertir.js';
import { installerEnigme, rangerEnigmes, collerEnigmes } from './banque.js';
import { creerProjet } from './projet.js';
import { choisirFichiers } from './medias.js';

/* Un rallye complet (parcours + médias) devient un nouveau brouillon. copie : nouveaux identifiants, pour ne pas écraser l'original */
export async function adopter({ parcours, medias }, { copie = true, titre } = {}) {
  const P = nettoyer(parcours);
  if (copie) { P.id = identifiant(10); P.publication = null; P.retire = 0; P.titre = titre || P.titre; }
  for (const m of medias) await ecrire('medias', { id: m.id, type: m.type || P.medias[m.id]?.type, mime: m.mime, nom: m.nom, donnees: m.donnees, date: Date.now() });
  return creerProjet(P);
}

/* Rend l'identifiant d'un nouveau brouillon, ou { quiz } si le fichier est un quiz */
export async function lireFichier(f) {
  const octets = new Uint8Array(await f.arrayBuffer());
  if (octets[0] === 0x52 && octets[1] === 0x4c && octets[2] === 0x59) {
    const r = await depaqueter(octets, null).catch((e) => { throw new Error(e.message === 'cle' ? 'Ce fichier est chiffré : ouvrez plutôt le lien « Copier ».' : 'Ce fichier est abîmé.'); });
    return { id: await adopter(r) };
  }
  if (octets[0] === 0x50 && octets[1] === 0x4b) {
    const l = ouvrirZip(octets), j = l.find((x) => /(^|\/)[^/]*\.json$/.test(x.nom) && !/^__MACOSX/.test(x.nom));
    if (!j) throw new Error('Ce zip ne contient pas de quiz.');
    const fichiers = new Map();
    for (const x of l) if (x !== j && !x.nom.endsWith('/')) fichiers.set(x.nom.split('/').pop(), await x.lire());
    return { quiz: lireQuiz(JSON.parse(new TextDecoder().decode(await j.lire())), fichiers) };
  }
  let j;
  try { j = JSON.parse(new TextDecoder().decode(octets)); } catch { throw new Error('Ce fichier n’est ni un rallye, ni un quiz, ni un circuit.'); }
  if (estCircuit(j)) return { id: await creerProjet(lireCircuit(j)) };
  if (j?.format === 'rallye') return { id: await adopter({ parcours: j, medias: [] }) };
  const quiz = lireQuiz(j);
  if (quiz.length) return { quiz };
  throw new Error('Ce fichier n’est ni un rallye, ni un quiz, ni un circuit.');
}

/* Depuis la liste des rallyes */
export async function importerFichierRallye(surOuverture) {
  const [f] = await choisirFichiers({ accept: '.rallye,.json,.zip,application/json,application/zip,application/octet-stream' });
  if (!f) return;
  try {
    const r = await lireFichier(f);
    if (r.id) return void surOuverture(r.id);
    const P = (await import('../noyau/format.js')).nouveauParcours('fete');
    P.titre = r.quiz.length === 1 ? r.quiz[0].titre : 'Rallye tiré d’un quiz';
    const id = await creerProjet(P);
    surOuverture(id, r.quiz);
  } catch (e) { console.warn(e); message(e.message || 'Ce fichier ne s’ouvre pas.', { type: 'erreur', duree: 6000 }); }
}

/* Dans un rallye ouvert : quel quiz, quelles questions, et où ? */
export async function placerQuiz(A, quiz) {
  const { projet } = A;
  const choix = await dialogue({
    titre: 'Quelles questions ?', large: true, boutons: [],
    corps: (fermer) => {
      const cases = [], zone = h('div', { class: 'choix-questions' }), compte = h('b');
      const maj = () => { const n = cases.filter((c) => c.checked).length; compte.textContent = `${n} question${n > 1 ? 's' : ''} choisie${n > 1 ? 's' : ''}`; };
      quiz.forEach((z, k) => {
        const l = z.enigmes.map((e) => { const c = h('input', { type: 'checkbox', checked: quiz.length === 1 && z.enigmes.length <= 15, onchange: maj }); c.enigme = e; cases.push(c); return h('label', { class: 'case' }, c, h('span', e.q || '(image)', h('small', e.t === 'choix' ? e.b.map((i) => e.p[i]).join(', ') : ''))); });
        zone.append(h('details', { open: quiz.length === 1 || k === 0 }, h('summary', h('b', z.titre), ` ${z.enigmes.length} question${z.enigmes.length > 1 ? 's' : ''}`, z.ignorees ? `, ${z.ignorees} jeu${z.ignorees > 1 ? 'x' : ''} de salle ignoré${z.ignorees > 1 ? 's' : ''}` : ''), l));
      });
      maj();
      const pris = () => cases.filter((c) => c.checked).map((c) => c.enigme);
      return h('div', { class: 'pile' }, compte, zone, h('div', { class: 'boite-pied' }, bouton('Ranger dans ma banque', { icone: 'library', classe: 'secondaire', onclick: () => fermer({ ou: 'banque', l: pris() }) }), bouton('En faire des étapes', { icone: 'plus', onclick: () => fermer({ ou: 'etapes', l: pris() }) })));
    },
  });
  if (!choix?.l.length) return;
  if (choix.ou === 'banque') {
    // Dans la banque, on garde le texte ; les images y prendraient trop de place
    await rangerEnigmes(choix.l.map(({ image, images, son, devoile, sondage, ...e }) => { void image; void images; void son; void devoile; void sondage; return { ...e, cat: quiz.length === 1 ? quiz[0].titre : 'Mes énigmes', n: 2 }; }));
    return void message(`${choix.l.length} énigmes rangées dans votre banque.`, { type: 'succes' });
  }
  await poserPlusieurs(A, choix.l);
}
/* Une liste d'énigmes : dans les étapes encore sans épreuve d'abord, puis dans de nouvelles étapes */
export async function poserPlusieurs(A, l) {
  const { projet } = A, libres = projet.P.etapes.filter((e) => !e.repondre.length && !e.question.trim());
  let dans = [];
  if (libres.length && (await confirmer(`${libres.length} étape${libres.length > 1 ? 's n’ont' : ' n’a'} pas encore d’épreuve. Les remplir d’abord ?`, { titre: 'Où les mettre ?', ok: 'Les remplir', non: 'Créer des étapes' }))) dans = libres.map((e) => e.id);
  for (const e of l) {
    let id = dans.shift();
    if (!id) { const x = nouvelleEtape(projet.P, {}); projet.changer((P) => P.etapes.push(x)); id = x.id; }
    await installerEnigme(A, id, e);
  }
  A.dessiner();
  message(`${l.length} épreuve${l.length > 1 ? 's' : ''} ajoutée${l.length > 1 ? 's' : ''}. Il reste à les placer.`, { type: 'succes' });
}
export async function collerDansRallye(A) { const l = await collerEnigmes(); if (l?.length) await poserPlusieurs(A, l); }
export async function ouvrirQuizDansRallye(A) {
  const [f] = await choisirFichiers({ accept: '.json,.zip,application/json,application/zip' });
  if (!f) return;
  try { const r = await lireFichier(f); if (r.quiz) await placerQuiz(A, r.quiz); else message('Ce fichier est un rallye entier : ouvrez-le depuis la liste des rallyes.', { duree: 5000 }); } catch (e) { message(e.message, { type: 'erreur', duree: 6000 }); }
}
