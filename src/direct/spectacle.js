/* La fin de la fête, au vidéoprojecteur : diaporama, votes, podium. */
import { h, icone, bouton, message, identifiant, attendre } from '../noyau/dom.js';
import { COULEURS_EQUIPE } from '../jeu/partie.js';
import { jingle, debloquer } from '../noyau/sons.js';
import { confettis } from '../noyau/animations.js';
import { repere } from '../noyau/dessins.js';
import { habitDe, appliquerTheme } from '../noyau/theme.js';

const couleur = (c) => COULEURS_EQUIPE[c]?.[0] || '#526268';
/* Un écran plein, commandé au clavier ou d'un appui. avancer(sens) rend false quand il n'y a plus rien */
function scene({ P, avancer, classe = '', fermer = () => {} }) {
  debloquer();
  const zone = h('div', { class: 'scene-zone' }), d = h('dialog', { class: `plein spectacle ${classe}`, 'aria-label': 'Projection' }, zone, h('div', { class: 'spectacle-barre' }, bouton('', { icone: 'chevron-left', classe: 'rond verre', titre: 'Précédent', onclick: () => avancer(-1) }), bouton('', { icone: 'chevron-right', classe: 'rond verre', titre: 'Suivant', onclick: () => avancer(1) }), bouton('', { icone: 'x', classe: 'rond verre', titre: 'Quitter', onclick: () => finir() })));
  const finir = () => { if (!d.isConnected) return; document.removeEventListener('keydown', clavier); document.fullscreenElement && document.exitFullscreen?.().catch(() => {}); d.close(); d.remove(); fermer(); };
  const clavier = (e) => { if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key) && !e.target.closest?.('button')) { e.preventDefault(); avancer(1); } else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); avancer(-1); } };
  document.addEventListener('keydown', clavier);
  d.addEventListener('cancel', (e) => { e.preventDefault(); finir(); });
  zone.addEventListener('click', (e) => { if (!e.target.closest('button')) avancer(e.clientX > innerWidth * 0.3 ? 1 : -1); });
  // Le podium prend l'habit du rallye ; sans ambiance choisie, il se joue dans le noir
  const T = P && (P.theme !== 'balise' || P.habillage?.accent) ? habitDe(P) : habitDe({ theme: 'nuit' });
  appliquerTheme(T, d);
  d.style.setProperty('--scene', T.decor || T.fond);
  document.body.append(d);
  d.showModal();
  zone.tabIndex = -1;
  zone.focus(); // sinon la barre d'espace appuie sur le premier bouton
  // La page passe en plein écran, puis la boîte est rouverte pour rester devant elle (une boîte de dialogue ne peut pas y passer seule)
  document.documentElement.requestFullscreen?.().then(() => { if (d.open) { d.close(); d.showModal(); zone.focus(); } }).catch(() => {});
  return { zone, d, finir };
}
const signature = (y) => h('p', { class: 'signature' }, h('i', { style: { background: couleur(y.c) } }), y.n);
async function images(T, ids) { return (await Promise.all(ids.map((id) => T.adresse(id)))).filter(Boolean).map((u) => h('img', { src: u, alt: '' })); }

/* ---------- Diaporama ---------- */
export function spectacleDiaporama(T) {
  const ecrans = [];
  for (const g of T.preuvesDe()) {
    const l = g.l.filter((y) => !T.D.cachees?.[`${g.cle}.${y.i}`] && (y.photos.length || y.texte));
    if (!l.length) continue;
    ecrans.push(async () => [h('div', { class: 'titre-scene' }, repere(g.o === 'e' ? T.P.etapes.findIndex((e) => e.id === g.ref) + 1 : 'fin', 130), h('h1', g.titre.replace(/^\d+\. /, '')), h('p', consigne(T, g)))]);
    for (const y of l) {
      const texte = y.rebus ? '' : y.texte;
      const vue = async (devoile) => [h('div', { class: `photos-scene n${Math.min(6, y.photos.length)}` }, await images(T, y.photos)), h('div', { class: 'bas-scene' }, texte && h('blockquote', { class: y.photos.length ? '' : 'seul' }, texte), y.rebus && h('blockquote', devoile ? y.texte : 'Quel est le mot ?'), signature(y))];
      ecrans.push(() => vue(false));
      if (y.rebus) ecrans.push(() => vue(true));
    }
  }
  if (!ecrans.length) return message('Rien à montrer pour l’instant.');
  let k = -1;
  const montrer = async (sens) => { const n = k + sens; if (n < 0) return; if (n >= ecrans.length) return s.finir(); k = n; const x = await ecrans[k](); s.zone.replaceChildren(...x.filter(Boolean)); }, s = scene({ avancer: montrer, classe: 'diapo', fermer: T.dessiner });
  return montrer(1);
}
const consigne = (T, g) => (g.o === 'q' ? T.P.quetes.find((q) => q.id === g.ref)?.consigne : T.P.etapes.find((e) => e.id === g.ref)?.question) || '';

/* ---------- Podium ---------- */
export function spectaclePodium(T) {
  const l = T.tri(), n = Math.min(3, l.length), places = h('div', { class: 'podium' }), marches = [2, 1, 3].map((r) => { const el = h('div', { class: `marche m${r}` }, h('div', { class: 'marche-equipe' }), h('div', { class: 'bloc-marche' }, h('b', r))); places.append(el); return [r, el]; }), titre = h('h1', T.P.titre || 'Le podium');
  let k = n + 1, pret = true;
  const avancer = async (sens) => {
    if (sens < 0 || !pret) return;
    if (k === 1) { if (l.length > 3 && !s.zone.querySelector('.suite')) { titre.textContent = 'Le classement'; places.remove(); s.zone.append(h('ol', { class: 'suite' }, l.map((i, j) => h('li', h('b', j + 1), h('i', { style: { background: couleur(T.equipe(i).r.c) } }), h('span', T.equipe(i).r.n), h('b', T.total(i)))))); return; } return s.finir(); }
    k--;
    pret = false;
    const i = l[k - 1], e = T.equipe(i).r, el = marches.find(([r]) => r === k)[1];
    titre.textContent = k === 1 ? 'Et les vainqueurs sont…' : k === 2 ? 'En deuxième place…' : 'En troisième place…';
    for (let j = 0; j < (k === 1 ? 7 : 3); j++) { jingle('tic'); await attendre(k === 1 ? 260 : 300); }
    el.querySelector('.marche-equipe').replaceChildren(h('i', { style: { background: couleur(e.c) } }), h('b', e.n), h('span', `${T.total(i)} points`));
    el.classList.add('montee');
    jingle(k === 1 ? 'fin' : 'recompense');
    if (k === 1) { titre.textContent = `Bravo ${e.n} !`; confettis({ nombre: 260, duree: 5200 }); }
    pret = true;
    return undefined;
  }, s = scene({ P: T.P, avancer, classe: 'scene-podium', fermer: T.dessiner });
  marches.forEach(([r, el]) => { el.hidden = r > n; });
  s.zone.append(titre, places, h('p', { class: 'aide-scene' }, 'Touchez l’écran ou appuyez sur espace'));
}

/* ---------- Vote ---------- */
const GAINS = [10, 6, 3];
export async function spectacleVote(T, g) {
  const l = g.l.filter((y) => y.photos.length || y.texte).slice(0, 12).sort(() => Math.random() - 0.5), v = { ouvert: true, voix: {}, mains: {}, titre: g.titre, l: l.map((y) => y.i) }, id = `${g.cle}.${identifiant(4)}`;
  if (l.length < 2) return message('Il faut au moins deux candidats.');
  T.D.votes[id] = v;
  T.garder();
  let etape = 0;
  const cartes = [], compte = h('b', '0'), points = () => l.map((_, i) => Object.values(v.voix).filter((c) => +c === i).length + (v.mains[i] || 0));
  const s = scene({ P: T.P, classe: 'scene-vote', avancer: (sens) => { if (sens > 0) etape ? s.finir() : reveler(); }, fermer: () => { v.ouvert = false; T.surVoix = null; T.commander('*', 'finvote', { v: id }); T.garder(); T.dessiner(); } });
  const maj = () => { compte.textContent = points().reduce((a, b) => a + b, 0); };
  T.surVoix = (x) => x === v && maj();
  for (const [i, y] of l.entries()) {
    const c = h('article', { class: 'candidat' }, h('b', { class: 'lettre' }, String.fromCharCode(65 + i)), h('div', { class: 'photos-scene' }, await images(T, y.photos.slice(0, 1))), y.texte && !y.rebus && h('blockquote', y.texte), h('div', { class: 'resultat' }), h('div', { class: 'mains' }, h('button', { type: 'button', 'aria-label': `Une main levée pour ${String.fromCharCode(65 + i)}`, onclick: (e) => { e.stopPropagation(); v.mains[i] = (v.mains[i] || 0) + 1; e.currentTarget.lastChild.textContent = v.mains[i]; maj(); } }, icone('hand', 18), h('span', '0'))));
    cartes.push(c);
  }
  s.zone.replaceChildren(h('header', h('h1', g.titre.replace(/^\d+\. /, '')), h('p', 'Votez sur vos téléphones, ou à main levée. ', compte, ' voix')), h('div', { class: `candidats n${l.length}` }, cartes), bouton('Révéler', { icone: 'trophy', classe: 'reveler', onclick: () => reveler() }));
  T.commander('*', 'vote', { v: id, x: g.titre, d: Date.now(), l: l.map((y) => ({ i: y.i, x: y.rebus ? '' : String(y.texte || '').slice(0, 80) })) });
  async function reveler() {
    if (etape) return;
    etape = 1;
    v.ouvert = false;
    s.zone.querySelector('.reveler')?.remove();
    const p = points(), max = Math.max(1, ...p), rangs = [...new Set(p.filter(Boolean))].sort((a, b) => b - a);
    for (let j = 0; j < 5; j++) { jingle('tic'); await attendre(260); }
    v.gagnants = [];
    l.forEach((y, i) => {
      const r = p[i] ? rangs.indexOf(p[i]) : -1, gain = GAINS[r] || 0;
      cartes[i].querySelector('.resultat').replaceChildren(h('i', { style: { width: `${(p[i] / max) * 100}%`, background: couleur(y.c) } }), h('b', y.n), h('span', `${p[i]} voix${gain ? ` · +${gain} points` : ''}`));
      cartes[i].classList.toggle('gagnant', r === 0);
      if (r === 0) v.gagnants.push(y.n);
      if (gain) T.donnerPoints(y.i, gain, `vote : ${g.titre}`);
    });
    v.fini = true;
    T.D.votes[g.cle] = { fini: true, gagnants: v.gagnants };
    T.garder();
    jingle('fin');
    if (v.gagnants.length) confettis({ nombre: 220, duree: 4200 });
  }
  return undefined;
}
