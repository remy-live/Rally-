/* Répétition et démo : une position simulée, qu'on promène sur la carte. */
import { simuler, simulation, activerSimulation } from '../noyau/position.js';
import { cadreAuto } from './plan.js';
import { t } from '../noyau/langue.js';
import { toile, enBlob, reduire, chargerImage } from '../noyau/images.js';
import { prendrePhoto, choisirPhoto } from '../noyau/camera.js';
import { dialogue, h } from '../noyau/dom.js';

export function lancerSimulation(jeu) {
  activerSimulation();
  const pts = jeu.P.etapes.map((e) => e.position).filter(Boolean);
  if (!simulation() && pts.length) {
    const c = cadreAuto(pts), d = jeu.P.options.rendezVous?.position || { lat: c.sud + (c.nord - c.sud) * 0.06, lon: c.ouest + (c.est - c.ouest) * 0.08 };
    simuler({ ...d, precision: 6 });
  }
}

/* Avec un appareil photo, on s'en sert ; sans, on choisit une photo ou une image d'essai */
export async function photoSansCamera(opts) {
  const l = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) || [];
  if (l.some((d) => d.kind === 'videoinput')) return prendrePhoto(opts);
  const r = await dialogue({ titre: opts.titre || t('Prendre la photo'), corps: h('p', { class: 'aide' }, t('Aucun appareil photo disponible ici.')), boutons: [{ texte: t('Photo d’essai'), valeur: 'essai', classe: 'secondaire' }, { texte: t('Choisir une photo'), valeur: 'vraie', icone: 'image' }] });
  if (r === 'essai') return photoDEssai(opts.titre, opts.calque);
  const [f] = r ? await choisirPhoto() : [];
  return f ? reduire(f, 1400, 0.78).then(({ blob, l: large, h: haut }) => ({ blob, l: large, h: haut }), () => null) : null;
}
async function photoDEssai(titre, calque) {
  const cv = toile(900, 1200), g = cv.getContext('2d'), h0 = Math.floor(Math.random() * 360), d = g.createLinearGradient(0, 0, 900, 1200);
  d.addColorStop(0, `hsl(${h0} 55% 62%)`); d.addColorStop(1, `hsl(${(h0 + 60) % 360} 55% 38%)`);
  g.fillStyle = d; g.fillRect(0, 0, 900, 1200);
  const lettre = calque && (await chargerImage(calque).catch(() => null)), fini = async () => ({ blob: await enBlob(cv, 'image/jpeg', 0.8), l: 900, h: 1200 });
  if (lettre) { g.drawImage(lettre, 0, 150, 900, 900); return fini(); }
  g.fillStyle = 'rgba(255,255,255,.9)'; g.textAlign = 'center'; g.font = '700 74px "Barlow Condensed", sans-serif'; g.fillText(t('Photo d’essai'), 450, 580);
  g.font = '400 40px Barlow, sans-serif'; g.fillText(String(titre || '').slice(0, 40), 450, 650);
  return fini();
}
