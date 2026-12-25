/* Habiller la page avec le thème d'un parcours */
import { themeDe } from '../../donnees/themes.js';
import { luminance, encreSur } from './images.js';

export function variablesDe(theme) {
  const T = themeDe(theme), sombre = luminance(T.fond) < 0.18;
  return {
    T, sombre,
    vars: {
      '--fond': T.fond, '--surface': T.surface, '--surface2': T.surface2, '--trait': T.trait, '--texte': T.texte, '--doux': T.doux, '--accent': T.accent, '--sur-accent': encreSur(T.accent),
      '--vif': T.vif, '--sur-vif': encreSur(T.vif), '--ok': T.ok, '--sur-ok': encreSur(T.ok), '--ko': T.ko, '--sur-ko': encreSur(T.ko), ...(T.police ? { '--police-titre': T.police } : {}),
    },
  };
}
export function appliquerTheme(theme, el = document.documentElement) {
  const { T, vars, sombre } = variablesDe(theme);
  el.style.removeProperty('--police-titre');
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  el.style.setProperty('color-scheme', sombre ? 'dark' : 'light');
  if (el === document.documentElement) {
    document.body.style.background = T.decor || '';
    document.body.classList.toggle('sans-courbes', !!T.decor);
    let m = document.querySelector('meta[name=theme-color]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); }
    m.content = /^#/.test(T.surface) ? T.surface : T.fond;
  }
  return T;
}
