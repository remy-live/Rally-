/* Les signes de Rallye, empruntés à la course d'orientation : la balise blanche et orange, les cercles du tracé, les coups de pince. */
import { svg } from './dom.js';

/* La balise : une toile carrée coupée en diagonale */
export const logo = (taille = 34) => svg('0 0 48 48', '<path d="M24 2v7" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M6 9h36v36H6z" fill="#fff"/><path d="M42 9v36H6z" fill="#e8590c"/><path d="M6 9h36v36H6z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>', { width: taille, height: taille, class: 'logo', 'aria-hidden': 'true' });

/* Motifs de pince : chaque étape a le sien, comme sur un vrai carton de contrôle (grille de 5 × 5 pointes) */
const PINCES = ['0001000100111110010001000', '1000101010001000101010001', '0010000100111110010000100', '1111100000111110000011111', '1000101010001000010000100', '1111110001100011000111111', '0010001010100010101000100', '1000011000111001111011111', '1111100001000010000100001', '0111010001000100010000100', '1000110001111111000110001', '1111000010001110000111110', '0010001110101010010000100', '1000001000001000001000001', '1101110001000001000111011', '0111010001111111000110001', '1010101010101010101010101', '0000000000101010000000000', '1111100010001000100011111', '1000111011101011000110001'];
export const motifPince = (n) => PINCES[((n % PINCES.length) + PINCES.length) % PINCES.length];
export function pince(n, taille = 26) {
  const m = motifPince(n);
  let d = '';
  for (let i = 0; i < 25; i++) if (m[i] === '1') d += `<circle cx="${10 + (i % 5) * 20}" cy="${10 + Math.floor(i / 5) * 20}" r="6.4"/>`;
  return svg('0 0 100 100', d, { width: taille, height: taille, fill: 'currentColor', class: 'pince', 'aria-hidden': 'true' });
}

/* Triangle de départ, cercle numéroté, double cercle d'arrivée */
export function repere(quoi, taille = 40, classe = '') {
  const c = quoi === 'depart' ? '<path d="M20 5 36 33H4z" fill="var(--surface)" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/>'
    : quoi === 'fin' ? '<circle cx="20" cy="20" r="16.4" fill="var(--surface)" stroke="currentColor" stroke-width="3"/><circle cx="20" cy="20" r="10" fill="none" stroke="currentColor" stroke-width="3"/>'
      : `<circle cx="20" cy="20" r="16.4" fill="var(--rond,var(--surface))" stroke="currentColor" stroke-width="3.4"/><text x="20" y="27" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="${String(quoi).length > 1 ? 19 : 21}" fill="var(--rond-texte,currentColor)">${Number(quoi) || ''}</text>`;
  return svg('0 0 40 40', c, { width: taille, height: taille, class: `repere ${classe}`.trim(), 'aria-hidden': 'true' });
}
