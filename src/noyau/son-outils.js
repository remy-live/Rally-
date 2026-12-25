/* Outils de l'Atelier pour les sons : durée, forme d'onde, découpe d'un MP3 sans perte, dictée enregistrée. */

let ctx;
const contexte = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());

/* octets → { duree, pics: [0..1] } */
export async function analyser(octets, nb = 160) {
  const copie = octets.slice().buffer;
  const a = await contexte().decodeAudioData(copie);
  const d = a.getChannelData(0), pas = Math.max(1, Math.floor(d.length / nb)), pics = [];
  for (let i = 0; i < nb; i++) {
    let m = 0;
    for (let k = i * pas; k < Math.min(d.length, (i + 1) * pas); k += 8) m = Math.max(m, Math.abs(d[k]));
    pics.push(m);
  }
  const haut = Math.max(0.01, ...pics);
  return { duree: a.duration, pics: pics.map((p) => p / haut) };
}

/* ---------- Découpe d'un MP3 : on garde les trames entre deux instants ---------- */
const DEBITS = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
const FREQ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
export function trames(o) {
  let i = 0;
  if (o[0] === 0x49 && o[1] === 0x44 && o[2] === 0x33) i = 10 + ((o[6] & 127) << 21 | (o[7] & 127) << 14 | (o[8] & 127) << 7 | (o[9] & 127)); // étiquette ID3
  const r = [];
  let t = 0;
  while (i + 4 < o.length) {
    if (o[i] !== 0xff || (o[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const v = (o[i + 1] >> 3) & 3, couche = (o[i + 1] >> 1) & 3, br = o[i + 2] >> 4, sr = (o[i + 2] >> 2) & 3, pad = (o[i + 2] >> 1) & 1;
    if (v === 1 || couche !== 1 || !br || br === 15 || sr === 3) { i++; continue; }
    const debit = DEBITS[v === 3 ? 3 : 2][br] * 1000, f = FREQ[v][sr], ech = v === 3 ? 1152 : 576;
    const taille = Math.floor((ech / 8) * debit / f) + pad;
    if (taille < 24 || i + taille > o.length + 4) break;
    r.push({ i, taille, t });
    t += ech / f;
    i += taille;
  }
  return { liste: r, duree: t };
}
export function couperMp3(octets, debut, fin) {
  const { liste, duree } = trames(octets);
  if (liste.length < 10) return null;
  const f = fin || duree;
  // La première trame peut être une trame d'information (Xing/Info) : on la laisse de côté
  const g = liste.filter((x, k) => k > 0 && x.t >= debut - 0.06 && x.t < f + 0.06);
  if (!g.length) return null;
  const n = g.reduce((s, x) => s + x.taille, 0), r = new Uint8Array(n);
  let p = 0;
  for (const x of g) { r.set(octets.subarray(x.i, x.i + x.taille), p); p += x.taille; }
  return r;
}

/* ---------- Enregistrer une voix : WAV mono 16 kHz, lisible par tous les téléphones ---------- */
export async function enregistrer() {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const m = new MediaRecorder(flux), morceaux = [];
  m.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const arret = new Promise((ok) => { m.onstop = ok; });
  m.start(250);
  return {
    annuler() { m.onstop = null; if (m.state !== 'inactive') m.stop(); flux.getTracks().forEach((t) => t.stop()); },
    async finir() {
      if (m.state !== 'inactive') m.stop();
      await arret;
      flux.getTracks().forEach((t) => t.stop());
      const b = await new Blob(morceaux, { type: m.mimeType }).arrayBuffer();
      return enWav(await contexte().decodeAudioData(b));
    },
  };
}
export async function enWav(a, freq = 16000) {
  const n = Math.max(1, Math.ceil(a.duration * freq)), h = new OfflineAudioContext(1, n, freq), s = h.createBufferSource();
  s.buffer = a;
  s.connect(h.destination);
  s.start();
  const d = (await h.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const t = (p, c) => [...c].forEach((x, i) => v.setUint8(p + i, x.charCodeAt(0)));
  t(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, freq, true); v.setUint32(28, freq * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, d.length * 2, true);
  let max = 0.001;
  for (const x of d) max = Math.max(max, Math.abs(x));
  const gain = Math.min(4, 0.9 / max);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i] * gain)) * 32767, true);
  return { octets: new Uint8Array(v.buffer), duree: a.duration };
}
