/* Les quatre liens d'un parcours : Jouer, Étape, Copier, Organisateur. Tout ce qui est secret est après le « # », jamais envoyé au serveur. */
import config from '../../config.js';

/* Dossier de l'appli, quelle que soit la page ouverte (réglable si l'appli a sa propre adresse) */
export const racine = () => (config.adresse ? config.adresse.replace(/\/?$/, '/') : new URL('.', location.href.split('#')[0].split('?')[0]).href);

export function lireFragment(texte = location.hash) {
  const h = String(texte).replace(/^[^#]*#/, '');
  const r = {};
  for (const bout of h.split('&')) {
    const i = bout.indexOf('=');
    if (i > 0) { try { r[bout.slice(0, i)] = decodeURIComponent(bout.slice(i + 1)); } catch { r[bout.slice(0, i)] = bout.slice(i + 1); } }
  }
  return r;
}
const fragment = (o) => '#' + Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2F/g, '/')}`).join('&');

/* publication : { id, cle, depot, drive, codeCopie, codeOrga } */
const base = (pub) => (pub.drive ? { g: pub.drive, k: pub.cle } : { p: pub.id, k: pub.cle, d: pub.depot && pub.depot !== config.depotParcours ? pub.depot : null });
/* plus : { n: numéro d'équipe déjà choisi, b: score à battre } */
export const lienJouer = (pub, plus) => racine() + fragment({ ...base(pub), ...plus });
/* Sans publication, le QR ne porte que le code : il marche avec le lecteur de la page */
export const lienEtape = (pub, code) => racine() + fragment(pub ? { ...base(pub), e: code } : { e: code });
export const lienCopier = (pub) => racine() + 'atelier.html' + fragment({ ...base(pub), c: pub.codeCopie });
export const lienOrganisateur = (pub) => racine() + 'direct.html' + fragment({ ...base(pub), o: pub.codeOrga });
export const lienPlein = (donnees) => racine() + fragment({ z: donnees });
export const lienResultat = (pub, r) => racine() + 'direct.html' + fragment({ ...base(pub), r });

/* Où télécharger un parcours publié. On essaie GitHub Pages, puis l'adresse directe du dépôt (disponible aussitôt après la publication). */
export function adressesParcours({ p, d, g }) {
  if (g) {
    return config.googleCleApi ? [`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(g)}?alt=media&key=${encodeURIComponent(config.googleCleApi)}`] : [];
  }
  const depot = /^[\w.-]+\/[\w.-]+$/.test(d || '') ? d : config.depotParcours;
  if (!/^[\w-]{1,60}$/.test(p || '')) return [];
  return adressesDepot(depot, `parcours/${p}.rallye`);
}
export function adressesDepot(depot, chemin) {
  const [qui, quoi] = depot.split('/'), v = Date.now().toString(36);
  const pages = quoi.toLowerCase() === `${qui}.github.io`.toLowerCase() ? `https://${quoi.toLowerCase()}/` : `https://${qui.toLowerCase()}.github.io/${quoi}/`;
  return [`${pages}${chemin}?v=${v}`, `https://raw.githubusercontent.com/${depot}/HEAD/${chemin}?v=${v}`];
}

/* Navigateurs enfermés dans une appli : ils n'ont pas la même mémoire que Safari ou Chrome, et souvent pas de GPS ni de caméra */
export function navigateurIntegre(ua = navigator.userAgent) {
  const l = [[/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB/, 'Facebook'], [/WhatsApp/, 'WhatsApp'], [/Snapchat/, 'Snapchat'], [/musical_ly|TikTok|Bytedance/i, 'TikTok'], [/Twitter/, 'X'], [/LinkedInApp/, 'LinkedIn'], [/\bLine\//, 'Line'], [/; wv\)/, 'cette appli']];
  return l.find(([r]) => r.test(ua))?.[1] || null;
}
export const estIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const estInstallee = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const estTelephone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
