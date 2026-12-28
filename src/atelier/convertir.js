/* Faire des étapes à partir d'autre chose : la banque, un quiz de Rémy, une liste collée, un circuit d'À bicyclette. Aucune interface ici. */
import { identifiant } from '../noyau/dom.js';
import { nouvelleEtape, nouveauParcours, nettoyer } from '../noyau/format.js';
import { nombre } from '../noyau/texte.js';
import { depuisB64 } from '../noyau/paquet.js';

/* ---------- Une énigme de la banque → des façons de répondre ----------
   Énigme : { q question, x explication, t type, p propositions, b bonnes, libre, lb écritures acceptées, r nombre, u unité, cibles, geste, i indices, img } */
export function versFacons(e, image = null) {
  const f = (type, points, champs) => ({ id: identifiant(5), type, points, ...champs });
  const p = (e.p || []).map(String);
  if (e.t === 'choix') {
    const qcm = f('choix', e.libre ? 5 : 10, { propositions: p.slice(0, 6), images: (e.pi || []).slice(0, 6), bonnes: (e.b || []).slice(), multiple: (e.b || []).length > 1 && e.toutes !== false, melanger: p.length > 2, tousBons: false });
    if (!e.libre) return [qcm];
    return [f('libre', 10, { bonnes: e.lb?.length ? e.lb.slice() : (e.b || []).map((i) => p[i]), tolerance: true }), qcm];
  }
  if (e.t === 'libre') return [f('libre', 10, { bonnes: (e.b?.length ? e.b : e.r != null ? [String(e.r).replace('.', ',')] : ['']).map(String), tolerance: true })];
  if (e.t === 'estimation') return [f('estimation', 10, { bonne: e.r != null ? String(e.r).replace('.', ',') : '', unite: e.u || '', marge: e.marge || 10 })];
  if (e.t === 'ordre') return [f('ordre', 10, { elements: p.slice(0, 8), images: [] })];
  if (e.t === 'trouver') return [f('trouver', 10, { image, geste: e.geste || 'toucher', cibles: structuredClone(e.cibles || []) })];
  if (e.t === 'cadenas') return [f('cadenas', 10, { code: e.code || '' })];
  if (e.t === 'photo') return [f('photo', 10, { face: 'arriere', nombre: 1, legende: false, validation: 'honneur' })];
  if (e.t === 'legende') return [f('legende', 10, { face: e.face || 'avant', amorce: '', validation: 'vote' })];
  if (e.t === 'alphabet') return [f('alphabet', 15, { mot: e.mot || '', validation: 'vote' })];
  if (e.t === 'dessin') return [f('dessin', 10, { image: null, validation: 'vote' })];
  if (e.t === 'texte') return [f('texte', 10, { max: 140, validation: 'vote' })];
  return [f('libre', 10, { bonnes: [''], tolerance: true })];
}
/* Poser une énigme dans une étape, sans toucher à son lieu */
export function poserEnigme(etape, e, image = null) {
  etape.question = e.q;
  if (e.x) etape.explication = e.x;
  etape.repondre = versFacons(e, image);
  etape.enchainer = false;
  if (e.i?.length) etape.indices = e.i.map((t) => ({ texte: t, cout: 2 }));
  etape.medias = etape.medias.filter((m) => !m.banque); // l'image de l'énigme d'avant
  if (image && e.t !== 'trouver') etape.medias = [...etape.medias, { id: identifiant(6), type: 'image', media: image, moment: 'consigne', effet: 'aucun', debut: 0, fin: 0, texte: '', url: '', animation: 'coffre', auto: true, banque: true }];
  return etape;
}
/* Et l'inverse, pour ranger une étape dans sa propre banque */
export function depuisEtape(e) {
  const m = e.repondre[0] || {}, r = { q: e.question.trim(), x: e.explication.trim() || undefined, n: 2, cat: 'Mes énigmes', i: e.indices.map((i) => i.texte).filter(Boolean) };
  const qcm = e.repondre.find((x) => x.type === 'choix'), libre = e.repondre.find((x) => x.type === 'libre');
  if (qcm) Object.assign(r, { t: 'choix', p: qcm.propositions.filter((p) => p.trim()), b: qcm.bonnes, ...(libre ? { libre: 1, lb: libre.bonnes.filter((b) => b.trim()) } : {}) });
  else if (m.type === 'libre') Object.assign(r, { t: 'libre', b: m.bonnes.filter((b) => b.trim()) });
  else if (m.type === 'estimation') Object.assign(r, { t: 'estimation', r: nombre(m.bonne) ?? undefined, u: m.unite, marge: m.marge });
  else if (m.type === 'ordre') Object.assign(r, { t: 'ordre', p: m.elements.filter((x) => x.trim()) });
  else if (m.type === 'cadenas') Object.assign(r, { t: 'cadenas', code: m.code });
  else if (m.type === 'alphabet') Object.assign(r, { t: 'alphabet', mot: m.mot || undefined });
  else if (['photo', 'dessin', 'texte', 'legende'].includes(m.type)) r.t = m.type;
  else r.t = 'libre';
  return r;
}

/* ---------- Une liste collée ----------
   Des blocs séparés par une ligne vide :            ou une question par ligne :
     En quelle année ? (la question)                   Capitale de l'Italie ? = Rome
     * 1887            (bonne proposition)             Capitale de l'Italie ? | *Rome | Milan | Naples
     - 1987            (autre proposition)             (ou des colonnes copiées d'un tableur : question, réponse, autres choix)
     = 1887 / mille huit cent… (réponse à écrire)
     ? Levez les yeux  (indice)
     > C'est la date…  (explication) */
export function lireListe(texte) {
  const brut = String(texte || '').replace(/\r/g, '').replace(/\u00a0/g, ' ').trim();
  if (!brut) return [];
  const tableur = brut.split('\n').filter((l) => l.trim()).every((l) => l.includes('\t'));
  if (tableur) return brut.split('\n').filter((l) => l.trim()).map((l) => { const [q, r, ...autres] = l.split('\t').map((x) => x.trim()); return autres.some(Boolean) ? enChoix(q, [r, ...autres.filter(Boolean)], [0]) : enLibre(q, r); }).filter((x) => x?.q);
  const blocs = /\n\s*\n/.test(brut) ? brut.split(/\n\s*\n+/) : regrouper(brut);
  return blocs.map(lireBloc).filter(Boolean);
}
const MARQUE = /^\s*(?:[*=?>✓✔☑+]|-(?!\d)|•|\(x\)|\[x\]|\[ \]|\( \)|[A-Fa-f][).:]\s|(?:réponse|reponse|rép|rep|r|indice|aide|explication|note|solution)s?\s*:)/i;
/* Sans ligne vide : une nouvelle question commence à chaque ligne qui n'est ni proposition, ni réponse, ni indice */
function regrouper(t) {
  const r = [];
  for (const l of t.split('\n')) { if (!l.trim()) continue; if (MARQUE.test(l) && r.length) r[r.length - 1] += '\n' + l; else r.push(l); }
  return r;
}
const sansNumero = (t) => t.replace(/^\s*(?:question\s*)?\d{1,3}\s*[).:°–-]\s+/i, '').trim();
const enLibre = (q, r) => (r ? { q: sansNumero(q), t: 'libre', b: String(r).split(/\s+(?:\/|ou)\s+|\s*\|\s*/).map((x) => x.trim()).filter(Boolean) } : null);
const enChoix = (q, p, b) => ({ q: sansNumero(q), t: 'choix', p: p.slice(0, 6), b: b.length ? b : [] });
function lireBloc(bloc) {
  const lignes = bloc.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lignes.length) return null;
  const p = [], b = [], q = [], x = [], ind = [];
  let libre = '';
  for (const [k, l] of lignes.entries()) {
    let m;
    if (k === 0 && lignes.length === 1) {
      // Tout sur une ligne
      if ((m = l.match(/^(.+?)\s*\|\s*(.+)$/))) { const c = m[2].split('|').map((y) => y.trim()).filter(Boolean); if (c.length > 1) { const bons = c.map((y, i) => (/^[*✓✔]/.test(y) ? i : -1)).filter((i) => i >= 0); return enChoix(m[1], c.map((y) => y.replace(/^[*✓✔]\s*/, '')), bons.length ? bons : [0]); } return enLibre(m[1], c[0]); }
      if ((m = l.match(/^(.+?\?)\s*(?:=|→|->|:)?\s*(\S.*)$/)) || (m = l.match(/^(.+?)\s*(?:=|→|->)\s*(\S.*)$/))) return enLibre(m[1], m[2]);
      return { q: sansNumero(l), t: 'libre', b: [''], vide: 1 };
    }
    if (k === 0) { q.push(l); continue; }
    if ((m = l.match(/^(?:=|(?:réponse|reponse|rép|rep|r|solution)s?\s*:)\s*(.+)$/i))) libre = m[1];
    else if ((m = l.match(/^(?:\?|(?:indice|aide)s?\s*\d*\s*:)\s*(.+)$/i))) ind.push(m[1]);
    else if ((m = l.match(/^(?:>|(?:explication|note)s?\s*:)\s*(.+)$/i))) x.push(m[1]);
    else if ((m = l.match(/^(?:[*✓✔☑+]|\(x\)|\[x\])\s*(.+)$/i))) { b.push(p.length); p.push(m[1].replace(/^[A-Fa-f][).:]\s+/, '')); } else if ((m = l.match(/^(?:-|•|\[ \]|\( \)|[A-Fa-f][).:]\s)\s*(.+)$/))) { const bon = /\s*[*✓✔]$|\s*\((?:bonne|vrai|juste|x)\)$/i.test(m[1]); if (bon) b.push(p.length); p.push(m[1].replace(/\s*[*✓✔]$|\s*\((?:bonne|vrai|juste|x)\)$/i, '')); } else if (p.length || libre) x.push(l); else q.push(l);
  }
  const r = p.length >= 2 ? { ...enChoix(q.join('\n'), p, b), ...(libre && !b.length ? (() => { const L = libre.trim(), i = /^[A-Fa-f]$/.test(L) ? L.toUpperCase().charCodeAt(0) - 65 : p.findIndex((y) => y.toLowerCase() === L.toLowerCase()); return { b: i >= 0 && i < p.length ? [i] : [] }; })() : libre ? { libre: 1, lb: libre.split(/\s+(?:\/|ou)\s+|\s*\|\s*/) } : {}) } : enLibre(q.join('\n'), libre) || { q: sansNumero(q.join('\n')), t: 'libre', b: [''], vide: 1 };
  if (x.length) r.x = x.join('\n');
  if (ind.length) r.i = ind;
  if (r.t === 'choix' && !r.b.length) r.vide = 1;
  return r;
}

/* ---------- Un quiz exporté du Quiz ---------- */
const deData = (d) => { const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(d || ''); if (!m) return null; return { mime: m[1], octets: m[2] ? depuisB64(m[3]) : new TextEncoder().encode(decodeURIComponent(m[3])) }; };
/* fichiers : Map(nom → octets) quand le quiz arrive en zip. Rend [{ titre, enigmes: [{…, image:{mime,octets}, son:{…}}], ignorees }] */
export function lireQuiz(j, fichiers = new Map()) {
  const zs = Array.isArray(j?.quizzes) ? j.quizzes : Array.isArray(j?.questions) ? [j] : Array.isArray(j) ? [{ title: 'Questions', questions: j }] : [];
  const trouver = (v) => { if (typeof v !== 'string' || !v) return null; if (v.startsWith('data:')) return deData(v); const n = v.split('/').pop().split('?')[0], o = fichiers.get(n) || fichiers.get(decodeURIComponent(n)); return o ? { octets: o, mime: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', mp4: 'video/mp4' }[n.split('.').pop().toLowerCase()] || 'application/octet-stream', nom: n } : null; };
  return zs.map((z) => {
    const r = { titre: String(z.title || z.titre || 'Quiz'), groupe: String(z.group || ''), enigmes: [], ignorees: 0 };
    for (const q of z.questions || []) {
      const a = (q.answers || q.reponses || []).map((x) => String(x ?? '').trim()), cor = [].concat(q.correct ?? []).map(Number).filter((i) => a[i] !== undefined);
      const e = { q: String(q.text || q.question || '').replace(/'/g, '’').trim(), x: q.note ? String(q.note) : undefined, image: trouver(q.image), devoile: ['pixel', 'blur', 'zoom'].includes(q.reveal) ? { pixel: 'pixel', blur: 'flou', zoom: 'zoom' }[q.reveal] : undefined };
      const son = q.media?.kind === 'audio' || q.media?.file ? trouver(q.media?.file || q.media?.src) : null;
      if (son) e.son = { ...son, debut: +q.media.start || 0, fin: +q.media.end || 0 };
      const T = q.type || 'choice';
      if (T === 'choice' || T === 'buzz' || T === 'traitor') {
        if (a.filter(Boolean).length < 2) { if (a[0] && T === 'buzz') Object.assign(e, { t: 'libre', b: [a[0]] }); else { r.ignorees++; continue; } } else Object.assign(e, { t: 'choix', p: a, b: cor, images: (q.aimg || []).map(trouver) }, q.poll ? { sondage: 1 } : {});
      } else if (T === 'number') Object.assign(e, { t: 'estimation', r: +q.answer, u: q.unit || '' });
      else if (T === 'order') Object.assign(e, { t: 'ordre', p: a.filter(Boolean) });
      else if ((T === 'pin' || T === 'circle') && e.image) Object.assign(e, { t: 'trouver', geste: { tap: 'toucher', circle: 'entourer', cross: 'barrer' }[q.mark] || (T === 'pin' ? 'toucher' : 'entourer'), cibles: (q.targets?.length ? q.targets : [{ ...q.target, r: 0.06 }]).map((c) => ({ x: +c.x, y: +c.y, r: +(c.r || 0.05) })) });
      else if (T === 'draw') e.t = 'dessin'; else if (T === 'text' || T === 'improv') e.t = 'texte'; else if (T === 'photo') e.t = 'photo'; else { r.ignorees++; continue; }
      if (!e.q && !e.image) { r.ignorees++; continue; }
      r.enigmes.push(e);
    }
    return r;
  }).filter((z) => z.enigmes.length);
}

/* ---------- Un circuit d'À bicyclette ---------- */
export const estCircuit = (j) => j && Array.isArray(j.etapes) && j.format !== 'rallye' && j.etapes.some((e) => Number.isFinite(e?.lat));
export function lireCircuit(j) {
  const P = nouveauParcours('balade'), en = {};
  Object.assign(P, { titre: j.titre || '', sousTitre: j.sousTitre || '', intro: j.intro || '', auteur: j.office || '' });
  P.fiche.difficulte = j.niveau || 'Facile';
  P.fiche.age = j.public || '';
  P.etapes = j.etapes.map((e) => {
    const x = nouvelleEtape(P, { nom: e.nom || '', lieu: e.lieu || '', position: Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon, rayon: 30 } : null, aller: '', question: '', explication: [e.texte, e.remarque, e.pratique].filter(Boolean).join('\n\n') });
    if (e.quiz) { x.question = e.quiz.question; x.repondre = [{ id: identifiant(5), type: 'choix', points: 10, propositions: (e.quiz.reponses || []).slice(0, 6), images: [], bonnes: [e.quiz.bonne || 0], multiple: false, melanger: true, tousBons: false }]; }
    if (e.en) { if (e.en.nom) en[`e.${x.id}.nom`] = e.en.nom; const tx = [e.en.texte, e.en.remarque, e.en.pratique].filter(Boolean).join('\n\n'); if (tx) en[`e.${x.id}.explication`] = tx; if (e.en.quiz) { en[`e.${x.id}.question`] = e.en.quiz.question; if (x.repondre[0]) en[`e.${x.id}.${x.repondre[0].id}.propositions`] = (e.en.quiz.reponses || []).join(' | '); } }
    return x;
  });
  if (j.en) { if (j.en.titre) en.titre = j.en.titre; if (j.en.sousTitre) en.sousTitre = j.en.sousTitre; if (j.en.intro) en.intro = j.en.intro; }
  if (Object.keys(en).length) P.traductions = { en };
  if (j.fin) { const b = P.fin.blocs.find((x) => x.type === 'texte'); if (b) Object.assign(b, { titre: j.fin.titre || b.titre, texte: j.fin.texte || '' }); if (j.en?.fin && b) { if (j.en.fin.titre) en[`f.${b.id}.titre`] = j.en.fin.titre; if (j.en.fin.texte) en[`f.${b.id}.texte`] = j.en.fin.texte; } }
  return nettoyer(P);
}
