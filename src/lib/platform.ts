/**
 * Ce que l'appareil sait faire. Sert a n'afficher que les reglages utiles et a
 * expliquer, appareil par appareil, pourquoi un reglage ne marche pas.
 */

export type Platform = 'iphone' | 'ipad' | 'android' | 'other';

function detect(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  // Depuis iPadOS 13, Safari se presente comme un Mac : seul l'ecran tactile le trahit.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ipad';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export const platform: Platform = detect();
export const isIOS = platform === 'iphone' || platform === 'ipad';

/** `navigator.vibrate` : absent sur iPhone et iPad, quel que soit le navigateur. */
export const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
