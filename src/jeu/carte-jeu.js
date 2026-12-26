/* La carte des joueurs : leur position, le tracé à suivre, le chemin parcouru, les étapes et leurs photos.
   Une seule carte par partie, qui passe d'un écran à l'autre. Le fond est la carte en ligne ; en attendant qu'elle arrive, ou sans réseau, c'est le plan du rallye.
   En répétition, le doigt et les flèches font marcher ; en vrai, le doigt déplace la carte. */
import { h, svg, icone, borner } from '../noyau/dom.js';
import { t } from '../noyau/langue.js';
import { simuler, simulation, distance, destination, cap } from '../noyau/position.js';
import { distanceTexte } from '../noyau/texte.js';
import { aDistance, longueur } from '../noyau/trace.js';
import config from '../../config.js';

const TERRE = 40075016.686, RAD = Math.PI / 180;
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / (2 * Math.PI);
const latDe = (m) => (2 * Math.atan(Math.exp(m * 2 * Math.PI)) - Math.PI / 2) / RAD;
const TOUCHES = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const BLEU = '#1e78d6';

/* depart : où regarder tant qu'on n'a pas de position. plan : { image, nord, sud, est, ouest, credit } ou rien.
   ecouter : (surPosition) => arrêt. simulee : la position se commande d'ici. */
export function carteJeu({ depart, plan, ecouter, simulee = false, surEtape, surPhoto, surEquipe, surSurprise }) {
  let ici = simulee ? simulation() || depart : null, vu = ici, regard = null, suit = !!ici; // vu : la position affichée, qui glisse d'une mesure à l'autre
  let centre = { lat: depart.lat, lon: depart.lon };
  const tour0 = TERRE * Math.cos(depart.lat * RAD);
  let L = 0, H = 0, monde = tour0 / 0.7; // largeur du monde entier, en pixels : c'est le zoom
  let marges = { bas: 0, gauche: 0 }, geste = 'bouger', aCadrer = null;
  let mouvement = null, vise = null, image = 0, avant = 0, envoi = 0, moi = false, carte = null;
  let couleur = '#8e1f74', etapes = [], reperes = [], photos = [], pins = [], equipes = [], jetons = [], surprises = [], etoiles = [], trace = null, pas = null;
  const metres = () => (TERRE * Math.cos(centre.lat * RAD)) / monde; // par pixel
  const droite = () => (geste === 'page' ? 0 : 58); // les boutons, à droite
  const milieu = () => [(L + marges.gauche) / 2, (H - marges.bas) / 2]; // de la partie visible

  /* ---------- Ce qu'on voit ---------- */
  const grille = h('div', { class: 'cj-grille' }), vraie = h('div', { class: 'cj-vraie' });
  const fond = plan ? h('img', { class: 'cj-plan', src: plan.image, alt: '', draggable: 'false' }) : null;
  const lignes = h('canvas', { class: 'cj-lignes', 'aria-hidden': 'true' }), g = lignes.getContext('2d');
  const couche = h('div', { class: 'cj-reperes' }), pointe = h('i', { class: 'cj-bord', 'aria-hidden': 'true', hidden: true });
  const marcheur = svg('0 0 60 60', '<path d="M30 3 41 22H19z" fill="#1e78d6" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="30" cy="30" r="12" fill="#1e78d6" stroke="#fff" stroke-width="4"/>', { class: 'cj-moi', 'aria-hidden': 'true' });
  const barre = h('i'), mesure = h('span'), echelle = h('div', { class: 'cj-echelle' }, barre, mesure);
  const rond = (ic, titre, onclick, classe = '') => h('button', { type: 'button', class: `cj-btn ${classe}`.trim(), 'aria-label': titre, title: titre, onclick }, icone(ic, 22));
  const revenir = rond('focus', t('Me recentrer'), () => recentrer());
  const outils = h('div', { class: 'cj-outils' }, revenir), zooms = h('div', { class: 'cj-zooms' }, rond('plus', t('Zoomer'), () => zoomer(monde * 1.7)), rond('minus', t('Dézoomer'), () => zoomer(monde / 1.7)));
  const el = h('div', { class: ['cj', simulee && 'simulee'], role: 'application', 'aria-label': simulee ? t('Carte : marchez avec le doigt ou les flèches') : t('Carte') }, grille, fond, vraie, lignes, couche, pointe, marcheur, echelle, plan?.credit && h('small', { class: 'cj-credit' }, plan.credit), zooms, outils);

  const xy = (p) => { const [mx, my] = milieu(); return [((p.lon - centre.lon) / 360) * monde + mx, (merc(centre.lat) - merc(p.lat)) * monde + my]; };
  const lieu = (x, y) => { const [mx, my] = milieu(); return { lon: centre.lon + ((x - mx) / monde) * 360, lat: latDe(merc(centre.lat) - (y - my) / monde) }; };
  const poser = (e, x, y, suite = '') => { e.style.transform = `translate(${x}px, ${y}px)${suite}`; };
  const enMonde = (l) => { const r = new Float64Array(l.length * 2); l.forEach((p, i) => { r[2 * i] = p.lon / 360; r[2 * i + 1] = -merc(p.lat); }); return r; };

  function rendre() {
    if (!L || !H) return;
    const vive = el.classList.contains('vive');
    if (carte) { carte.jumpTo({ center: [centre.lon, centre.lat], zoom: Math.log2(monde / 512), padding: { top: 0, right: 0, bottom: marges.bas, left: marges.gauche } }); if (vive) carte.redraw(); }
    if (!vive) {
      const m = metres(), p = [10, 20, 50, 100, 200, 500, 1000, 5000, 20000].find((x) => x / m > 26) || 1e5, c = p / m, [mx, my] = milieu();
      grille.style.backgroundSize = `${c}px ${c}px`;
      grille.style.backgroundPosition = `${(-(((centre.lon / 360) * monde) % c) + mx) % c}px ${((merc(centre.lat) * monde) % c + my) % c}px`;
      if (fond?.naturalWidth) { const [x, y] = xy({ lat: plan.nord, lon: plan.ouest }), [x2, y2] = xy({ lat: plan.sud, lon: plan.est }); poser(fond, x, y, ` scale(${(x2 - x) / fond.offsetWidth}, ${(y2 - y) / fond.offsetHeight})`); }
    }
    dessinerLignes();
    marcheur.style.display = vu ? '' : 'none';
    if (vu) { const [x, y] = xy(vu); marcheur.style.transform = `translate(${x - 30}px, ${y - 30}px) rotate(${regard ?? 0}deg)`; marcheur.classList.toggle('sans-cap', regard == null); }
    pointe.hidden = true;
    reperes.forEach((r, i) => {
      const [x, y] = xy(etapes[i].p);
      poser(r, x, y);
      if (!etapes[i].ici) return;
      // La prochaine étape est hors de la carte, ou cachée sous les boutons : une pointe au bord montre le chemin
      const [mx, my] = milieu(), bx = (L - marges.gauche) / 2 - 20, by = (H - marges.bas) / 2 - 20, dx = x - mx, dy = y - my, dehors = Math.max(Math.abs(dx) / bx, Math.abs(dy) / by) > 1, dessous = droite() && x > L - 88 && y > H - marges.bas - 156;
      const k = Math.max(Math.abs(dx) / (dx > 0 ? bx - droite() : bx), Math.abs(dy) / by);
      if (dehors || (dessous && k > 1)) { pointe.hidden = false; poser(pointe, mx + dx / k, my + dy / k, ` rotate(${Math.atan2(dy, dx) / RAD + 90}deg)`); }
    });
    pins.forEach((r, i) => poser(r, ...xy(photos[i].p)));
    jetons.forEach((r, i) => poser(r, ...xy(equipes[i].p)));
    etoiles.forEach((r, i) => poser(r, ...xy(surprises[i].p)));
    const m = metres(), n = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000].findLast((x) => x / m < 110) || 5;
    barre.style.width = `${n / m}px`;
    if (mesure.dataset.n !== String(n)) { mesure.dataset.n = n; mesure.textContent = distanceTexte(n); }
    revenir.classList.toggle('on', suit && !!vu);
  }
  function tracer(q, dx, dy) { g.beginPath(); for (let i = 0; i < q.length; i += 2) { const x = q[i] * monde + dx, y = q[i + 1] * monde + dy; i ? g.lineTo(x, y) : g.moveTo(x, y); } }
  function dessinerLignes() {
    const [mx, my] = milieu(), dx = mx - (centre.lon / 360) * monde, dy = my + merc(centre.lat) * monde, m = metres();
    g.setTransform(lignes.width / L, 0, 0, lignes.height / H, 0, 0);
    g.clearRect(0, 0, L, H);
    g.lineCap = g.lineJoin = 'round';
    const trait = (largeur, couleur) => { g.lineWidth = largeur; g.strokeStyle = couleur; g.stroke(); };
    if (trace) {
      tracer(trace.q, dx, dy);
      trait(11, 'rgba(255,255,255,.92)');
      trait(6, couleur);
      // Des chevrons donnent le sens de la marche
      g.beginPath();
      for (const f of trace.fleches(m * 74)) {
        const x = f.x * monde + dx, y = f.y * monde + dy;
        if (x < -20 || y < -20 || x > L + 20 || y > H + 20) continue;
        const c = Math.cos(f.a), s = Math.sin(f.a), pt = (u, v) => [x + u * c - v * s, y + u * s + v * c];
        g.moveTo(...pt(-2.6, -3.4)); g.lineTo(...pt(1.8, 0)); g.lineTo(...pt(-2.6, 3.4));
      }
      trait(1.9, '#fff');
    }
    if (pas) {
      const l = pas();
      for (const [i, s] of l.entries()) {
        if (i && l[i - 1].length && s.length) { g.setLineDash([1, 9]); tracer(enMonde([l[i - 1].at(-1), s[0]]), dx, dy); trait(4, BLEU); g.setLineDash([]); }
        const fin = i === l.length - 1 && vu && !el.classList.contains('figee') && distance(s.at(-1), vu) < 60 ? [...s, vu] : s;
        if (fin.length < 2) continue;
        tracer(enMonde(fin), dx, dy);
        trait(6.5, 'rgba(255,255,255,.9)');
        trait(3.5, BLEU);
      }
    }
    const e = etapes.find((x) => x.ici);
    if (e?.zone) { const [x, y] = xy(e.p); g.beginPath(); g.arc(x, y, e.zone / m, 0, 7); g.fillStyle = 'rgba(255,122,46,.17)'; g.fill(); g.setLineDash([7, 6]); trait(2, '#d04300'); g.setLineDash([]); }
    if (vu?.precision > 12) { const [x, y] = xy(vu); g.beginPath(); g.arc(x, y, Math.min(vu.precision / m, L * 2), 0, 7); g.fillStyle = 'rgba(30,120,214,.13)'; g.fill(); trait(1, 'rgba(30,120,214,.4)'); }
  }
  new ResizeObserver(() => {
    const premiere = !L;
    L = el.clientWidth;
    H = el.clientHeight;
    const k = Math.min(2.5, devicePixelRatio || 1);
    lignes.width = Math.round(L * k);
    lignes.height = Math.round(H * k);
    if (L && H && (premiere || aCadrer)) (aCadrer || cadrerProche)(false);
    rendre();
  }).observe(el);
  fond?.addEventListener('load', rendre);

  /* ---------- Bouger ---------- */
  const relancer = () => { if (!image) { avant = performance.now(); image = requestAnimationFrame(tour); } };
  function envoyer() { moi = true; simuler({ lat: ici.lat, lon: ici.lon, precision: 6, capGps: regard ?? 0, vitesse: 1.4 }); moi = false; }
  function tour(maintenant) {
    image = 0;
    const dt = borner((maintenant - avant) / 1000, 0, 0.25);
    avant = maintenant;
    let fin = null, encore = false;
    if (vise) {
      const k = 1 - Math.exp(-dt * 9), r = Math.log(vise.monde / monde), a = vise.centre && xy(vise.centre), [mx, my] = milieu();
      monde *= Math.exp(r * k);
      if (a) centre = { lat: centre.lat + (vise.centre.lat - centre.lat) * k, lon: centre.lon + (vise.centre.lon - centre.lon) * k };
      if (Math.abs(r) < 0.004 && (!a || Math.hypot(a[0] - mx, a[1] - my) < 0.7)) { monde = vise.monde; if (vise.centre) centre = vise.centre; vise = null; } else encore = true;
    }
    if (mouvement && !el.isConnected) mouvement = null;
    if (mouvement) {
      const { but } = mouvement, v = typeof mouvement.vitesse === 'function' ? mouvement.vitesse() : mouvement.vitesse;
      let m = v * dt;
      if (but) {
        const reste = distance(ici, but);
        if (reste > 0.5) regard = cap(ici, but);
        if (m >= reste) { ici = { lat: but.lat, lon: but.lon }; m = 0; fin = mouvement.fini; mouvement = null; }
      } else regard = mouvement.angle;
      if (m) ici = destination(ici, regard, m);
      vu = ici;
      if (!mouvement || maintenant - envoi > 100) { envoi = maintenant; envoyer(); }
      encore ||= !!mouvement;
    } else if (vu && ici && vu !== ici) {
      // Entre deux mesures, le point glisse au lieu de sauter
      const k = 1 - Math.exp(-dt * 5), [x, y] = xy(vu), [x2, y2] = xy(ici);
      if (Math.hypot(x - x2, y - y2) < 0.5) vu = ici; else { vu = { ...ici, lat: vu.lat + (ici.lat - vu.lat) * k, lon: vu.lon + (ici.lon - vu.lon) * k }; encore = true; }
    }
    if (suit && vu && !vise?.centre) centre = { lat: vu.lat, lon: vu.lon };
    rendre();
    fin?.();
    if (encore) relancer();
  }
  const marcher = (m) => { mouvement?.fini?.(); mouvement = m; if (!suit) recentrer(); relancer(); };
  function arreter() { if (!mouvement) return; mouvement.fini?.(); mouvement = null; envoyer(); }
  /* Marcher tout seul jusqu'à un point : quelques secondes, quelle que soit la distance */
  const aller = (but, ms) => new Promise((fini) => { const d = distance(ici, but); marcher({ but, vitesse: Math.max(3, ms ? d / (ms / 1000) : Math.max(allure(), d / 4)), fini }); });
  const allure = () => (borner(L, 240, 500) * metres()) / 4.5; // la largeur de l'écran en quatre secondes et demie

  const finEcoute = ecouter((p) => {
    if (moi || mouvement || !p) return;
    const premiere = !ici;
    ici = { lat: p.lat, lon: p.lon, precision: p.precision };
    if (Number.isFinite(p.capGps) && (simulee || p.vitesse > 0.6)) regard = p.capGps; else if (!simulee && !(p.vitesse > 0.3)) regard = null;
    if (premiere || !el.isConnected || distance(vu, ici) > 400) vu = ici;
    if (premiere && geste !== 'page') { suit = true; cadrerProche(true); }
    relancer();
  });

  /* ---------- Cadrer ---------- */
  const limiter = (w) => borner(w, tour0 / 60, tour0 / 0.1);
  /* Sans suivi, le point sous les doigts reste sous les doigts */
  function zoomer(w, x, y, direct) {
    w = limiter(w);
    const [mx, my] = milieu();
    if (direct) {
      vise = null;
      if (!suit && x != null) { const p = lieu(x, y); monde = w; centre = { lon: p.lon - ((x - mx) / monde) * 360, lat: latDe(merc(p.lat) + (y - my) / monde) }; } else monde = w;
      return rendre();
    }
    vise = { monde: w, centre: null };
    return relancer();
  }
  function recentrer() { if (!vu) return; suit = true; vise = { monde: borner(monde, tour0 / 2.2, tour0 / 0.35), centre: { lat: vu.lat, lon: vu.lon } }; relancer(); }
  /* Tous ces points dans la partie visible */
  function cadrer(points, anime = true) {
    const l = points.filter(Boolean);
    if (!l.length) return;
    aCadrer = null;
    if (!L || !H) { aCadrer = () => cadrer(l, false); return; }
    const la = l.map((p) => merc(p.lat)), lo = l.map((p) => p.lon / 360), fx = Math.max(...lo) - Math.min(...lo), fy = Math.max(...la) - Math.min(...la);
    const w = borner(Math.min(fx ? (L - marges.gauche - 80 - droite()) / fx : Infinity, fy ? (H - marges.bas - 96) / fy : Infinity), tour0 / 60, tour0 / 0.45), c = { lat: latDe((Math.max(...la) + Math.min(...la)) / 2), lon: ((Math.max(...lo) + Math.min(...lo)) / 2 + droite() / 2 / w) * 360 };
    suit = false;
    if (anime && el.isConnected) { vise = { monde: w, centre: c }; relancer(); } else { vise = null; monde = w; centre = c; rendre(); }
  }
  /* Autour de l'équipe : assez près pour lire les rues, assez loin pour voir l'étape si elle est proche */
  function cadrerProche(anime = true) {
    aCadrer = null;
    const e = etapes.find((x) => x.ici), l = etapes.map((x) => x.p);
    if (!vu) return cadrer(e ? [e.p] : trace ? trace.points : l.length ? l : [depart], anime);
    if (!L || !H) { aCadrer = () => cadrerProche(false); return undefined; }
    const [mx, my] = milieu(), fx = e ? Math.abs(e.p.lon - vu.lon) / 360 : 0, fy = e ? Math.abs(merc(e.p.lat) - merc(vu.lat)) : 0;
    const w = borner(Math.min(fx ? (mx - marges.gauche - 46 - (e.p.lon > vu.lon ? droite() : 0)) / fx : Infinity, fy ? (my - 44) / fy : Infinity), tour0 / 2.4, tour0 / 0.55);
    suit = true;
    if (anime && el.isConnected) { vise = { monde: w, centre: { lat: vu.lat, lon: vu.lon } }; relancer(); } else { vise = null; monde = w; centre = { lat: vu.lat, lon: vu.lon }; rendre(); }
    return undefined;
  }

  /* ---------- Les doigts ---------- */
  const doigts = new Map();
  let appui = null, pince = null;
  const xyDoigt = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const viser = ([x, y]) => { const [mx, my] = milieu(), dx = x - mx, dy = y - my, r = Math.hypot(dx, dy); if (r < 14) return void arreter(); const angle = (Math.atan2(dx, -dy) / RAD + 360) % 360, vitesse = () => borner(r / (Math.min(L - marges.gauche, H - marges.bas) / 2), 0.2, 1) * allure(); if (mouvement && !mouvement.but) Object.assign(mouvement, { angle, vitesse }); else marcher({ angle, vitesse }); };
  const deux = () => { const [a, b] = [...doigts.values()]; return { ecart: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  const glisser = (dx, dy) => { suit = false; vise = null; centre = { lon: centre.lon - (dx / monde) * 360, lat: latDe(merc(centre.lat) + dy / monde) }; };
  el.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button, a, summary, .maplibregl-ctrl')) return;
    if (geste === 'page' && e.pointerType === 'touch' && !doigts.size) { doigts.set(e.pointerId, xyDoigt(e)); return; } // un doigt fait défiler la page
    el.setPointerCapture(e.pointerId);
    doigts.set(e.pointerId, xyDoigt(e));
    if (doigts.size === 2) { clearTimeout(appui?.minuteur); appui = null; arreter(); vise = null; pince = { ...deux(), monde }; return; }
    if (doigts.size > 2 || pince) return;
    const xy0 = xyDoigt(e);
    appui = { id: e.pointerId, xy: xy0, but: lieu(...xy0), tient: false };
    // En répétition : garder le doigt posé ou le faire glisser, on marche vers lui ; un simple toucher, on y va tout seul
    if (geste === 'marche') appui.minuteur = setTimeout(() => { if (appui) { appui.tient = true; viser(appui.xy); } }, 170);
  });
  el.addEventListener('pointermove', (e) => {
    if (!doigts.has(e.pointerId)) return;
    const p = xyDoigt(e);
    doigts.set(e.pointerId, p);
    if (pince) {
      if (doigts.size !== 2) return;
      const d = deux();
      if (!suit) glisser(d.x - pince.x, d.y - pince.y);
      zoomer((monde * d.ecart) / pince.ecart, d.x, d.y, true);
      pince = { ...d, monde };
      return;
    }
    if (appui?.id !== e.pointerId) return;
    if (!appui.tient) { if (Math.hypot(p[0] - appui.xy[0], p[1] - appui.xy[1]) < 9) return; clearTimeout(appui.minuteur); appui.tient = true; }
    if (geste === 'marche') viser(p); else { glisser(p[0] - appui.xy[0], p[1] - appui.xy[1]); rendre(); }
    appui.xy = p;
  });
  const lever = (e) => {
    if (!doigts.delete(e.pointerId)) return;
    if (pince) { if (!doigts.size) pince = null; return; }
    if (appui?.id !== e.pointerId) return;
    const a = appui;
    clearTimeout(a.minuteur);
    appui = null;
    if (geste !== 'marche') return;
    if (a.tient) arreter(); else if (e.type === 'pointerup') aller(a.but);
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, lever);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { if (geste === 'page' && !e.ctrlKey) return; e.preventDefault(); zoomer(monde * Math.exp(-borner(e.deltaY, -120, 120) / 300), ...xyDoigt(e), true); }, { passive: false });

  /* ---------- Les flèches, en répétition ---------- */
  const enfoncees = new Set();
  /* Pendant le guidage plein écran, on règle le pas sur ce qui reste à faire : on veut voir la flèche tourner */
  const vitesseTouches = () => { const e = document.querySelector('dialog.guide[open]') && etapes.find((x) => x.ici); return e ? Math.max(6, distance(ici, e.p) / 5) : allure(); };
  const suivreTouches = () => {
    let x = 0, y = 0;
    enfoncees.forEach((k) => { x += TOUCHES[k][0]; y += TOUCHES[k][1]; });
    if (!x && !y) return arreter();
    return marcher({ angle: (Math.atan2(x, y) / RAD + 360) % 360, vitesse: vitesseTouches });
  };
  const lache = () => { if (enfoncees.size) { enfoncees.clear(); arreter(); } };
  const auClavier = (e) => {
    if (!TOUCHES[e.key]) return;
    if (e.type === 'keyup') { if (enfoncees.delete(e.key)) suivreTouches(); return; }
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !el.isConnected) return;
    if (e.target.closest?.('input, textarea, select, audio, video, [contenteditable], [role=slider], [role=tablist], [role=listbox]')) return;
    const d = document.querySelector('dialog[open]');
    if (d && !d.classList.contains('guide')) return;
    e.preventDefault();
    if (!enfoncees.has(e.key)) { enfoncees.add(e.key); suivreTouches(); }
  };
  if (simulee) {
    addEventListener('keydown', auClavier);
    addEventListener('keyup', auClavier);
    addEventListener('blur', lache);
    document.addEventListener('visibilitychange', lache);
    el.append(croix());
  }
  /* La croix à l'écran : on appuie, on glisse d'une flèche à l'autre sans lever le doigt */
  function croix() {
    const sens = [['chevron-up', 0, t('Marcher vers le nord')], ['chevron-right', 90, t('Marcher vers l’est')], ['chevron-down', 180, t('Marcher vers le sud')], ['chevron-left', 270, t('Marcher vers l’ouest')]];
    let id = null;
    const c = h('div', { class: 'croix', role: 'group', 'aria-label': t('Flèches pour marcher') }, sens.map(([ic, angle, nom]) => h('button', { type: 'button', 'data-angle': angle, 'aria-label': nom, onclick: (e) => { if (!e.detail) aller(destination(ici, angle, Math.max(8, vitesseTouches() / 3)), 300); } }, icone(ic, 26))));
    const allumer = (a) => c.querySelectorAll('button').forEach((b) => { const d = Math.abs(((b.dataset.angle - a + 540) % 360) - 180); b.classList.toggle('on', a != null && d < 50); });
    const suivreDoigt = (e) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      if (Math.hypot(x, y) < 10) return;
      const angle = ((Math.round((Math.atan2(x, -y) / RAD) / 45) * 45) + 360) % 360;
      allumer(angle);
      if (mouvement && !mouvement.but) mouvement.angle = angle; else marcher({ angle, vitesse: vitesseTouches });
    };
    c.addEventListener('pointerdown', (e) => { if (e.button || id != null) return; e.stopPropagation(); id = e.pointerId; c.setPointerCapture(id); suivreDoigt(e); });
    c.addEventListener('pointermove', (e) => { if (e.pointerId === id) suivreDoigt(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, (e) => { if (e.pointerId !== id) return; id = null; allumer(null); arreter(); });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    return c;
  }

  /* ---------- La carte en ligne ---------- */
  async function brancher() {
    // En économie de données, le plan emporté avec le rallye suffit
    if (navigator.connection?.saveData && plan) return;
    try {
      const { chargerCarte } = await import('../noyau/carte.js'), M = await chargerCarte();
      if (ferme) return;
      carte = new M.Map({ container: vraie, style: config.carte, center: [centre.lon, centre.lat], zoom: Math.log2(monde / 512), interactive: false, attributionControl: false, fadeDuration: 0, maxZoom: 22 });
      carte.addControl(new M.AttributionControl({ compact: true }), 'bottom-left');
      carte.on('styleimagemissing', (e) => { if (!carte.hasImage(e.id)) carte.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
      carte.on('error', (e) => console.warn('carte', e.error?.message));
      carte.on('load', () => {
        el.classList.add('vive');
        rendre();
        setTimeout(() => { const a = vraie.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }, 5000);
      });
      // Le téléphone reprend parfois la mémoire graphique en arrière-plan : le plan du rallye prend le relais
      carte.on('webglcontextlost', () => { el.classList.remove('vive'); rendre(); });
      carte.on('webglcontextrestored', () => { el.classList.add('vive'); rendre(); });
    } catch (e) { console.warn('carte', e); carte = null; if (navigator.onLine === false && !ferme) addEventListener('online', brancher, { once: true }); }
  }
  let ferme = false;
  brancher();

  return {
    el, croix, aller, arreter, cadrer, cadrerProche, outils,
    get position() { return ici; },
    /* geste : « marche » (répétition), « bouger », ou « page » (un doigt fait défiler la page). marges : ce qui couvre la carte. */
    regler(r) {
      if (r.geste) { geste = r.geste; el.dataset.geste = geste; }
      if (r.marges) { marges = { bas: 0, gauche: 0, ...r.marges }; el.style.setProperty('--bas-carte', `${marges.bas}px`); el.style.setProperty('--gauche-carte', `${marges.gauche}px`); }
      if (r.fige != null) el.classList.toggle('figee', r.fige);
      rendre();
    },
    /* etapes : { id, p, n, fait, ici, zone, muet }. photos : { id, p, url }. trace : des points. pas : () => segments.
       equipes : { id, nom, sigle, couleur, p, vieux }. surprises : { id, nom, p, secret }. */
    montrer(r) {
      couleur = getComputedStyle(document.documentElement).getPropertyValue('--trace').trim() || couleur;
      if (r.etapes) {
        etapes = r.etapes;
        reperes = etapes.map((e) => (e.toucher && surEtape ? h('button', { type: 'button', 'aria-label': e.nom || t('Étape {n}', { n: e.n }), onclick: () => surEtape(e.id) }, String(e.n)) : h('b', { 'aria-hidden': 'true' }, String(e.n))));
        reperes.forEach((x, i) => { x.className = `cj-etape${etapes[i].fait ? ' fait' : ''}${etapes[i].ici ? ' ici' : ''}${etapes[i].drapeau ? ' drapeau' : ''}`; });
      }
      if (r.photos) { photos = r.photos; pins = photos.map((x) => h('button', { type: 'button', class: 'cj-photo', 'aria-label': t('Voir la photo'), style: { backgroundImage: `url("${x.url}")` }, onclick: () => surPhoto?.(x.id) })); }
      if (r.equipes) { equipes = r.equipes; jetons = equipes.map((x) => h('button', { type: 'button', class: ['cj-equipe', x.vieux && 'vieux'], 'aria-label': x.nom, title: x.nom, style: { '--equipe': x.couleur }, onclick: () => surEquipe?.(x.id) }, x.sigle)); }
      if (r.surprises) { surprises = r.surprises; etoiles = surprises.map((x) => (x.secret ? h('b', { class: 'cj-surprise secret', 'aria-hidden': 'true' }, '?') : h('button', { type: 'button', class: 'cj-surprise', 'aria-label': x.nom, title: x.nom, onclick: () => surSurprise?.(x.id) }, icone('binoculars', 20)))); }
      if ('trace' in r) trace = r.trace?.length > 1 ? fabriquerTrace(r.trace) : null;
      if (r.pas) pas = r.pas;
      couche.replaceChildren(...etoiles, ...pins, ...reperes, ...jetons);
      rendre();
    },
    rendre,
    fermer() { ferme = true; finEcoute?.(); arreter(); cancelAnimationFrame(image); removeEventListener('keydown', auClavier); removeEventListener('keyup', auClavier); removeEventListener('blur', lache); document.removeEventListener('visibilitychange', lache); carte?.remove(); carte = null; el.remove(); },
  };

  /* Les chevrons sont calculés une fois par niveau de zoom, à des endroits qui ne bougent pas */
  function fabriquerTrace(points) {
    const total = longueur(points), memoire = new Map();
    return {
      points, q: enMonde(points),
      fleches(ecart) {
        const e = 2 ** Math.round(Math.log2(Math.max(8, ecart)));
        if (!memoire.has(e)) {
          const r = [];
          for (let d = e / 2; d < total && r.length < 400; d += e) { const x = aDistance(points, d); if (!x) break; const a = points[x.i], b = points[x.i + 1]; r.push({ x: x.point.lon / 360, y: -merc(x.point.lat), a: Math.atan2(merc(a.lat) - merc(b.lat), (b.lon - a.lon) / 360) }); }
          memoire.set(e, r);
        }
        return memoire.get(e);
      },
    };
  }
}
