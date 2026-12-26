/* Les photos des joueurs : prises dans la page, gardées dans le téléphone, puis envoyées à l'organisateur dès que le réseau revient. */
import { ecrire, lire, effacer, photosDe, adresseDe, oublierAdresse } from '../noyau/stockage.js';
import { prendrePhoto } from '../noyau/camera.js';
import { identifiant, donnerFichiers, nomFichier } from '../noyau/dom.js';
import { chargerImage, toile, enBlob } from '../noyau/images.js';
import { envoyerAuScript, adresseScriptOk } from '../services/reception.js';
import { creerZip } from '../noyau/zip.js';

export function albumDe(jeu) {
  const { P, partie } = jeu, prevus = new Map();
  const envoiActif = () => P.options.photos === 'organisateur' && !jeu.discret && !jeu.demo;
  const album = {
    async prendre(opts, origine) {
      const p = await (jeu.photoSimulee?.(opts) || prendrePhoto(opts));
      return p ? album.ranger(p, origine) : null;
    },
    /* origine : { o: 'e' (étape), 'q' (quête) ou 'l' (photo libre), ref } */
    async ranger({ blob, l, h, type = 'photo' }, origine) {
      const id = identifiant(12), octets = new Uint8Array(await blob.arrayBuffer());
      const p = jeu.dernierePosition, x = { id, partie: partie.id, ...origine, type, mime: blob.type || 'image/jpeg', l, h, date: Date.now(), donnees: octets, prete: origine.o === 'l', envoyee: false };
      // Où elle a été prise : pour l'épingler sur la carte, jamais envoyé
      if (p && Date.now() - (p.t || 0) < 60000 && type !== 'dessin') Object.assign(x, { lat: p.lat, lon: p.lon });
      x.mini = await miniature(blob).catch(() => null);
      await ecrire('photos', x).catch(() => {});
      prevus.set(id, x);
      return { id, url: adresseDe(id, x.mime, octets) };
    },
    async lire(id) { return prevus.get(id) || lire('photos', id); },
    async adresse(id) { const x = await album.lire(id); return x ? adresseDe(id, x.mime, x.donnees) : null; },
    async jeter(id) { prevus.delete(id); oublierAdresse(id); await effacer('photos', id).catch(() => {}); },
    async toutes() {
      const m = new Map(((await photosDe(partie.id).catch(() => [])) || []).map((x) => [x.id, x]));
      prevus.forEach((x, id) => m.has(id) || m.set(id, x));
      return [...m.values()].sort((a, b) => a.date - b.date);
    },
    /* La réponse est validée : ces photos comptent, on peut les envoyer */
    async confirmer(ids, meta) {
      for (const id of ids) {
        const x = await album.lire(id);
        if (!x) continue;
        Object.assign(x, meta, { prete: true });
        await ecrire('photos', x).catch(() => {});
      }
      album.vider();
    },
    enCours: false,
    /* Une photo libre ne part que si l'équipe l'a demandé */
    async aEnvoyer() { return envoiActif() ? (await album.toutes()).filter((x) => x.prete && !x.envoyee && (x.o !== 'l' || x.offerte)) : []; },
    envoiPossible: envoiActif,
    async offrir(id) { const x = await album.lire(id); if (!x) return; x.offerte = true; await ecrire('photos', x).catch(() => {}); album.vider(); },
    /* Envoie ce qui attend, une photo après l'autre ; s'arrête au premier échec et réessaiera plus tard */
    async vider() {
      if (album.enCours || !envoiActif() || navigator.onLine === false) return;
      album.enCours = true;
      try {
        for (const x of await album.aEnvoyer()) {
          const octets = await alleger(x), meta = { id: x.id, equipe: partie.equipe.nom, numero: partie.equipe.numero, partie: partie.id, o: x.o, ref: x.ref, type: x.type, l: x.l, h: x.h, legende: x.legende || '', nomFichier: nomDe(P, x) };
          if (P.options.envoi === 'drive' && adresseScriptOk(P.options.urlEnvoi)) await envoyerAuScript(P, meta, octets);
          else if (jeu.direct) await jeu.direct.envoyerFichier({ t: 'p', i: partie.id, n: partie.equipe.nom, c: partie.equipe.couleur, id: x.id, o: x.o, ref: x.ref, ty: x.type, g: x.legende || '' }, octets);
          else return;
          x.envoyee = true;
          await ecrire('photos', x).catch(() => {});
          jeu.surEnvoi?.();
        }
      } catch (e) {
        console.warn('Photo gardée pour plus tard', e);
      } finally {
        album.enCours = false;
      }
    },
    /* Plan de secours : le partage du téléphone, ou un fichier zip */
    async partager() {
      const l = (await album.toutes()).filter((x) => x.prete);
      if (!l.length) return false;
      const fichiers = l.map((x) => new File([x.donnees], nomDe(P, x), { type: x.mime }));
      if (l.length > 1 && !navigator.canShare?.({ files: fichiers.slice(0, 2) })) return donnerFichiers([new File([creerZip(l.map((x) => ({ nom: nomDe(P, x), donnees: x.donnees, date: new Date(x.date) })))], `${nomFichier(`${P.titre} ${partie.equipe.nom}`)}.zip`, { type: 'application/zip' })], P.titre);
      return donnerFichiers(fichiers, P.titre);
    },
  };
  return album;
}
/* Une vignette pour la carte : cent photos entières ne tiendraient pas en mémoire */
async function miniature(blob) {
  const u = URL.createObjectURL(blob);
  try {
    const im = await chargerImage(u), c = Math.min(im.naturalWidth, im.naturalHeight), cv = toile(120, 120);
    cv.getContext('2d').drawImage(im, (im.naturalWidth - c) / 2, (im.naturalHeight - c) / 2, c, c, 0, 0, 120, 120);
    return cv.toDataURL('image/jpeg', 0.7);
  } finally { URL.revokeObjectURL(u); }
}
export function nomDe(P, x) {
  if (x.o === 'l') return `souvenir-${x.id.slice(0, 6)}.${/png/.test(x.mime) ? 'png' : 'jpg'}`;
  const k = x.o === 'q' ? P.quetes.findIndex((q) => q.id === x.ref) : P.etapes.findIndex((e) => e.id === x.ref), quoi = x.o === 'q' ? P.quetes[k]?.nom : P.etapes[k]?.nom;
  return `${x.o === 'q' ? 'quete' : 'etape'}-${String(k + 1).padStart(2, '0')}${quoi ? '-' + nomFichier(quoi).slice(0, 30) : ''}-${x.id.slice(0, 4)}.${/png/.test(x.mime) ? 'png' : 'jpg'}`;
}
/* Pas plus de 350 Ko par envoi : net sur un vidéoprojecteur, rapide en 4G */
async function alleger(x) {
  if (x.donnees.length < 350000) return x.donnees;
  const u = URL.createObjectURL(new Blob([x.donnees], { type: x.mime }));
  try {
    const im = await chargerImage(u);
    for (const [max, q] of [[1280, 0.72], [1100, 0.62]]) {
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = toile(im.naturalWidth * k, im.naturalHeight * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      const o = new Uint8Array(await (await enBlob(cv, 'image/jpeg', q)).arrayBuffer());
      if (o.length < 400000) return o;
      x = { ...x, donnees: o };
    }
    return x.donnees;
  } finally { URL.revokeObjectURL(u); }
}
