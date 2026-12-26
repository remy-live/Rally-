/* « Proposer un rallye » : un point de départ, une durée, un public, et l'Atelier compose une promenade d'étape en étape. Tout reste modifiable après. */
import { h, icone, bouton, message, dialogue } from '../noyau/dom.js';
import { distance, dernierePosition } from '../noyau/position.js';
import { distanceTexte, dureeTexte } from '../noyau/texte.js';
import { longueur } from '../noyau/trace.js';
import { nouvelleSurprise } from '../noyau/format.js';
import { chargerCarte } from '../noyau/carte.js';
import { autour } from '../services/osm.js';
import { cheminsEntre } from '../services/chemins.js';
import { situer, resume } from '../services/lieux.js';
import { GENRES } from '../../donnees/lieux.js';
import { creerCarte, champRecherche, maPosition } from './carte.js';
import { banqueFournie } from './banque.js';
import { PUBLICS, DUREES, STYLES, mesureDe, rayonDe, choisir, attribuer, fabriquerRallye, enPassant } from './composer.js';

const chiffre = (e) => (e ? { choix: 'Question', libre: 'Question', ordre: 'À ranger', photo: 'Photo', dessin: 'Dessin', texte: 'À écrire', estimation: 'Estimation', cadenas: 'Code' }[e.t] || 'Épreuve' : 'À inventer');

/* centre : où ouvrir la carte. Rend le parcours prêt à enregistrer, ou null. */
export function proposerRallye({ centre = dernierePosition() } = {}) {
  let carte = null, L = null, repere = null, marques = [], fini = false, tour = 0;
  const V = { depart: null, duree: 60, publicVise: 'famille', style: 'melange', graine: 1 + Math.floor(Math.random() * 9999), lieux: null, choisis: [], chemins: null, idees: [], exclus: [], secours: false, sansCarte: false, vues: new Set() };
  const promesse = dialogue({
    titre: 'Proposer un rallye', large: true, classe: 'proposer', boutons: [],
    corps: (fermer) => {
      const fond = h('div', { class: 'carte-fond' }), zone = h('div', { class: 'proposer-carte' }, fond), panneau = h('div', { class: 'proposer-panneau' });
      const segments = (nom, k, options) => h('div', { class: 'bloc' }, h('span', { class: 'etiquette' }, nom), h('div', { class: 'segments', role: 'radiogroup', 'aria-label': nom }, options.map(([v, x]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(V[k] === v), onclick: (e) => { V[k] = v; [...e.currentTarget.parentNode.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } }, x))));

      /* ---------- 1. Les réglages ---------- */
      const reglages = () => {
        V.choisis = [];
        tracer();
        const b = bouton('Proposer un parcours', { icone: 'wand-sparkles', classe: 'grand', onclick: () => calculer() });
        panneau.replaceChildren(h('p', { class: ['proposer-depart', !V.depart && 'manque'] }, icone('map-pin', 20), h('span', V.depart ? V.sansCarte ? 'Départ choisi. Cherchez ailleurs pour le changer.' : 'Départ choisi. Touchez la carte pour le déplacer.' : V.sansCarte ? 'D’abord le départ : cherchez une commune.' : 'D’abord le départ : cherchez une commune, ou touchez la carte.')),
          segments('Durée', 'duree', DUREES.map((d) => [d, d < 60 ? `${d} min` : `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60}` : ''}`])), segments('Pour qui ?', 'publicVise', Object.entries(PUBLICS).map(([k, p]) => [k, p.nom])), segments('Quel genre ?', 'style', Object.entries(STYLES).map(([k, s]) => [k, s.nom])), h('div', { class: 'proposer-pied' }, b));
        b.disabled = !V.depart;
      };

      /* ---------- 2. Le calcul ---------- */
      async function calculer({ fixes = [], relire = false } = {}) {
        const moi = ++tour, { nombre, longueur: cible } = mesureDe(V.duree, V.publicVise), rayon = rayonDe(cible), etat = h('p', 'Je cherche les lieux à voir…'), dire = (x) => { etat.textContent = x; };
        panneau.replaceChildren(h('div', { class: 'proposer-attente' }, h('div', { class: 'chargement' }), etat, h('button', { type: 'button', class: 'lien', onclick: () => { tour++; reglages(); } }, 'Arrêter')));
        carte?.easeTo({ center: [V.depart.lon, V.depart.lat], zoom: Math.max(14.2, Math.min(15.5, carte.getZoom())) });
        try {
          if (relire || !V.lieux || V.lieux.rayon < rayon || distance(V.lieux.centre, V.depart) > 60) {
            const lent = setTimeout(() => moi === tour && dire('Le service est chargé, je patiente encore un peu…'), 7000);
            const r = await autour(V.depart, rayon, carte).finally(() => clearTimeout(lent));
            if (moi !== tour || fini) return;
            V.lieux = { l: r.lieux, rayon, centre: V.depart };
            V.secours = r.secours;
          }
          dire('Je dessine une boucle…');
          const banque = await banqueFournie(), base = { depart: V.depart, lieux: V.lieux.l, nombre, longueur: cible, graine: V.graine, exclus: V.exclus, petits: V.publicVise === 'petits' };
          const relier = async (l) => { const c = await cheminsEntre([V.depart, ...l, V.depart], { tolerance: 80 }).catch((e) => { console.warn(e); return null; }); return { l, c, m: c ? longueur(c.flat()) : 0 }; };
          let r = await relier(choisir({ ...base, fixes }));
          if (moi !== tour || fini) return;
          if (r.l.length < 3) {
            V.lieux = null;
            // Le service en panne n'est pas la faute du lieu : on le dit, et on propose de recommencer
            if (V.secours) return void panneau.replaceChildren(h('p', { class: 'note' }, icone('wifi-off', 20), 'Le service qui connaît les lieux ne répond pas pour l’instant. Il est souvent débordé quelques minutes, puis il revient.'), h('div', { class: 'rang' }, bouton('Réessayer', { icone: 'refresh-cw', onclick: () => calculer({ relire: true }) }), bouton('Changer', { classe: 'secondaire', onclick: reglages })));
            panneau.replaceChildren(h('p', { class: 'note' }, icone('map-pin-off', 20), r.l.length ? 'Trop peu de lieux connus autour de ce point pour en faire un rallye.' : 'Aucun lieu connu autour de ce point.'), h('p', { class: 'aide' }, 'Partez plutôt du centre d’un bourg, ou choisissez une durée plus longue. Dans un endroit isolé, le mieux reste « Sur le terrain » : marchez, photographiez, et chaque photo devient une étape.'), bouton('Changer', { icone: 'chevron-left', classe: 'secondaire', onclick: reglages }));
            return;
          }
          // Les rues sont plus tordues, ou plus droites, que prévu : on recommence une fois avec le vrai détour
          const droit = longueur([V.depart, ...r.l, V.depart]), detour = r.m / Math.max(1, droit), ecart = r.m / cible;
          if (r.m && !fixes.length && (ecart > 1.22 || ecart < 0.75)) { const s = await relier(choisir({ ...base, detour })); if (moi !== tour || fini) return; if (s.m && Math.abs(s.m - cible) < Math.abs(r.m - cible)) r = s; }
          // Remplacer une étape ne touche pas aux questions des autres ; « Un autre » évite celles qu'on vient de voir
          const tenues = new Map(fixes.length ? V.choisis.map((x, i) => [x.id, V.idees[i]]) : []);
          Object.assign(V, { choisis: r.l, chemins: r.c, idees: attribuer(r.l, banque, { ...V, evites: V.vues, tenues }) });
          V.idees.forEach((i) => [i.aller, i.jouer].forEach((e) => e && V.vues.add(e.q)));
          resultat(nombre);
        } catch (e) {
          console.error(e);
          if (moi !== tour || fini) return;
          panneau.replaceChildren(h('p', { class: 'note' }, icone('wifi-off', 20), 'La recherche n’a pas abouti. Vérifiez la connexion, puis réessayez.'), h('div', { class: 'rang' }, bouton('Réessayer', { icone: 'refresh-cw', onclick: () => calculer() }), bouton('Changer', { classe: 'secondaire', onclick: reglages })));
        }
      }

      /* ---------- 3. Le résultat ---------- */
      function resultat(voulu) {
        tracer();
        const m = V.chemins ? longueur(V.chemins.flat()) : longueur([V.depart, ...V.choisis, V.depart]) * 1.3, minutes = Math.round(m / (67 * PUBLICS[V.publicVise].allure) + V.choisis.length * 4);
        const changer = (x) => { V.exclus.push(x.id); V.graine++; calculer({ fixes: V.choisis.filter((y) => y !== x) }); };
        const garder = bouton('Garder ce parcours', { icone: 'check', classe: 'grand', onclick: async () => { garder.disabled = true; garder.lastChild.textContent = 'Je prépare les étapes…'; try { fermer(await fabriquer()); } catch (e) { console.error(e); garder.disabled = false; garder.lastChild.textContent = 'Garder ce parcours'; message('Ça n’a pas marché. Réessayez.', { type: 'erreur' }); } } });
        panneau.replaceChildren(...[
          h('p', { class: 'proposer-total' }, h('b', `${V.choisis.length} étapes`), h('span', distanceTexte(m)), h('span', `environ ${dureeTexte(Math.round(minutes / 5) * 300000).replace(/ 00$/, '')}`)),
          V.choisis.length < voulu && !V.secours && h('p', { class: 'aide' }, 'Il n’y a pas plus de lieux connus par ici. Vous pourrez en ajouter sur place.'),
          V.secours && h('p', { class: 'aide' }, 'L’annuaire détaillé des lieux ne répond pas : je me suis servi de la carte et de Wikipédia. Il en manque sûrement, et certains n’existent peut-être plus. ', h('button', { type: 'button', class: 'lien', onclick: () => { V.exclus = []; calculer({ relire: true }); } }, 'Réessayer')),
          !V.chemins && h('p', { class: 'aide' }, 'Le service d’itinéraires ne répond pas : la distance est estimée, et il n’y aura pas de tracé.'),
          h('ol', { class: 'proposer-liste' }, V.choisis.map((x, i) => { const j = V.idees[i]?.jouer; return h('li', h('span', { class: 'proposer-signe', 'aria-hidden': 'true' }, GENRES[x.genre].signe), h('span', h('b', x.nom || GENRES[x.genre].nom), h('small', `${chiffre(j)}${j ? ` · ${j.q}` : ''}`)), bouton('', { icone: 'refresh-cw', classe: 'rond petit discret', titre: `Remplacer ${x.nom || GENRES[x.genre].nom}`, onclick: () => changer(x) })); })),
          h('div', { class: 'proposer-pied' }, garder, h('div', { class: 'rang centre' }, bouton('Un autre', { icone: 'shuffle', classe: 'secondaire', onclick: () => { V.graine++; V.exclus = []; calculer(); } }), bouton('Réglages', { icone: 'settings', classe: 'secondaire', onclick: () => { tour++; reglages(); } })))].filter(Boolean));
        panneau.scrollTop = 0;
        cadrer();
      }

      /* ---------- La carte ---------- */
      const ligne = () => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: V.choisis.length ? (V.chemins ? V.chemins.flat() : [V.depart, ...V.choisis, V.depart]).map((p) => [p.lon, p.lat]) : [] } });
      const couche = () => { const s = carte.getSource('propose'); if (s) return s.setData(ligne()); try { carte.addSource('propose', { type: 'geojson', data: ligne() }); for (const [id, c, w] of [['propose-bord', '#fff', 9], ['propose', '#8e1f74', 5]]) carte.addLayer({ id, type: 'line', source: 'propose', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': w } }); } catch { /* le style n'est pas prêt, « style.load » repassera */ } return undefined; };
      function tracer() {
        if (!carte) return;
        marques.forEach((x) => x.remove());
        marques = V.choisis.map((x, i) => new L.Marker({ element: h('span', { class: 'repere-etape petit', title: x.nom || GENRES[x.genre].nom }, i + 1) }).setLngLat([x.lon, x.lat]).addTo(carte));
        repere?.remove();
        repere = V.depart && new L.Marker({ element: h('span', { class: 'proposer-drapeau', title: 'Départ' }, icone('flag', 20)), anchor: 'bottom' }).setLngLat([V.depart.lon, V.depart.lat]).addTo(carte);
        couche();
      }
      const cadrer = () => { const p = V.chemins ? V.chemins.flat() : [V.depart, ...V.choisis], lo = p.map((x) => x.lon), la = p.map((x) => x.lat); carte?.resize(); carte?.fitBounds([[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]], { padding: { top: 78, bottom: 24, left: 34, right: 34 }, maxZoom: 17, duration: 500 }); };
      const partir = (p) => { tour++; Object.assign(V, { depart: { lat: p.lat, lon: p.lon }, exclus: [] }); reglages(); };
      (async () => {
        L = await chargerCarte();
        if (fini) return;
        carte = await creerCarte(fond, centre ? { bounds: undefined, center: [centre.lon, centre.lat], zoom: 14 } : {});
        if (fini) return void carte.remove();
        carte.on('style.load', couche);
        carte.on('click', (e) => { if (carte.getZoom() < 10) return void carte.easeTo({ center: e.lngLat, zoom: Math.max(12, carte.getZoom() + 3) }); return void partir({ lat: e.lngLat.lat, lon: e.lngLat.lng }); });
        const moi = bouton('', { icone: 'focus', classe: 'rond secondaire', titre: 'Partir d’où je suis', onclick: async (e) => { const f = await maPosition(carte, e.currentTarget); if (f && !fini) partir(f); } });
        zone.append(h('div', { class: 'carte-haut' }, champRecherche(carte, partir), moi));
        tracer();
      })().catch((e) => {
        // Vieil ordinateur sans carte graphique, ou carte bloquée : la recherche et le calcul marchent quand même
        console.warn(e);
        if (fini) return;
        carte = null; V.sansCarte = true; if (!V.depart) reglages();
        const sans = { getCenter: () => ({ lat: centre?.lat ?? 46.6, lng: centre?.lon ?? 2.5 }), flyTo() {}, fitBounds() {} };
        zone.replaceChildren(h('div', { class: 'carte-haut' }, champRecherche(sans, partir), bouton('', { icone: 'focus', classe: 'rond secondaire', titre: 'Partir d’où je suis', onclick: async (ev) => { const f = await maPosition(sans, ev.currentTarget); if (f && !fini) partir(f); } })), h('p', { class: 'vide' }, h('br'), 'La carte ne s’affiche pas sur cet appareil. Cherchez une commune : la proposition marche quand même.'));
      });
      reglages();
      return h('div', { class: 'proposer-corps' }, zone, panneau);
    },
  });
  promesse.then(() => { fini = true; carte?.remove(); });

  /* Le parcours, avec les explications de Wikipédia quand le lieu a son article, et quelques surprises en chemin */
  async function fabriquer() {
    const [ou, banque] = await Promise.all([situer(V.depart).catch(() => null), banqueFournie()]);
    const P = fabriquerRallye({ ...V, lieux: V.choisis, banque, ville: ou?.ville || '', rue: ou?.nom || ou?.rue || '' });
    const passants = enPassant(V.lieux.l, V.choisis, V.chemins?.flat());
    const lire = (x) => (x.wiki ? resume(x.wiki).catch(() => null) : null);
    const [articles, autres] = await Promise.all([Promise.all(V.choisis.map(lire)), Promise.all(passants.map(lire))]);
    articles.forEach((a, i) => { if (!a) return; const e = P.etapes[i]; e.explication = [e.explication, `${court(a.texte, 420)} (Wikipédia)`].filter(Boolean).join('\n\n'); e.note += `\n\nL’explication vient de l’article ${a.url} : relisez-la, et réécrivez-la avec vos mots.`; });
    autres.forEach((a, i) => { const x = passants[i]; if (a) P.surprises.push(nouvelleSurprise({ nom: x.nom || GENRES[x.genre].nom, texte: `${court(a.texte, 320)} (Wikipédia)`, lien: a.url, position: { lat: x.lat, lon: x.lon, rayon: Math.max(30, GENRES[x.genre].rayon) } })); });
    return P;
  }
  return promesse;
}
/* Des phrases entières, sans dépasser */
function court(t, max) { const p = t.replace(/\s*\([^()]*\)/g, (m) => (m.length > 40 ? '' : m)).match(/[^.!?]+(?:\.(?=\d)[^.!?]+)*[.!?]+(?:\s|$)|.+$/g) || [t]; let r = ''; for (const x of p) { if (r && (r + x).length > max) break; r += x; } return r.trim(); }
