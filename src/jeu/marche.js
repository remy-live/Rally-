/* Se promener sur une carte sans bouger du canapé : au doigt, aux flèches du clavier ou avec la croix à l'écran.
   Le marcheur reste au centre, la carte défile dessous. Le fond est la vraie carte en ligne ; en attendant qu'elle arrive, ou sans réseau, c'est le plan du rallye. */
import { h, svg, icone, borner } from '../noyau/dom.js';
import { t } from '../noyau/langue.js';
import { simuler, simulation, suivre, distance, destination, cap } from '../noyau/position.js';
import config from '../../config.js';

const TERRE = 40075016.686, RAD = Math.PI / 180;
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / (2 * Math.PI);
const latDe = (m) => (2 * Math.atan(Math.exp(m * 2 * Math.PI)) - Math.PI / 2) / RAD;
const TOUCHES = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/* plan : { image, nord, sud, est, ouest, credit } ou rien. surPas : appelé à chaque pas. surCarte : la vraie carte est affichée. */
export function carteMarche({ depart, plan, surPas, surCarte, surPanne }) {
  let ici = simulation() || depart, regard = 0;
  let L = 0, H = 0, monde = (TERRE * Math.cos(ici.lat * RAD)) / 0.7; // largeur du monde entier, en pixels : c'est le zoom
  let mouvement = null, zoomVise = null, image = 0, avant = 0, envoi = 0, moi = false, carte = null, etapes = [], reperes = [];
  const metres = () => (TERRE * Math.cos(ici.lat * RAD)) / monde; // par pixel

  /* ---------- Ce qu'on voit ---------- */
  const grille = h('div', { class: 'marche-grille' }), vraie = h('div', { class: 'marche-vraie' });
  const fond = plan ? h('img', { class: 'marche-plan', src: plan.image, alt: '', draggable: 'false' }) : null;
  const couche = h('div', { class: 'marche-reperes', 'aria-hidden': 'true' }), zone = h('i', { class: 'marche-zone' }), fil = h('i', { class: 'marche-bord' });
  const marcheur = svg('0 0 60 60', '<path d="M30 3 41 22H19z" fill="#1e78d6" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="30" cy="30" r="12" fill="#1e78d6" stroke="#fff" stroke-width="4"/>', { class: 'marche-moi', 'aria-hidden': 'true' });
  const rond = (ic, titre, onclick) => h('button', { type: 'button', class: 'marche-btn', 'aria-label': titre, title: titre, onclick }, icone(ic, 20));
  const grand = rond('maximize', t('Agrandir la carte'), () => { const g = el.classList.toggle('grand'); grand.setAttribute('aria-pressed', String(g)); });
  const outils = h('div', { class: 'marche-outils' }, rond('plus', t('Zoomer'), () => zoomer(monde * 1.7)), rond('minus', t('Dézoomer'), () => zoomer(monde / 1.7)), grand);
  const el = h('div', { class: 'marche', role: 'application', 'aria-label': t('Carte : marchez avec le doigt ou les flèches') }, grille, fond, vraie, couche, zone, fil, marcheur, plan?.credit && h('small', { class: 'marche-credit' }, plan.credit), outils);

  const xy = (p) => [((p.lon - ici.lon) / 360) * monde + L / 2, (merc(ici.lat) - merc(p.lat)) * monde + H / 2];
  const lieu = (x, y) => ({ lon: ici.lon + ((x - L / 2) / monde) * 360, lat: latDe(merc(ici.lat) - (y - H / 2) / monde) });
  const poser = (e, x, y, suite = '') => { e.style.transform = `translate(${x}px, ${y}px)${suite}`; };
  function rendre() {
    if (!L || !H) return;
    if (el.classList.contains('vive')) carte.jumpTo({ center: [ici.lon, ici.lat], zoom: Math.log2(monde / 512) });
    else {
      const m = metres(), pas = [10, 20, 50, 100, 200, 500, 1000, 5000, 20000].find((x) => x / m > 26) || 1e5, g = pas / m;
      const [gx, gy] = [(-(((ici.lon / 360) * monde) % g) + L / 2) % g, ((merc(ici.lat) * monde) % g + H / 2) % g];
      grille.style.backgroundSize = `${g}px ${g}px`;
      grille.style.backgroundPosition = `${gx}px ${gy}px`;
      if (fond?.naturalWidth) { const [x, y] = xy({ lat: plan.nord, lon: plan.ouest }), [x2, y2] = xy({ lat: plan.sud, lon: plan.est }); poser(fond, x, y, ` scale(${(x2 - x) / fond.offsetWidth}, ${(y2 - y) / fond.offsetHeight})`); }
      carte?.jumpTo({ center: [ici.lon, ici.lat], zoom: Math.log2(monde / 512) });
    }
    marcheur.style.transform = `rotate(${regard}deg)`;
    zone.hidden = fil.hidden = true;
    reperes.forEach((r, i) => {
      const [x, y] = xy(etapes[i].p);
      poser(r, x, y);
      if (!etapes[i].ici) return;
      const d = (2 * (etapes[i].rayon || 20)) / metres(), bx = L / 2 - 20, by = H / 2 - 20, dx = x - L / 2, dy = y - H / 2, k = Math.max(Math.abs(dx) / bx, Math.abs(dy) / by);
      zone.hidden = false;
      zone.style.width = zone.style.height = `${d}px`;
      poser(zone, x - d / 2, y - d / 2);
      // La prochaine étape est hors de la carte : une pointe au bord montre le chemin
      if (k > 1) { fil.hidden = false; poser(fil, L / 2 + dx / k, H / 2 + dy / k, ` rotate(${Math.atan2(dy, dx) / RAD + 90}deg)`); }
    });
  }
  new ResizeObserver(() => { const premiere = !L; L = el.clientWidth; H = el.clientHeight; if (premiere && L) cadrer(); rendre(); }).observe(el);
  fond?.addEventListener('load', rendre);

  /* ---------- Avancer ---------- */
  const relancer = () => { if (!image) { avant = performance.now(); image = requestAnimationFrame(tour); } };
  function envoyer() { moi = true; simuler({ lat: ici.lat, lon: ici.lon, precision: 6, capGps: regard, vitesse: 1.4 }); moi = false; surPas?.(); }
  function tour(maintenant) {
    image = 0;
    const dt = borner((maintenant - avant) / 1000, 0, 0.25);
    avant = maintenant;
    if (zoomVise) { const r = Math.log(zoomVise / monde), k = 1 - Math.exp(-dt * 9); monde *= Math.exp(r * k); if (Math.abs(r) < 0.004) { monde = zoomVise; zoomVise = null; } }
    let fin = null;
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
      if (!mouvement || maintenant - envoi > 100) { envoi = maintenant; envoyer(); }
    }
    rendre();
    fin?.();
    if (mouvement || zoomVise) relancer();
  }
  const marcher = (m) => { mouvement?.fini?.(); mouvement = m; relancer(); };
  function arreter() { if (!mouvement) return; mouvement.fini?.(); mouvement = null; envoyer(); }
  /* Marcher tout seul jusqu'à un point : quelques secondes, quelle que soit la distance */
  const aller = (but, ms) => new Promise((fini) => { const d = distance(ici, but); marcher({ but, vitesse: Math.max(3, ms ? d / (ms / 1000) : Math.max(allure(), d / 4)), fini }); });
  const allure = () => (Math.max(240, L) * metres()) / 4.5; // la largeur de l'écran en quatre secondes et demie

  const suivi = suivre((p) => { if (moi || mouvement) return; ici = { lat: p.lat, lon: p.lon }; if (Number.isFinite(p.capGps)) regard = p.capGps; rendre(); surPas?.(); });

  /* ---------- Zoom ---------- */
  const limiter = (w) => borner(w, TERRE * Math.cos(ici.lat * RAD) / 60, TERRE * Math.cos(ici.lat * RAD) / 0.1);
  function zoomer(w, direct) { w = limiter(w); if (direct) { zoomVise = null; monde = w; rendre(); } else { zoomVise = w; relancer(); } }
  /* Assez près pour lire les rues, assez loin pour voir l'étape si elle est proche */
  function cadrer(anime) {
    const e = etapes.find((x) => x.ici) || etapes[0];
    if (!e || !L) return;
    const t0 = TERRE * Math.cos(ici.lat * RAD), fx = Math.abs(e.p.lon - ici.lon) / 360, fy = Math.abs(merc(e.p.lat) - merc(ici.lat));
    const w = borner(Math.min(fx ? (L / 2 - 46) / fx : Infinity, fy ? (H / 2 - 40) / fy : Infinity), t0 / 1.5, t0 / 0.55);
    if (anime) zoomer(w); else { monde = w; }
  }

  /* ---------- Le doigt ---------- */
  const doigts = new Map();
  let appui = null, pince = null;
  const xyDoigt = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const viser = ([x, y]) => { const dx = x - L / 2, dy = y - H / 2, r = Math.hypot(dx, dy); if (r < 14) return void arreter(); const angle = (Math.atan2(dx, -dy) / RAD + 360) % 360, vitesse = () => borner(r / (Math.min(L, H) / 2), 0.2, 1) * allure(); if (mouvement && !mouvement.but) Object.assign(mouvement, { angle, vitesse }); else marcher({ angle, vitesse }); };
  const ecart = () => { const [a, b] = [...doigts.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button, a, summary, .maplibregl-ctrl')) return;
    el.setPointerCapture(e.pointerId);
    doigts.set(e.pointerId, xyDoigt(e));
    if (doigts.size === 2) { clearTimeout(appui?.minuteur); appui = null; arreter(); pince = { ecart: ecart(), monde }; return; }
    if (doigts.size > 2 || pince) return;
    const xy0 = xyDoigt(e);
    appui = { id: e.pointerId, xy: xy0, but: lieu(...xy0), tient: false };
    // Garder le doigt posé ou le faire glisser : on marche vers lui. Un simple toucher : on y va tout seul.
    appui.minuteur = setTimeout(() => { if (appui) { appui.tient = true; viser(appui.xy); } }, 170);
  });
  el.addEventListener('pointermove', (e) => {
    if (!doigts.has(e.pointerId)) return;
    const p = xyDoigt(e);
    doigts.set(e.pointerId, p);
    if (pince) { if (doigts.size === 2) zoomer((pince.monde * ecart()) / pince.ecart, true); return; }
    if (appui?.id !== e.pointerId) return;
    if (!appui.tient && Math.hypot(p[0] - appui.xy[0], p[1] - appui.xy[1]) > 9) { clearTimeout(appui.minuteur); appui.tient = true; }
    appui.xy = p;
    if (appui.tient) viser(p);
  });
  const lever = (e) => {
    if (!doigts.delete(e.pointerId)) return;
    if (pince) { if (!doigts.size) pince = null; return; }
    if (appui?.id !== e.pointerId) return;
    const a = appui;
    clearTimeout(a.minuteur);
    appui = null;
    if (a.tient) arreter(); else if (e.type === 'pointerup') aller(a.but);
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, lever);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { e.preventDefault(); zoomer(limiter(monde * Math.exp(-borner(e.deltaY, -120, 120) / 300)), true); }, { passive: false });

  /* ---------- Les flèches ---------- */
  const enfoncees = new Set();
  const suivreTouches = () => {
    let x = 0, y = 0;
    enfoncees.forEach((k) => { x += TOUCHES[k][0]; y += TOUCHES[k][1]; });
    if (!x && !y) return arreter();
    marcher({ angle: (Math.atan2(x, y) / RAD + 360) % 360, vitesse: vitesseTouches });
  };
  /* Pendant le guidage plein écran, on règle le pas sur ce qui reste à faire : on veut voir la flèche tourner */
  const vitesseTouches = () => { const e = document.querySelector('dialog.guide[open]') && etapes.find((x) => x.ici); return e ? Math.max(6, distance(ici, e.p) / 5) : allure(); };
  const lache = () => { if (enfoncees.size) { enfoncees.clear(); arreter(); } };
  const auClavier = (e) => {
    if (!TOUCHES[e.key]) return;
    if (e.type === 'keyup') { if (enfoncees.delete(e.key)) suivreTouches(); return; }
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !el.isConnected || !el.offsetParent) return;
    if (e.target.closest?.('input, textarea, select, audio, video, [contenteditable], [role=slider], [role=tablist], [role=listbox]')) return;
    const d = document.querySelector('dialog[open]');
    if (d && !d.classList.contains('guide')) return;
    e.preventDefault();
    if (!enfoncees.has(e.key)) { enfoncees.add(e.key); suivreTouches(); }
  };
  addEventListener('keydown', auClavier);
  addEventListener('keyup', auClavier);
  addEventListener('blur', lache);
  document.addEventListener('visibilitychange', lache);

  /* La croix à l'écran : on appuie, on glisse d'une flèche à l'autre sans lever le doigt */
  function croix() {
    const sens = [['chevron-up', 0, t('Marcher vers le nord')], ['chevron-right', 90, t('Marcher vers l’est')], ['chevron-down', 180, t('Marcher vers le sud')], ['chevron-left', 270, t('Marcher vers l’ouest')]];
    let id = null;
    const c = h('div', { class: 'croix', role: 'group', 'aria-label': t('Flèches pour marcher') }, sens.map(([ic, angle, nom]) => h('button', { type: 'button', 'data-angle': angle, 'aria-label': nom, onclick: (e) => { if (!e.detail) { const v = vitesseTouches(); aller(destination(ici, angle, Math.max(8, v / 3)), 300); } } }, icone(ic, 26))));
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
  el.append(croix());

  /* ---------- La vraie carte ---------- */
  async function brancher() {
    try {
      const { chargerCarte } = await import('../noyau/carte.js'), M = await chargerCarte();
      carte = new M.Map({ container: vraie, style: config.carte, center: [ici.lon, ici.lat], zoom: Math.log2(monde / 512), interactive: false, attributionControl: false, fadeDuration: 0, maxZoom: 22 });
      carte.addControl(new M.AttributionControl({ compact: true }), 'bottom-left');
      carte.on('styleimagemissing', (e) => { if (!carte.hasImage(e.id)) carte.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
      const attente = setTimeout(() => surPanne?.(), 12000);
      carte.on('error', (e) => { if (!carte.isStyleLoaded() && !el.classList.contains('vive')) { clearTimeout(attente); surPanne?.(); } console.warn('carte', e.error?.message); });
      carte.on('load', () => {
        clearTimeout(attente);
        el.classList.add('vive');
        rendre();
        surCarte?.();
        setTimeout(() => { const a = vraie.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }, 5000);
      });
      // Le téléphone reprend parfois la mémoire graphique en arrière-plan : le plan du rallye prend le relais
      carte.on('webglcontextlost', () => { el.classList.remove('vive'); rendre(); });
      carte.on('webglcontextrestored', () => { el.classList.add('vive'); rendre(); });
    } catch (e) { console.warn('carte', e); carte = null; surPanne?.(); }
  }
  brancher();

  return {
    el, croix, aller, arreter, suivi,
    /* liste : { id, p, rayon, n, fait, ici } */
    montrer(liste) {
      const change = liste.find((x) => x.ici)?.id !== etapes.find((x) => x.ici)?.id;
      etapes = liste;
      reperes = liste.map((e) => h('b', { class: `marche-etape${e.fait ? ' fait' : ''}${e.ici ? ' ici' : ''}` }, String(e.n)));
      couche.replaceChildren(...reperes);
      if (change) cadrer(true);
      rendre();
    },
  };
}
