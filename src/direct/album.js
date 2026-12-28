/* L'album de tout le monde, pour l'organisateur : le classement, puis les photos et les textes de chaque épreuve, équipe par équipe. */
import { voirAlbum } from '../noyau/album-vue.js';
import { COULEURS_EQUIPE } from '../jeu/partie.js';

const couleur = (c) => COULEURS_EQUIPE[c]?.[0] || '#526268';
export async function albumDeTous(T) {
  const { P, D } = T, groupes = T.preuvesDe(), visibles = (g) => g.l.filter((y) => !D.cachees?.[`${g.cle}.${y.i}`]), equipes = T.tri(), dates = equipes.map((i) => D.equipes[i].t).filter(Boolean);
  const ids = groupes.flatMap((g) => visibles(g).flatMap((y) => y.photos)), photos = [...(await Promise.all(ids.slice(0, 12).map((id) => T.adresse(id)))).filter(Boolean), T.media(P.image)].filter(Boolean);
  return voirAlbum({
    titre: P.titre || 'Rallye', auteur: P.options.organisateur || P.auteur, photos,
    donnees: async () => ({
      titre: P.titre, sousTitre: P.sousTitre, qui: equipes.length > 1 ? `${equipes.length} équipes` : '', logo: T.media(P.habillage?.logo), photo: photos[0], date: new Date(Math.min(...dates, Date.now())).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
      chiffres: [[equipes.length, equipes.length > 1 ? 'équipes' : 'équipe'], [P.etapes.length, 'étapes'], [ids.length, ids.length > 1 ? 'photos' : 'photo']], classement: P.options.points ? equipes.map((i) => ({ nom: D.equipes[i].r.n || `Équipe ${D.equipes[i].r.k}`, couleur: couleur(D.equipes[i].r.c), points: T.total(i) })) : [], carte: null,
      sections: await Promise.all(groupes.filter((g) => visibles(g).length).map(async (g) => ({ titre: g.titre.replace(/^\d+\. /, ''), numero: /^(\d+)\. /.exec(g.titre)?.[1], photos: (await Promise.all(visibles(g).flatMap((y) => y.photos.map(async (id) => ({ url: await T.adresse(id), legende: y.n, couleur: couleur(y.c) }))))).filter((x) => x.url), textes: visibles(g).filter((y) => y.texte && !y.photos.some((id) => D.photos[id]?.ty === 'affiche')).map((y) => ({ texte: y.texte, qui: y.n })) }))),
    }),
  });
}
