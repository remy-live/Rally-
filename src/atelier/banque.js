/* La banque d'énigmes : celles fournies avec l'appli, et les siennes. */
import { h, icone, bouton, message, dialogue, identifiant, differer } from '../noyau/dom.js';
import { lireTout, ecrire } from '../noyau/stockage.js';
import { normaliser } from '../noyau/texte.js';
import { nouvelleEtape } from '../noyau/format.js';
import { EPREUVES } from '../epreuves/catalogue.js';
import { poserEnigme, depuisEtape, lireListe } from './convertir.js';
import { GENRES } from '../../donnees/lieux.js';

let fournie = null, dessins = null;
export const banqueFournie = async () => (fournie ||= await fetch(new URL('../../donnees/banque.json', import.meta.url)).then((r) => r.json()));
export const imagesBanque = async () => (dessins ||= await fetch(new URL('../../donnees/banque-images.json', import.meta.url)).then((r) => r.json()));
const mesEnigmes = async () => (await lireTout('banque')).filter((x) => !x.supprime).sort((a, b) => (b.maj || 0) - (a.maj || 0)).map((x) => ({ ...x, moi: true }));
export async function rangerEnigmes(l) { for (const e of l) await ecrire('banque', { ...e, id: e.id && !/^b\d+$/.test(e.id) ? e.id : 'm' + identifiant(8), cat: e.cat || 'Mes énigmes', maj: Date.now() }); }
export async function rangerEtape(e) { await rangerEnigmes([depuisEtape(e)]); message('Rangée dans votre banque.', { type: 'succes' }); }

const reponse = (e) => {
  if (e.vide) return 'À compléter sur place';
  if (e.t === 'choix') return (e.b || []).map((i) => e.p[i]).join(', ');
  if (e.t === 'ordre') return e.p.join(' → ');
  if (e.t === 'estimation') return `${e.r ?? '?'} ${e.u || ''}`.trim();
  if (e.t === 'libre') return `${(e.b || []).join(' ou ')} ${e.u || ''}`.trim();
  if (e.t === 'trouver') return `${e.cibles.length} endroit${e.cibles.length > 1 ? 's' : ''} à trouver`;
  if (e.t === 'cadenas') return e.code || '';
  return EPREUVES[e.t]?.nom || '';
};
const NIVEAUX = { 1: 'Facile', 2: 'Moyen', 3: 'Difficile' };

/* Met une énigme (et son image) dans une étape */
export async function installerEnigme(A, etapeId, e) {
  const { projet } = A;
  let image = null;
  if (e.img) { const svg = (await imagesBanque())[e.img]; if (svg) image = await projet.ajouterMedia({ octets: new TextEncoder().encode(svg), type: 'image', mime: 'image/svg+xml', nom: `${e.cat} ${e.id}.svg`, l: 800, h: Math.round(800 * (e.ar || 0.75)) }); }
  if (e.image?.octets) { const { reduire } = await import('../noyau/images.js'); const r = await reduire(new Blob([e.image.octets], { type: e.image.mime }), 1400).catch(() => null); if (r) image = await projet.ajouterMedia({ octets: await r.blob.arrayBuffer(), type: 'image', mime: r.mime, nom: e.image.nom || 'image', l: r.l, h: r.h }); }
  const pi = [];
  if (e.images?.some(Boolean)) for (const x of e.images) pi.push(x ? await projet.ajouterMedia({ octets: x.octets, type: 'image', mime: x.mime, nom: x.nom || 'image' }) : null);
  const son = e.son ? await projet.ajouterMedia({ octets: e.son.octets, type: 'son', mime: e.son.mime, nom: e.son.nom || 'son' }) : null;
  projet.changer(() => {
    const x = projet.etape(etapeId), ancienne = (x.question && fournie?.find((b) => b.q === x.question)?.x) || '';
    // On change d'énigme : son explication s'en va, celle du lieu reste
    if (ancienne && x.explication.startsWith(ancienne)) x.explication = x.explication.slice(ancienne.length).trim();
    const duLieu = x.genre && x.question ? x.explication : '';
    poserEnigme(x, { ...e, pi: pi.length ? pi : undefined }, image);
    if (duLieu) x.explication = [e.x, duLieu].filter(Boolean).join('\n\n');
    if (e.sondage) { const q = x.repondre.find((m) => m.type === 'choix'); if (q) q.tousBons = true; }
    if (e.devoile) { const m = x.medias.find((y) => y.media === image); if (m) m.effet = e.devoile; }
    if (son) x.medias.push({ id: identifiant(6), type: 'son', media: son, moment: 'consigne', effet: 'aucun', debut: e.son.debut || 0, fin: e.son.fin || 0, texte: '', url: '', animation: 'coffre', auto: true });
    // Dans une classe ou un rallye public, personne ne vote
    if (projet.P.reglage !== 'fete' || projet.P.fiche.public) x.repondre.forEach((m) => { if (m.validation === 'vote') m.validation = 'honneur'; });
  });
}

export async function ouvrirBanque(A, etapeId = null) {
  const { projet } = A;
  let toutes;
  try { toutes = [...(await mesEnigmes()), ...(await banqueFournie())]; } catch { return message('La banque ne se charge pas. Vérifiez la connexion.', { type: 'erreur' }); }
  if (projet.P.reglage === 'classe' || projet.P.fiche.public) toutes = toutes.filter((e) => !e.ado);
  /* Une étape placée devant un lieu connu ouvre la banque sur les énigmes de ce lieu */
  const ici = etapeId && GENRES[projet.etape(etapeId)?.genre] ? projet.etape(etapeId).genre : '', devant = (e, g) => !!e.lieu && [g, GENRES[g]?.aussi].includes(e.lieu), ORDRE = { jouer: 0, observer: 1, aller: 2 };
  const cats = [...new Set(toutes.map((e) => e.cat))], n = Object.fromEntries(cats.map((c) => [c, toutes.filter((e) => e.cat === c).length]));
  return dialogue({
    titre: etapeId ? 'Choisir une énigme' : 'La banque d’énigmes', large: true, classe: 'banque', boutons: [],
    corps: (fermer) => {
      let cat = n['Mes énigmes'] || ici ? '' : 'Trouver un lieu', niveau = 0, lieu = ici, page = 30;
      const champ = h('input', { class: 'champ', type: 'search', placeholder: 'Chercher un mot', 'aria-label': 'Chercher dans la banque', oninput: differer(() => { if (champ.value.trim()) { cat = lieu = ''; sel.value = ou.value = ''; } page = 30; dessiner(); }, 200) });
      const sel = h('select', { class: 'champ', value: cat, 'aria-label': 'Thème', onchange: () => { cat = sel.value; if (cat && lieu && !toutes.some((e) => e.cat === cat && devant(e, lieu))) lieu = ou.value = ''; page = 30; dessiner(); } }, h('option', { value: '' }, `Tous les thèmes (${toutes.length})`), cats.map((c) => h('option', { value: c }, `${c} (${n[c]})`)));
      const niv = h('select', { class: 'champ', 'aria-label': 'Niveau', onchange: () => { niveau = +niv.value; page = 30; dessiner(); } }, h('option', { value: 0 }, 'Tous niveaux'), Object.entries(NIVEAUX).map(([k, x]) => h('option', { value: k }, x)));
      const ou = h('select', { class: 'champ', value: lieu, 'aria-label': 'Type de lieu', onchange: () => { lieu = ou.value; if (lieu && cat && !toutes.some((e) => e.cat === cat && devant(e, lieu))) cat = sel.value = ''; page = 30; dessiner(); } }, h('option', { value: '' }, 'Tous les lieux'), Object.entries(GENRES).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr')).map(([k, g]) => h('option', { value: k }, `${g.signe} ${g.nom}`)));
      const l = h('div', { class: 'enigmes' });
      const prendre = async (e) => {
        let id = etapeId;
        if (!id) { const x = nouvelleEtape(projet.P, {}); projet.changer((P) => P.etapes.push(x)); id = x.id; }
        await installerEnigme(A, id, e);
        fermer(id);
        A.ouvrirEtape(id, { epreuve: true });
        if (e.vide) message('Il reste à écrire la bonne réponse, celle que vous voyez sur place.', { duree: 5000 });
      };
      const dessiner = () => {
        const q = normaliser(champ.value), r = toutes.filter((e) => (!cat || e.cat === cat) && (!lieu || devant(e, lieu)) && (!niveau || e.n === niveau) && (!q || normaliser(`${e.q} ${(e.p || []).join(' ')} ${(e.b || []).join(' ')} ${e.x || ''} ${e.cat}`).includes(q)));
        if (lieu) r.sort((a, b) => ORDRE[a.role] - ORDRE[b.role]);
        l.replaceChildren(...(r.length ? r.slice(0, page).map((e) => h('article', h('div', h('p', { class: 'enigme-q' }, e.q), h('p', { class: 'aide' }, reponse(e)), h('p', { class: 'etiquettes' }, h('span', { class: 'pastille' }, icone(EPREUVES[e.t]?.icone || 'circle', 14), EPREUVES[e.t]?.nom || e.t), h('span', { class: 'pastille' }, NIVEAUX[e.n] || 'Moyen'), !cat && h('span', { class: 'pastille' }, e.cat), e.img && h('span', { class: 'pastille' }, icone('image', 14), 'image'))),
          h('div', { class: 'rang serre' }, e.moi && bouton('', { icone: 'trash-2', classe: 'rond petit discret', titre: 'Effacer de ma banque', onclick: async () => { await ecrire('banque', { ...e, moi: undefined, supprime: true, maj: Date.now() }); toutes = toutes.filter((x) => x !== e); dessiner(); } }), bouton('Utiliser', { classe: 'petit', onclick: () => prendre(e) })))) : [h('p', { class: 'vide' }, 'Rien ne correspond.')]), r.length > page ? bouton(`Voir la suite (${r.length - page})`, { classe: 'secondaire', onclick: () => { page += 60; dessiner(); } }) : '');
      };
      dessiner();
      return [h('div', { class: 'banque-filtres' }, champ, ou, sel, niv), h('div', { class: 'rang' }, bouton('Écrire ou coller mes énigmes', { icone: 'plus', classe: 'secondaire petit', onclick: async () => { const x = await collerEnigmes({ titre: 'Dans ma banque', ok: 'Ranger dans ma banque' }); if (x?.length) { await rangerEnigmes(x); fermer(null); ouvrirBanque(A, etapeId); } } })), l];
    },
  });
}

/* Coller une liste de questions, avec un aperçu qui se met à jour */
export function collerEnigmes({ titre = 'Coller des questions', ok = 'Ajouter' } = {}) {
  const exemple = 'En quelle année le parc a-t-il ouvert ?\n* 1887\n- 1987\n- 1787\n? Levez les yeux\n> C’est écrit sur la grille.\n\nQuel animal est sculpté sur la porte ?\n= lion';
  return dialogue({
    titre, large: true, boutons: [],
    corps: (fermer) => {
      const z = h('textarea', { class: 'champ', rows: 11, placeholder: exemple, 'aria-label': 'Les questions', oninput: () => voir() }), apercu = h('div', { class: 'apercu-liste' }), b = bouton(ok, { icone: 'check', onclick: () => fermer(lireListe(z.value)) });
      const voir = () => { const l = lireListe(z.value); b.disabled = !l.length; b.lastChild.textContent = l.length ? `${ok} (${l.length})` : ok; apercu.replaceChildren(...l.slice(0, 40).map((e) => h('p', e.vide ? icone('triangle-alert', 16) : icone('check', 16), h('span', h('b', e.q), ` ${e.t === 'choix' ? `${e.p.length} propositions, ` : ''}${e.vide ? 'réponse à compléter' : reponse(e)}`)))); };
      setTimeout(() => z.focus(), 60);
      voir();
      return h('div', { class: 'pile' }, h('details', { class: 'repli' }, h('summary', 'Comment écrire la liste ?'), h('p', { class: 'aide' }, 'Une question, puis ses réponses, une par ligne : * pour la bonne, - pour les autres. = pour une réponse à écrire, ? pour un indice, > pour l’explication. Une ligne vide entre deux questions. Deux colonnes copiées d’un tableur marchent aussi.')), z, apercu, h('div', { class: 'boite-pied' }, bouton('Essayer avec un exemple', { classe: 'secondaire', onclick: () => { z.value = exemple; voir(); } }), b));
    },
  });
}
