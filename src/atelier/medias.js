/* Ajouter et retoucher images, sons, voix et vidéos dans l'Atelier. */
import { h, icone, bouton, message, dialogue, menu, borner } from '../noyau/dom.js';
import { reduire, lireExif } from '../noyau/images.js';
import { prendrePhoto } from '../noyau/camera.js';
import { analyser, couperMp3, enregistrer } from '../noyau/son-outils.js';
import { poidsTexte } from '../noyau/texte.js';
import { cercleDe, ferme } from '../epreuves/trouver.js';

export const duree = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const typeDe = (f) => (/^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name) ? 'image' : /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg)$/i.test(f.name) ? 'son' : /^video\//.test(f.type) || /\.(mp4|mov|webm)$/i.test(f.name) ? 'video' : null);

/* Range un fichier dans le rallye. Rend { id, type, position, precision, date } ou null (avec un message) */
export async function importerFichier(projet, f, { max = 1600 } = {}) {
  const type = typeDe(f), nom = f.name || '';
  if (!type) { message(`« ${nom} » n’est ni une image, ni un son, ni une vidéo.`, { type: 'erreur' }); return null; }
  try {
    if (type === 'image') {
      const exif = lireExif(new Uint8Array(await f.arrayBuffer())), r = await reduire(f, max, 0.82);
      const id = await projet.ajouterMedia({ octets: await r.blob.arrayBuffer(), type, mime: r.mime, nom, l: r.l, h: r.h });
      return { id, type, position: exif.position || null, precision: exif.precision, date: exif.date || f.lastModified || null };
    }
    const octets = new Uint8Array(await f.arrayBuffer());
    if (type === 'video') {
      if (octets.length > 40e6) { message(`Cette vidéo pèse ${poidsTexte(octets.length)}. Restez sous 40 Mo : quelques secondes suffisent.`, { type: 'erreur', duree: 6000 }); return null; }
      if (octets.length > 12e6) message(`Vidéo ajoutée, mais elle pèse ${poidsTexte(octets.length)} : raccourcissez-la si vous pouvez.`, { duree: 6000 });
      return { id: await projet.ajouterMedia({ octets, type, mime: f.type === 'video/quicktime' ? 'video/mp4' : f.type || 'video/mp4', nom }), type };
    }
    if (octets.length > 25e6) { message(`Ce son pèse ${poidsTexte(octets.length)}. Choisissez un MP3 plus court.`, { type: 'erreur' }); return null; }
    const a = await analyser(octets).catch(() => null);
    if (!a) { message('Ce son ne peut pas être lu. Essayez en MP3.', { type: 'erreur' }); return null; }
    return { id: await projet.ajouterMedia({ octets, type, mime: f.type || 'audio/mpeg', nom, duree: a.duree }), type };
  } catch (e) {
    console.warn(e);
    message(/\.(heic|heif)$/i.test(nom) ? 'Cet ordinateur ne lit pas les photos HEIC. Exportez-la en JPEG, ou ajoutez-la depuis le téléphone.' : `« ${nom} » ne peut pas être lu.`, { type: 'erreur', duree: 6000 });
    return null;
  }
}
export function choisirFichiers({ accept = 'image/*', multiple = false } = {}) {
  return new Promise((ok) => {
    const c = h('input', { type: 'file', accept, multiple, hidden: true });
    c.onchange = () => { const f = [...c.files]; c.remove(); ok(f); };
    c.addEventListener('cancel', () => { c.remove(); ok([]); });
    document.body.append(c);
    c.click();
  });
}
export const ACCEPTE = { image: 'image/*,.heic,.heif', son: 'audio/*,.mp3,.m4a,.wav', video: 'video/*' };

/* Rend l'identifiant du média choisi, ou null */
export async function choisirMedia(projet, type = 'image') {
  const deja = Object.entries(projet.P.medias).filter(([, m]) => m.type === type);
  const r = await new Promise((ok) => {
    let choisi = null;
    menu({ image: 'Ajouter une image', son: 'Ajouter un son', video: 'Ajouter une vidéo' }[type], [
      type === 'image' && { icone: 'camera', texte: 'Prendre une photo', faire: () => { choisi = 'camera'; } },
      { icone: 'folder-open', texte: 'Depuis cet appareil', aide: type === 'son' ? 'MP3 de préférence' : type === 'video' ? 'Quelques secondes suffisent' : 'JPEG, PNG, GIF ou HEIC', faire: () => { choisi = 'fichier'; } },
      type === 'son' && { icone: 'mic', texte: 'Enregistrer une voix', faire: () => { choisi = 'voix'; } },
      deja.length > 0 && { icone: 'images', texte: 'Déjà dans ce rallye', aide: `${deja.length} disponible${deja.length > 1 ? 's' : ''}`, faire: () => { choisi = 'deja'; } },
    ].filter(Boolean)).then(() => ok(choisi));
  });
  if (r === 'camera') { const p = await prendrePhoto({ titre: 'Photo', galerie: true, max: 1600, qualite: 0.82 }); return p ? projet.ajouterMedia({ octets: await p.blob.arrayBuffer(), type: 'image', mime: 'image/jpeg', nom: 'photo.jpg', l: p.l, h: p.h }) : null; }
  if (r === 'fichier') { const [f] = await choisirFichiers({ accept: ACCEPTE[type] }); return f ? (await importerFichier(projet, f))?.id || null : null; }
  if (r === 'voix') return enregistrerVoix(projet);
  if (r === 'deja') return choisirDeja(projet, deja);
  return null;
}
function choisirDeja(projet, l) {
  return dialogue({ titre: 'Déjà dans ce rallye', large: true, boutons: [], corps: (fermer) => h('div', { class: 'grille-medias' }, l.map(([id, m]) => h('button', { type: 'button', onclick: () => fermer(id) }, m.type === 'image' ? vignette(projet, id) : [icone(m.type === 'son' ? 'music' : 'film', 30), h('span', m.nom || 'Sans nom')]))) });
}
export function vignette(projet, id, attributs = {}) {
  const im = h('img', { alt: '', loading: 'lazy', ...attributs });
  const u = projet.adresseConnue(id);
  if (u) im.src = u; else projet.adresse(id).then((x) => { if (x) im.src = x; });
  return im;
}

/* ---------- Voix ---------- */
export function enregistrerVoix(projet) {
  return dialogue({
    titre: 'Enregistrer une voix', boutons: [], fermable: true,
    corps: (fermer, d) => {
      let r = null, t0 = 0, tic = null, prise = null, audio = null;
      const chrono = h('p', { class: 'chrono' }, '0:00'), zone = h('div', { class: 'pile' });
      d.addEventListener('close', () => { r?.annuler(); clearInterval(tic); audio?.pause(); });
      const debut = () => zone.replaceChildren(bouton('Commencer', { icone: 'mic', classe: 'grand', onclick: async () => {
        try { r = await enregistrer(); } catch { return void message('Le micro est bloqué pour ce site. Autorisez-le dans les réglages du navigateur.', { type: 'erreur' }); }
        t0 = Date.now();
        tic = setInterval(() => { const s = (Date.now() - t0) / 1000; chrono.textContent = duree(s); if (s > 120) finir(); }, 200);
        zone.replaceChildren(bouton('Arrêter', { icone: 'square', classe: 'grand danger', onclick: finir }));
      } }));
      const finir = async () => {
        clearInterval(tic);
        const x = r;
        r = null;
        zone.replaceChildren(h('div', { class: 'chargement' }));
        prise = await x.finir();
        audio = new Audio(URL.createObjectURL(new Blob([prise.octets], { type: 'audio/wav' })));
        zone.replaceChildren(bouton('Écouter', { icone: 'play', classe: 'secondaire', onclick: () => { audio.currentTime = 0; audio.play(); } }), h('div', { class: 'rang' }, bouton('Recommencer', { icone: 'rotate-ccw', classe: 'secondaire', onclick: () => { chrono.textContent = '0:00'; debut(); } }), bouton('Garder', { icone: 'check', onclick: async () => fermer(await projet.ajouterMedia({ octets: prise.octets, type: 'son', mime: 'audio/wav', nom: `voix ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.wav`, duree: prise.duree })) })));
      };
      debut();
      return h('div', { class: 'voix' }, chrono, zone, h('p', { class: 'aide' }, 'Deux minutes au plus. Parlez près du micro, à l’abri du vent.'));
    },
  });
}

/* ---------- Choisir l'extrait d'un son. Rend { debut, fin } et peut alléger le fichier ---------- */
export async function couperSon(projet, m) {
  const x = await projet.lireMedia(m.media);
  if (!x) return null;
  const octets = x.donnees instanceof Uint8Array ? x.donnees : new Uint8Array(x.donnees), a = await analyser(octets, 220).catch(() => null);
  if (!a) { message('Ce son ne peut pas être découpé ici.', { type: 'erreur' }); return null; }
  let debut = borner(m.debut || 0, 0, a.duree), fin = m.fin ? borner(m.fin, 0, a.duree) : a.duree;
  const audio = new Audio(await projet.adresse(m.media));
  return dialogue({
    titre: 'Choisir l’extrait', large: true, boutons: [],
    corps: (fermer, d) => {
      const cv = h('canvas', { class: 'onde', width: 1100, height: 180 }), info = h('p', { class: 'aide centre' }), g = cv.getContext('2d');
      const style = getComputedStyle(document.documentElement), c = (v) => style.getPropertyValue(v).trim();
      let tete = null, prise = null;
      const dessiner = () => {
        g.clearRect(0, 0, 1100, 180);
        a.pics.forEach((p, i) => { const t = (i / a.pics.length) * a.duree; g.fillStyle = t >= debut && t <= fin ? c('--accent') : c('--trait'); const hh = Math.max(4, p * 150); g.fillRect((i / a.pics.length) * 1100, 90 - hh / 2, 3.6, hh); });
        g.fillStyle = c('--vif');
        for (const t of [debut, fin]) { const px = (t / a.duree) * 1100; g.fillRect(px - 3, 0, 6, 180); g.beginPath(); g.arc(borner(px, 14, 1086), 166, 14, 0, 7); g.fill(); }
        if (tete != null) { g.fillStyle = c('--texte'); g.fillRect((tete / a.duree) * 1100 - 1.5, 0, 3, 180); }
        info.textContent = `De ${duree(debut)} à ${duree(fin)} : ${Math.round(fin - debut)} secondes`;
      };
      const temps = (e) => { const r = cv.getBoundingClientRect(); return borner(((e.clientX - r.left) / r.width) * a.duree, 0, a.duree); };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); const t = temps(e); prise = Math.abs(t - debut) < Math.abs(t - fin) ? 'debut' : 'fin'; bouger(e); });
      const bouger = (e) => { if (!prise) return; const t = temps(e); if (prise === 'debut') debut = Math.min(t, fin - 0.5); else fin = Math.max(t, debut + 0.5); dessiner(); };
      cv.addEventListener('pointermove', bouger);
      cv.addEventListener('pointerup', () => { prise = null; });
      let boucle = null;
      const jouer = () => { audio.currentTime = debut; audio.play(); clearInterval(boucle); boucle = setInterval(() => { tete = audio.currentTime; if (tete >= fin || audio.paused) { audio.pause(); clearInterval(boucle); tete = null; } dessiner(); }, 60); };
      d.addEventListener('close', () => { audio.pause(); clearInterval(boucle); });
      dessiner();
      const mp3 = /mpeg|mp3/.test(x.mime) || /\.mp3$/i.test(x.nom || '');
      return h('div', { class: 'pile' }, cv, info, h('div', { class: 'rang centre' }, bouton('Écouter l’extrait', { icone: 'play', classe: 'secondaire', onclick: jouer }), bouton('Tout le son', { classe: 'secondaire', onclick: () => { debut = 0; fin = a.duree; dessiner(); } })),
        h('div', { class: 'rang centre' }, bouton('Garder cet extrait', { icone: 'check', onclick: async () => {
          const tout = debut < 0.3 && fin > a.duree - 0.3;
          // Un MP3 se coupe pour de bon : le rallye devient plus léger
          if (!tout && mp3 && octets.length > 300000) {
            const c2 = couperMp3(octets, debut, fin);
            if (c2) return fermer({ media: await projet.ajouterMedia({ octets: c2, type: 'son', mime: 'audio/mpeg', nom: x.nom, duree: fin - debut }), debut: 0, fin: 0 });
          }
          fermer(tout ? { debut: 0, fin: 0 } : { debut: Math.round(debut * 10) / 10, fin: Math.round(fin * 10) / 10 });
        } })));
    },
  });
}

/* ---------- Choisir un détail de la photo (rectangle) ---------- */
export async function choisirDetail(projet, id, r = null) {
  const src = await projet.adresse(id);
  let R = r ? { ...r } : { x: 0.3, y: 0.3, l: 0.4, h: 0.4 };
  return dialogue({
    titre: 'Choisir le détail à montrer', large: true, boutons: [],
    corps: (fermer) => {
      const img = h('img', { src, alt: '', draggable: 'false' }), cadre = h('div', { class: 'detail-cadre' }, ['nw', 'ne', 'sw', 'se'].map((c) => h('i', { class: c, dataset: { coin: c } }))), zone = h('div', { class: 'detail-zone' }, img, cadre);
      const poser = () => Object.assign(cadre.style, { left: `${R.x * 100}%`, top: `${R.y * 100}%`, width: `${R.l * 100}%`, height: `${R.h * 100}%` });
      let g = null;
      zone.addEventListener('pointerdown', (e) => { e.preventDefault(); zone.setPointerCapture(e.pointerId); const b = zone.getBoundingClientRect(); g = { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height, r: { ...R }, coin: e.target.dataset.coin || (e.target === cadre ? 'tout' : 'neuf') }; if (g.coin === 'neuf') R = { x: borner(g.x - R.l / 2, 0, 1 - R.l), y: borner(g.y - R.h / 2, 0, 1 - R.h), l: R.l, h: R.h }, g.r = { ...R }, g.coin = 'tout', poser(); });
      zone.addEventListener('pointermove', (e) => {
        if (!g) return;
        const b = zone.getBoundingClientRect(), dx = (e.clientX - b.left) / b.width - g.x, dy = (e.clientY - b.top) / b.height - g.y, m = 0.05;
        if (g.coin === 'tout') { R.x = borner(g.r.x + dx, 0, 1 - R.l); R.y = borner(g.r.y + dy, 0, 1 - R.h); } else {
          let x1 = g.r.x, y1 = g.r.y, x2 = x1 + g.r.l, y2 = y1 + g.r.h;
          if (g.coin.includes('w')) x1 = borner(x1 + dx, 0, x2 - m); else x2 = borner(x2 + dx, x1 + m, 1);
          if (g.coin.includes('n')) y1 = borner(y1 + dy, 0, y2 - m); else y2 = borner(y2 + dy, y1 + m, 1);
          R = { x: x1, y: y1, l: x2 - x1, h: y2 - y1 };
        }
        poser();
      });
      const lever = () => { g = null; };
      zone.addEventListener('pointerup', lever);
      zone.addEventListener('pointercancel', lever);
      poser();
      return h('div', { class: 'pile' }, h('p', { class: 'aide' }, 'Les joueurs ne verront que ce cadre. Déplacez-le, tirez les coins.'), zone, h('div', { class: 'rang bout' }, bouton('Montrer toute la photo', { classe: 'secondaire', onclick: () => fermer({ tout: true }) }), bouton('Garder ce détail', { icone: 'check', onclick: () => fermer(R) })));
    },
  });
}

/* ---------- Placer les cibles de « Trouver sur l'image » ---------- */
export async function placerCibles(projet, id, liste) {
  const src = await projet.adresse(id);
  let C = structuredClone(liste || []);
  return dialogue({
    titre: 'Où est la réponse ?', large: true, boutons: [],
    corps: (fermer) => {
      const img = h('img', { src, alt: '', draggable: 'false' }), cv = document.createElement('canvas'), zone = h('div', { class: 'image-zone cibles' }, img, cv), info = h('p', { class: 'aide' });
      let trace = null, prise = null;
      const ar = () => img.naturalHeight / img.naturalWidth || 1;
      const dessiner = () => {
        const b = zone.getBoundingClientRect(), k = devicePixelRatio || 1, g = cv.getContext('2d');
        cv.width = b.width * k; cv.height = b.height * k;
        g.scale(k, k);
        C.forEach((c, i) => {
          for (const [col, l] of [['#fff', 7], ['#8e1f74', 3.5]]) { g.strokeStyle = col; g.lineWidth = l; g.beginPath(); g.arc(c.x * b.width, c.y * b.height, c.r * b.width, 0, 7); g.stroke(); }
          g.fillStyle = '#8e1f74'; g.beginPath(); g.arc(c.x * b.width, c.y * b.height, 13, 0, 7); g.fill();
          g.fillStyle = '#fff'; g.font = '700 15px Barlow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, c.x * b.width, c.y * b.height + 1);
        });
        if (trace) { g.strokeStyle = '#8e1f74'; g.lineWidth = 4; g.beginPath(); trace.forEach((p, i) => (i ? g.lineTo(p[0] * b.width, p[1] * b.height) : g.moveTo(p[0] * b.width, p[1] * b.height))); g.stroke(); }
        info.textContent = C.length ? `${C.length} endroit${C.length > 1 ? 's' : ''} à trouver. Glissez un rond pour le déplacer.` : 'Entourez la réponse avec le doigt ou la souris, ou touchez-la.';
      };
      const point = (e) => { const b = zone.getBoundingClientRect(); return [borner((e.clientX - b.left) / b.width, 0, 1), borner((e.clientY - b.top) / b.height, 0, 1)]; };
      cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = point(e), i = C.findIndex((c) => Math.hypot(c.x - p[0], (c.y - p[1]) * ar()) < Math.max(0.035, c.r * 0.6)); if (i >= 0) prise = { i, dx: C[i].x - p[0], dy: C[i].y - p[1] }; else trace = [p]; });
      cv.addEventListener('pointermove', (e) => { const p = point(e); if (prise) { C[prise.i].x = borner(p[0] + prise.dx, 0, 1); C[prise.i].y = borner(p[1] + prise.dy, 0, 1); dessiner(); } else if (trace) { trace.push(p); dessiner(); } });
      const lever = () => { if (trace && C.length < 12) { const c = ferme(trace) ? cercleDe(trace, ar()) : { x: trace[0][0], y: trace[0][1], r: 0.06 }; C.push({ x: c.x, y: c.y, r: borner(c.r, 0.025, 0.4) }); } trace = prise = null; dessiner(); };
      cv.addEventListener('pointerup', lever);
      cv.addEventListener('pointercancel', () => { trace = prise = null; dessiner(); });
      img.onload = dessiner;
      new ResizeObserver(dessiner).observe(zone);
      return h('div', { class: 'pile' }, info, zone, h('div', { class: 'rang bout' }, bouton('Enlever le dernier', { icone: 'undo-2', classe: 'secondaire', onclick: () => { C.pop(); dessiner(); } }), bouton('Garder', { icone: 'check', onclick: () => fermer(C) })));
    },
  });
}
