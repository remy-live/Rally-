/* L'album de l'équipe : ses photos, son chemin, ses réponses. Tout vient du téléphone, rien n'est envoyé. */
import { t, tn, langueActive } from '../noyau/langue.js';
import { distanceTexte, dureeTexte } from '../noyau/texte.js';
import { pointsDe } from '../noyau/trace.js';
import { voirAlbum } from '../noyau/album-vue.js';
import { QUETES } from '../quetes/catalogue.js';
import { surprisesTrouvees } from './surprises.js';
import * as M from './partie.js';

export async function albumEquipe(jeu) {
  const { P, partie } = jeu, b = M.bilan(P, partie), l = (await jeu.album.toutes().catch(() => [])).filter((x) => x.prete), couvertures = l.filter((x) => x.type !== 'dessin').reverse();
  const adresses = (await Promise.all(couvertures.slice(0, 12).map((x) => jeu.album.adresse(x.id)))).filter(Boolean), defaut = jeu.media(P.image) || jeu.media(P.etapes.find((e) => e.photo)?.photo), photos = adresses.length ? [...adresses, ...(defaut ? [defaut] : [])] : [defaut].filter(Boolean);
  return voirAlbum({ titre: [P.titre, partie.equipe.nom].filter(Boolean).join(' · ') || t('Notre rallye'), auteur: partie.equipe.nom, photos, donnees: () => donnees(jeu, b, l, photos[0]) });
}
async function donnees(jeu, b, l, photo) {
  const { P, partie } = jeu, d = jeu.gps.parcouru(), dehors = d >= 40, trouvees = surprisesTrouvees(jeu), adresse = (x) => jeu.album.adresse(x.id);
  const textesDe = (o, ref) => (partie.preuves || []).filter((x) => x.o === o && x.ref === ref && x.texte).map((x) => ({ texte: x.texte })), de = async (o, ref) => (await Promise.all(l.filter((x) => x.o === o && x.ref === ref).map(async (x) => ({ url: await adresse(x), legende: x.legende || '', ecrite: x.type === 'affiche' })))).filter((x) => x.url);
  const ordre = [...partie.ordre, ...Object.keys(partie.etapes).filter((id) => !partie.ordre.includes(id) && jeu.finie(id))], sections = [];
  for (const id of ordre) {
    const e = M.etapeDe(P, id), s = partie.etapes[id];
    if (!e || !s || s.etat === 'nouvelle') continue;
    const p = await de('e', id), sienne = p.length ? p : [jeu.media(e.photo)].filter(Boolean).map((url) => ({ url }));
    sections.push({ numero: jeu.rang(id) || '★', titre: e.nom || t('Étape {n}', { n: jeu.rang(id) }), photos: sienne, textes: textesDe('e', id), texte: e.explication });
  }
  for (const q of P.quetes) { const p = await de('q', q.id), x = textesDe('q', q.id); if (p.length || x.length) sections.push({ titre: q.nom || t(QUETES[q.type]?.nom || 'Quête'), photos: p, textes: x }); }
  if (trouvees.length) sections.push(...trouvees.map((s, i) => ({ titre: i ? s.nom : s.nom || t('Surprise'), photos: [jeu.media(s.image)].filter(Boolean).map((url) => ({ url })), texte: s.texte })));
  const libres = await de('l', '');
  if (libres.length) sections.push({ titre: t('Nos photos'), photos: libres });
  const image = P.plan && jeu.media(P.plan.media);
  return {
    titre: P.titre, sousTitre: P.sousTitre, qui: partie.equipe.nom, couleur: partie.equipe.nom ? M.COULEURS_EQUIPE[partie.equipe.couleur]?.[0] : null, logo: jeu.media(P.habillage?.logo), photo,
    date: new Date(partie.debut).toLocaleDateString(langueActive() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
    chiffres: [[`${b.faites}/${partie.ordre.length}`, tn(b.faites, 'étape', 'étapes')], P.options.points && [b.total, tn(b.total, 'point', 'points')], [dureeTexte(b.duree), dehors ? t('de promenade') : t('de jeu')], dehors && [distanceTexte(d), t('à pied')], trouvees.length && [trouvees.length, tn(trouvees.length, 'surprise', 'surprises')]].filter(Boolean),
    carte: dehors || P.etapes.some((e) => e.position && jeu.finie(e.id)) ? { plan: image && { ...P.plan, image }, points: { etapes: P.etapes.filter((e) => e.position && jeu.finie(e.id)).map((e) => ({ p: e.position, n: jeu.rang(e.id) || '★' })), photos: l.filter((x) => x.lat != null && x.mini && x.o === 'l').slice(0, 10).map((x) => ({ p: { lat: x.lat, lon: x.lon }, url: x.mini })), trace: pointsDe(P.trace), pas: jeu.gps.pas() } } : null,
    sections,
  };
}
