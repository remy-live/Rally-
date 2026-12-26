/* Regarder l'album page à page, changer la couverture, le garder en PDF. */
import { h, icone, bouton, message, donnerFichiers, nomFichier } from './dom.js';
import { t, tn } from './langue.js';
import { fabriquerAlbum } from './album.js';
import { pdfImages } from './pdf.js';

/* donnees() : une promesse avec ce que demande fabriquerAlbum. photos : les couvertures possibles. */
export async function voirAlbum({ titre, donnees, photos = [], auteur = '' }) {
  const urls = [], feuilles = h('div', { class: 'album-pages' }), etat = h('p', { class: 'album-etat', role: 'status' }, icone('images', 34), h('span', t('Je prépare l’album…')));
  let fini = false, A = null, k = 0;
  const garder = bouton(t('Garder en PDF'), { icone: 'download', classe: 'grand', disabled: true, onclick: async () => {
    garder.disabled = true;
    try { const pages = await Promise.all(A.pages.map(async (p) => ({ l: p.l, h: p.h, octets: new Uint8Array(await p.blob.arrayBuffer()) }))); await donnerFichiers([new File([pdfImages(pages, { titre, auteur })], `${nomFichier(titre, 'album')}-album.pdf`, { type: 'application/pdf' })], titre); } catch (e) { console.error(e); message(t('Le PDF n’a pas pu être fabriqué.'), { type: 'erreur' }); } finally { garder.disabled = false; }
  } });
  const autre = bouton(t('Autre couverture'), { icone: 'image', classe: 'secondaire', hidden: photos.length < 2, disabled: true, onclick: async () => { autre.disabled = true; k = (k + 1) % photos.length; await A.couverture(photos[k]).catch((e) => console.error(e)); montrer(); feuilles.scrollTo({ top: 0, behavior: 'smooth' }); autre.disabled = false; } });
  const d = h('dialog', { class: 'album-vue', 'aria-label': t('Album') }, h('header', h('h2', t('Album')), h('button', { type: 'button', class: 'btn rond discret', 'aria-label': t('Fermer'), onclick: () => fermer() }, icone('x'))), feuilles, h('footer', garder, autre));
  const fermer = () => { if (fini) return; fini = true; d.close(); d.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); };
  const montrer = () => { urls.splice(0).forEach((u) => URL.revokeObjectURL(u)); feuilles.replaceChildren(...A.pages.map((p, i) => { const u = URL.createObjectURL(p.blob); urls.push(u); return h('img', { src: u, alt: t('Page {n}', { n: i + 1 }), width: p.l, height: p.h }); })); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
  feuilles.append(etat);
  document.body.append(d);
  d.showModal();
  try {
    A = await fabriquerAlbum(await donnees(), { surPage: (n) => { etat.lastChild.textContent = tn(n, '{n} page…', '{n} pages…'); } });
    if (fini) return;
    montrer();
    garder.disabled = autre.disabled = false;
  } catch (e) { console.error(e); etat.lastChild.textContent = t('L’album n’a pas pu être fabriqué.'); }
}
