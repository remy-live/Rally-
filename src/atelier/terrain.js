/* Sur le terrain : on marche, on photographie, chaque photo devient une étape à sa place. Rien n'a besoin du réseau. */
import { h, icone, bouton, message, dialogue } from '../noyau/dom.js';
import { flux, aideCamera, choisirPhoto } from '../noyau/camera.js';
import { toile, enBlob, reduire } from '../noyau/images.js';
import { suivre } from '../noyau/position.js';
import { expliquerPosition } from '../noyau/position-aide.js';
import { nouvelleEtape } from '../noyau/format.js';
import { garderAllume } from '../noyau/ecran.js';
import { debloquer, jingle, vibrer } from '../noyau/sons.js';
import { enregistrerVoix, vignette } from './medias.js';
import { noterPas, pasDe, longueurPas, longueur, pointsDe } from '../noyau/trace.js';
import { distanceTexte } from '../noyau/texte.js';
import { poserTrace } from './trace.js';

export function modeTerrain(A) {
  const { projet } = A, ajoutees = [], pas = [], debut = Date.now();
  return new Promise((rendre) => {
    let f = null, fini = false, fix = null, recents = [], sansGps = false;
    debloquer();
    const video = h('video', { playsinline: true, muted: true, autoplay: true });
    video.muted = true;
    const gps = h('span', { class: 'terrain-gps' }, 'GPS…'), info = h('p', { class: 'scan-aide', hidden: true }), bande = h('div', { class: 'terrain-bande' }), compte = h('b', '0 étape'), chemin = h('span', { class: 'terrain-chemin' });
    const declencheur = h('button', { type: 'button', class: 'declencheur', 'aria-label': 'Prendre une photo et créer une étape', onclick: photographier });
    const d = h('dialog', { class: 'plein cam terrain', 'aria-label': 'Sur le terrain' }, h('div', { class: 'cam-cadre' }, video),
      h('div', { class: 'plein-tete' }, h('div', compte, gps, chemin), bouton('Terminer', { icone: 'check', classe: 'verre', onclick: () => finir() })),
      h('div', { class: 'plein-pied' }, info, bande, h('div', { class: 'cam-barre' }, bouton('', { icone: 'map-pin-plus', classe: 'rond verre', titre: 'Étape sans photo', onclick: () => ajouter(null) }), declencheur, bouton('', { icone: 'pencil', classe: 'rond verre', titre: 'Noter une idée pour la dernière étape', onclick: noter }))));

    const lampe = garderAllume();
    /* On garde la meilleure mesure des quinze dernières secondes, prise presque au même endroit */
    const arret = suivre((p) => {
      fix = p;
      recents = [...recents.filter((x) => p.t - x.t < 15000), p];
      if (sansGps) { sansGps = false; info.hidden = !!f; }
      gps.textContent = `à ${Math.round(p.precision)} m près`;
      gps.className = `terrain-gps ${p.precision <= 12 ? 'bon' : p.precision <= 25 ? 'moyen' : 'mauvais'}`;
      affiner();
      if (noterPas(pas, p, debut)) chemin.textContent = `${distanceTexte(longueurPas(pas))} enregistrés`;
    }, (e) => { sansGps = true; gps.textContent = 'sans GPS'; gps.className = 'terrain-gps mauvais'; info.hidden = false; info.textContent = expliquerPosition(e); });
    /* La dernière étape s'améliore tant qu'on reste sur place */
    let derniere = null;
    function affiner() {
      if (!derniere || Date.now() - derniere.t > 20000 || !fix || (fix.vitesse || 0) > 0.8) return;
      const e = projet.etape(derniere.id);
      if (e && (!e.position || fix.precision < (e.position.precision ?? 999) - 1)) { projet.noter(() => { e.position = { lat: fix.lat, lon: fix.lon, rayon: 25, precision: Math.round(fix.precision) }; }); dessinerBande(); }
    }
    const meilleure = () => recents.filter((x) => Date.now() - x.t < 6000).sort((a, b) => a.precision - b.precision)[0] || (fix && Date.now() - fix.t < 30000 ? fix : null);

    async function photographier() {
      if (!f || !video.videoWidth) { const [x] = await choisirPhoto({ capture: true }); if (!x) return; const r = await reduire(x, 1600, 0.82).catch(() => null); if (r) await ajouter({ blob: r.blob, l: r.l, h: r.h }); return; }
      declencheur.disabled = true;
      const k = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight)), cv = toile(video.videoWidth * k, video.videoHeight * k);
      cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height);
      d.classList.add('flash');
      setTimeout(() => d.classList.remove('flash'), 180);
      await ajouter({ blob: await enBlob(cv, 'image/jpeg', 0.82), l: cv.width, h: cv.height });
      declencheur.disabled = false;
    }
    async function ajouter(photo) {
      const p = meilleure(), id = photo ? await projet.ajouterMedia({ octets: await photo.blob.arrayBuffer(), type: 'image', mime: 'image/jpeg', nom: `terrain-${ajoutees.length + 1}.jpg`, l: photo.l, h: photo.h }) : null;
      let e;
      projet.changer((P) => { e = nouvelleEtape(P, { photo: id, position: p ? { lat: p.lat, lon: p.lon, rayon: 25, precision: Math.round(p.precision) } : null }); P.etapes.push(e); });
      ajoutees.push(e.id);
      derniere = { id: e.id, t: Date.now() };
      jingle('poincon');
      vibrer(50);
      dessinerBande();
      if (!p) message('Étape créée sans position : placez-la plus tard sur la carte.', { duree: 4000 });
      else if (p.precision > 25) message('Position encore floue : restez quelques secondes sur place, elle s’améliore toute seule.', { duree: 4500 });
    }
    function dessinerBande() {
      compte.textContent = `${ajoutees.length} étape${ajoutees.length > 1 ? 's' : ''}`;
      bande.replaceChildren(...ajoutees.slice().reverse().map((id) => { const e = projet.etape(id), k = ajoutees.indexOf(id) + 1; if (!e) return ''; return h('button', { type: 'button', onclick: () => noter(id) }, e.photo ? vignette(projet, e.photo) : icone('map-pin', 22), h('i', k), (e.note || e.noteVoix) && h('span', { class: 'a-note' }, icone('pencil', 12)), e.position?.precision > 25 && h('span', { class: 'floue' })); }));
    }
    async function noter(id) {
      const e = projet.etape(typeof id === 'string' ? id : ajoutees[ajoutees.length - 1]);
      if (!e) return message('Prenez d’abord une photo, ou ajoutez une étape.');
      const nom = h('input', { class: 'champ', maxlength: 120, placeholder: 'La maison aux volets bleus', value: e.nom }), note = h('textarea', { class: 'champ', rows: 4, placeholder: 'Combien de volets ? Date au-dessus de la porte…', value: e.note });
      const voix = h('div', { class: 'rang' });
      const dv = () => voix.replaceChildren(bouton(e.noteVoix ? 'Note vocale enregistrée : refaire' : 'Dicter une note', { icone: 'mic', classe: 'secondaire petit', onclick: async () => { const r = await enregistrerVoix(projet); if (r) { projet.changer(() => { e.noteVoix = r; }); dv(); } } }));
      dv();
      const r = await dialogue({ titre: `Étape ${projet.P.etapes.indexOf(e) + 1}`, corps: h('div', { class: 'pile' }, h('label', { class: 'etiquette' }, 'Son nom'), nom, h('label', { class: 'etiquette' }, 'Une idée d’énigme, un détail à retenir'), note, voix), boutons: [{ texte: 'Enlever l’étape', valeur: 'non', classe: 'secondaire' }, { texte: 'Garder', valeur: 'oui' }] });
      if (r === 'non') { projet.changer((P) => { P.etapes = P.etapes.filter((x) => x.id !== e.id); P.corbeille.unshift(e); }); ajoutees.splice(ajoutees.indexOf(e.id), 1); } else if (r === 'oui') projet.changer(() => { e.nom = nom.value.trim(); e.note = note.value.trim(); });
      dessinerBande();
    }
    async function demarrer() {
      try { f = await flux({ face: 'arriere' }); if (fini) return f.getTracks().forEach((x) => x.stop()); video.srcObject = f; await video.play().catch(() => {}); } catch (e) { info.hidden = false; info.textContent = `${aideCamera(e)} Le bouton rond ouvre l’appareil photo du téléphone.`; }
      return undefined;
    }
    const reveil = () => { if (document.visibilityState === 'visible' && !fini && (!f || f.getVideoTracks()[0]?.readyState === 'ended')) demarrer(); };
    document.addEventListener('visibilitychange', reveil);
    function finir() {
      if (fini) return;
      fini = true;
      f?.getTracks().forEach((x) => x.stop());
      arret();
      lampe();
      document.removeEventListener('visibilitychange', reveil);
      d.close();
      d.remove();
      projet.sauver();
      rendre({ ids: ajoutees, points: longueurPas(pas) > 60 ? pasDe(pas).flat() : [] });
    }
    d.addEventListener('cancel', (e) => { e.preventDefault(); finir(); });
    document.body.append(d);
    d.showModal();
    demarrer();
  });
}

/* Le chemin fait pendant la prise de vue peut devenir le tracé à suivre */
export async function garderTrace(A, points) {
  const { projet } = A, d = distanceTexte(longueur(points)), avant = projet.P.trace;
  const r = await dialogue({
    titre: `Votre chemin : ${d}`, corps: h('div', { class: 'pile' }, h('p', 'Il a été enregistré pendant que vous marchiez. Voulez-vous que les joueurs le suivent sur leur carte ?'), avant && h('p', { class: 'note' }, icone('route', 20), `Il remplacera le tracé actuel (${distanceTexte(longueur(pointsDe(avant)))}).`)),
    boutons: [{ texte: avant ? 'Garder l’ancien' : 'Non merci', valeur: null, classe: 'secondaire' }, { texte: 'Le garder pour moi', valeur: 'moi', classe: 'secondaire' }, { texte: 'Le montrer aux joueurs', valeur: 'tous' }],
  });
  if (r) { poserTrace(projet, points, 'terrain', r === 'tous'); message('Tracé gardé : il est sur la carte, vous pouvez le retoucher.', { type: 'succes' }); }
}

/* Au retour : garder, enlever, nommer, remettre dans l'ordre */
export function trier(A, ids) {
  const { projet } = A;
  return dialogue({
    titre: 'Le tri', large: true, boutons: [{ texte: 'C’est bon', valeur: true }],
    corps: () => {
      const zone = h('div', { class: 'tri' });
      const dessiner = () => zone.replaceChildren(...ids.map((id) => {
        const e = projet.etape(id), dehors = projet.P.corbeille.includes(e);
        if (!e) return '';
        const nom = h('input', { class: 'champ', maxlength: 120, value: e.nom, placeholder: 'Nom', 'aria-label': 'Nom de l’étape', oninput: () => projet.changer(() => { e.nom = nom.value; }, `tri.${id}`) });
        return h('article', { class: dehors ? 'dehors' : '' }, e.photo ? vignette(projet, e.photo) : h('div', { class: 'sans-photo' }, icone('map-pin', 30)), h('div', { class: 'rang bout' }, h('span', { class: `pastille ${!e.position || e.position.precision > 25 ? 'ko' : 'ok'}` }, e.position ? `à ${e.position.precision ?? '?'} m` : 'sans position'), bouton('', { icone: dehors ? 'archive-restore' : 'trash-2', classe: 'rond petit discret', titre: dehors ? 'Remettre' : 'Enlever', onclick: () => { projet.changer((P) => { if (dehors) { P.corbeille = P.corbeille.filter((x) => x.id !== id); P.etapes.push(e); } else { P.etapes = P.etapes.filter((x) => x.id !== id); P.corbeille.unshift(e); } }); dessiner(); } })), nom, e.note && h('p', { class: 'aide' }, e.note));
      }));
      dessiner();
      return [h('p', { class: 'aide' }, 'Gardez les meilleures. Ce que vous enlevez reste dans la corbeille du rallye.'), zone];
    },
  });
}
