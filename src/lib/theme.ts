/**
 * Theme clair / sombre.
 *
 * Le choix (`settings.theme`) vaut `system` par defaut : l'app suit le reglage
 * du telephone et bascule avec lui (mode sombre programme le soir, etc.).
 * Le theme applique est une classe `dark` sur <html> ; les couleurs, elles,
 * sont des variables CSS (voir `styles/index.css`).
 *
 * Un petit script dans `index.html` pose la meme classe avant le premier
 * affichage, pour eviter un flash blanc a l'ouverture en sombre. Il lit la
 * meme cle de stockage : garder les deux en accord.
 */
import type { ThemePref } from '@/types';

export const THEME_PREFS: readonly ThemePref[] = ['system', 'light', 'dark'];

/** Couleur de la barre d'etat / du navigateur, egale au fond de l'ecran. */
const BAR_COLOR = { light: '#ffffff', dark: '#000000' } as const;

export function isThemePref(v: unknown): v is ThemePref {
  return typeof v === 'string' && (THEME_PREFS as readonly string[]).includes(v);
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  if (pref === 'system') return systemDark ? 'dark' : 'light';
  return pref;
}

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function applyTheme(pref: ThemePref): void {
  const theme = resolveTheme(pref, media?.matches ?? false);
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme]);
}

/**
 * Applique le theme maintenant, puis a chaque changement du choix ou du
 * reglage du telephone.
 */
export function watchTheme(getPref: () => ThemePref, subscribe: (cb: () => void) => void): void {
  let last = getPref();
  applyTheme(last);
  subscribe(() => {
    const pref = getPref();
    if (pref === last) return;
    last = pref;
    applyTheme(pref);
  });
  media?.addEventListener('change', () => applyTheme(getPref()));
}
