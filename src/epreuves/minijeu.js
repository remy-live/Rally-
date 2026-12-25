import { h, t, bouton } from './commun.js';
import { melanger, attendre } from '../noyau/dom.js';
import { note, jingle } from '../noyau/sons.js';

export const JEUX = {
  simon: { nom: 'Simon : retenir les couleurs', objectif: 6, unite: 'couleurs', min: 3, max: 15 },
  calcul: { nom: 'Calcul éclair', objectif: 10, unite: 'bonnes réponses', min: 3, max: 30, temps: 60 },
  couleurs: { nom: 'Couleurs piégées', objectif: 12, unite: 'bonnes réponses', min: 3, max: 30, temps: 45 },
  fleches: { nom: 'Flèches à l’envers', objectif: 12, unite: 'bonnes réponses', min: 3, max: 30, temps: 45 },
  points: { nom: 'Compter les points', objectif: 8, unite: 'bonnes réponses', min: 3, max: 30, temps: 45 },
  tenir: { nom: 'Tenir 7 secondes pile', objectif: 7, unite: 'secondes', min: 2, max: 30 },
};
const COULEURS = [['#d62828', 'ROUGE'], ['#1e78d6', 'BLEU'], ['#e0a100', 'JAUNE'], ['#1f9d55', 'VERT']], FLECHES = ['←', '↑', '→', '↓'];
const h4 = (n) => Math.floor(Math.random() * n);

function propositions(ok, autre) {
  const s = [ok];
  for (let g = 0; s.length < 4 && g < 60; g++) { const v = autre(); if (!s.includes(v) && v > 0) s.push(v); }
  while (s.length < 4) s.push(ok + 10 + s.length);
  return melanger(s);
}
/* Une question éclair, de plus en plus difficile */
export function question(jeu, rang) {
  if (jeu === 'couleurs') {
    const mot = h4(4), encre = Math.random() < 0.8 ? (mot + 1 + h4(3)) % 4 : mot, regle = rang < 3 || Math.random() < 0.5 ? 'encre' : 'mot';
    return { titre: regle === 'mot' ? t('La couleur écrite') : t('La couleur de l’encre'), voir: h('b', { class: 'eclair-mot', style: { color: COULEURS[encre][0] } }, t(COULEURS[mot][1])), choix: COULEURS.map(([c, n]) => ({ fond: c, nom: t(n) })), ok: regle === 'mot' ? mot : encre };
  }
  if (jeu === 'fleches') {
    const d = h4(4), inverse = rang >= 3 && Math.random() < 0.5;
    return { titre: inverse ? t('Sens INVERSE !') : t('Même sens'), alerte: inverse, voir: h('b', { class: 'eclair-fleche' }, FLECHES[d]), choix: FLECHES.map((x) => ({ texte: x, nom: x })), ok: inverse ? (d + 2) % 4 : d };
  }
  if (jeu === 'points') {
    const n = 3 + h4(Math.min(10, 4 + Math.floor(rang / 2))), pts = [];
    for (let g = 0; pts.length < n && g < 500; g++) { const p = [4 + h4(88), 4 + h4(84)]; if (pts.every((q) => Math.abs(q[0] - p[0]) > 10 || Math.abs(q[1] - p[1]) > 16)) pts.push(p); }
    const l = propositions(pts.length, () => pts.length + (h4(2) ? 1 : -1) * (1 + h4(2)));
    return { titre: t('Combien de points ?'), voir: h('div', { class: 'eclair-points' }, pts.map(([x, y]) => h('i', { style: { left: `${x}%`, top: `${y}%` } }))), choix: l.map((x) => ({ texte: String(x) })), ok: l.indexOf(pts.length) };
  }
  let a, b, op, v;
  if (rang < 4) { a = 2 + h4(9); b = 2 + h4(9); op = '+'; v = a + b; } else if (rang < 9) {
    if (h4(2)) { a = 11 + h4(30); b = 2 + h4(9); op = '−'; v = a - b; } else { a = 2 + h4(8); b = 2 + h4(8); op = '×'; v = a * b; }
  } else { a = 3 + h4(9); b = 3 + h4(9); op = '×'; v = a * b; }
  const l = propositions(v, () => v + (h4(2) ? 1 : -1) * (1 + h4(op === '×' ? 10 : 4)));
  return { titre: t('Combien ?'), voir: h('b', { class: 'eclair-mot' }, `${a} ${op} ${b}`), choix: l.map((x) => ({ texte: String(x) })), ok: l.indexOf(v) };
}

function eclair(zone, m, ctx, fin) {
  const J = JEUX[m.jeu], but = m.objectif || J.objectif, temps = (m.temps || J.temps) * 1000;
  let bons = 0, rang = 0, minuterie, debut;
  const barre = h('i'), compte = h('b'), jeu = h('div', { class: 'eclair' }), tete = h('div', { class: 'eclair-tete' }, h('div', { class: 'eclair-barre' }, barre), compte);
  const poser = () => {
    const q = question(m.jeu, rang++);
    jeu.replaceChildren(h('p', { class: ['eclair-regle', q.alerte && 'alerte'] }, q.titre), h('div', { class: 'eclair-voir' }, q.voir), h('div', { class: 'eclair-choix' }, q.choix.map((c, i) => h('button', { type: 'button', style: c.fond ? { background: c.fond } : null, 'aria-label': c.nom || null, onclick: () => {
      if (i === q.ok) { bons++; jingle('tic'); } else { jeu.classList.add('rate'); setTimeout(() => jeu.classList.remove('rate'), 180); debut -= 2000; }
      compte.textContent = `${bons}/${but}`;
      if (bons >= but) return arreter(true);
      poser();
    } }, c.texte || ''))));
  };
  const arreter = (gagne) => { clearInterval(minuterie); jeu.replaceChildren(); fin(gagne ? 1 : bons / but, `${bons}/${but}`); };
  compte.textContent = `0/${but}`;
  zone.replaceChildren(tete, jeu);
  debut = Date.now();
  minuterie = setInterval(() => { const r = 1 - (Date.now() - debut) / temps; barre.style.width = `${Math.max(0, r * 100)}%`; if (r <= 0) arreter(false); }, 100);
  poser();
  return () => clearInterval(minuterie);
}

function simon(zone, m, ctx, fin) {
  const but = m.objectif || JEUX.simon.objectif, NOTES = [262, 330, 392, 523], suite = [];
  let attend = null, coupe = false;
  const compte = h('p', { class: 'eclair-regle' }), pads = COULEURS.map(([c, n], i) => h('button', { type: 'button', class: 'pad', style: { background: c }, 'aria-label': t(n), onpointerdown: (e) => { e.preventDefault(); appui(i); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); appui(i); } } }));
  const allumer = async (i, ms) => { pads[i].classList.add('on'); note(NOTES[i], ms); await attendre(ms); pads[i].classList.remove('on'); };
  async function tour() {
    suite.push(h4(4));
    compte.textContent = t('Regardez… {n} sur {total}', { n: suite.length, total: but });
    attend = null;
    await attendre(700);
    for (const i of suite) { if (coupe) return; await allumer(i, Math.max(220, 460 - suite.length * 18)); await attendre(110); }
    compte.textContent = t('À vous !');
    attend = 0;
  }
  function appui(i) {
    if (attend === null || coupe) return;
    allumer(i, 200);
    if (suite[attend] !== i) { attend = null; return fin((suite.length - 1) / but, `${suite.length - 1}/${but}`); }
    attend++;
    if (attend === suite.length) { if (suite.length >= but) { attend = null; return fin(1, `${but}/${but}`); } tour(); }
  }
  zone.replaceChildren(compte, h('div', { class: 'simon' }, pads));
  tour();
  return () => { coupe = true; };
}

function tenir(zone, m, ctx, fin) {
  const but = m.objectif || 7;
  let t0 = null;
  const b = h('button', { type: 'button', class: 'tenir', onpointerdown: (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); t0 = performance.now(); b.classList.add('on'); jingle('tic'); }, onpointerup: lacher, onpointercancel: lacher, onkeydown: (e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); t0 = performance.now(); b.classList.add('on'); } }, onkeyup: (e) => { if (e.key === ' ') lacher(); } }, t('Appuyez et tenez'));
  function lacher() {
    if (t0 === null) return;
    const s = (performance.now() - t0) / 1000, e = Math.abs(s - but);
    t0 = null;
    b.classList.remove('on');
    fin(e <= 0.4 ? 1 : Math.max(0, 1 - (e - 0.4) / (but * 0.35)), t('{s} secondes', { s: s.toFixed(2).replace('.', ',') }));
  }
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  zone.replaceChildren(h('p', { class: 'eclair-regle' }, t('Tenez le bouton exactement {n} secondes, sans compter à voix haute.', { n: but })), b);
}

export default {
  defaut: () => ({ jeu: 'simon', objectif: 6, temps: 60, seuil: 50 }),

  jouer(zone, m, ctx) {
    const J = JEUX[m.jeu] || JEUX.simon, scene = h('div', { class: 'minijeu' });
    let couper = null;
    const lancer = () => { couper = (m.jeu === 'simon' ? simon : m.jeu === 'tenir' ? tenir : eclair)(scene, m, ctx, fin); };
    const fin = (part, bilan) => {
      couper = null;
      if (part >= 1) return ctx.juste({ part: 1, detail: bilan });
      const passe = part >= (m.seuil ?? 50) / 100;
      ctx.faux({ silencieux: true });
      scene.replaceChildren(h('p', { class: 'eclair-bilan' }, bilan), h('p', { class: 'aide' }, passe ? t('Vous pouvez vous arrêter là, ou retenter le sans-faute.') : t('Pas encore. On recommence ?')),
        bouton(t('Recommencer'), { icone: 'rotate-ccw', classe: passe ? 'secondaire' : 'grand', onclick: lancer }), passe && bouton(t('Garder ce score'), { icone: 'check', classe: 'grand', onclick: () => ctx.juste({ part, detail: bilan, sansPenalite: true }) }) || '');
    };
    scene.append(h('p', { class: 'eclair-regle' }, t(J.nom)), h('p', { class: 'aide' }, m.jeu === 'tenir' ? '' : J.temps ? t('{n} bonnes réponses en {s} secondes. Une erreur coûte 2 secondes.', { n: m.objectif || J.objectif, s: m.temps || J.temps }) : t('Refaites une suite de {n} couleurs.', { n: m.objectif || J.objectif })), bouton(t('C’est parti'), { icone: 'play', classe: 'grand', onclick: lancer }));
    zone.append(scene);
    return () => couper?.();
  },

  regler(m, o) {
    const J = JEUX[m.jeu] || JEUX.simon;
    return [
      o.choix('Le jeu', 'jeu', Object.entries(JEUX).map(([k, v]) => [k, v.nom]), { apres: () => { m.objectif = JEUX[m.jeu].objectif; m.temps = JEUX[m.jeu].temps || 60; o.refaire(); } }),
      o.nombre('Objectif', 'objectif', { min: J.min, max: J.max, unite: J.unite }),
      J.temps && o.nombre('Temps', 'temps', { min: 10, max: 300, unite: 'secondes' }),
      o.nombre('On peut s’arrêter à partir de', 'seuil', { min: 0, max: 100, unite: '% de réussite' }),
    ];
  },
  verifier: () => [],
  solution: (m) => `${JEUX[m.jeu]?.nom || 'Mini-jeu'} (${m.objectif})`,
};
