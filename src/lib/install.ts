/**
 * Quand inviter a installer l'app sur l'ecran d'accueil (voir
 * `features/install/IOSInstallPrompt.tsx`). Fonctions pures, pour les tester
 * sans navigateur.
 */

/** Ecartee, l'invitation ne revient pas avant deux semaines. */
export const INSTALL_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Safari sur iPhone ou iPad.
 *
 * Chrome, Firefox et Edge sur iOS sont ecartes : le menu Partager n'y est pas
 * au meme endroit, et les instructions seraient fausses. Un iPad recent se
 * declare « Macintosh » ; c'est l'ecran tactile qui le distingue d'un Mac.
 */
export function isIOSSafari(userAgent: string, maxTouchPoints: number): boolean {
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  return ios && !/CriOS|FxiOS|EdgiOS/i.test(userAgent);
}

/** Ecartee il y a moins de deux semaines. */
export function installSnoozed(dismissedAt: number | null, now: number): boolean {
  return dismissedAt !== null && now - dismissedAt < INSTALL_SNOOZE_MS;
}
