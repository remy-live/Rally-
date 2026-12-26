/* La bibliothèque de cartes ne se charge que lorsqu'un écran en a besoin. */
import { h } from './dom.js';

let lib = null;
export function chargerCarte() {
  return (lib ||= new Promise((ok, non) => {
    if (window.maplibregl) return ok(window.maplibregl);
    document.head.append(h('link', { rel: 'stylesheet', href: new URL('../../lib/maplibre-gl.css', import.meta.url).href }));
    const s = h('script', { src: new URL('../../lib/maplibre-gl.js', import.meta.url).href });
    s.onload = () => ok(window.maplibregl);
    s.onerror = () => { lib = null; s.remove(); non(new Error('carte')); };
    document.head.append(s);
  }));
}
