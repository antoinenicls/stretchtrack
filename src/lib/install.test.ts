import { describe, expect, it } from 'vitest';
import { INSTALL_SNOOZE_MS, installSnoozed, isIOSSafari } from './install';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

describe('isIOSSafari', () => {
  it('reconnait Safari sur iPhone', () => {
    expect(isIOSSafari(IPHONE_SAFARI, 5)).toBe(true);
  });

  it('reconnait un iPad qui se declare Mac, grace a l’ecran tactile', () => {
    expect(isIOSSafari(MAC_SAFARI, 5)).toBe(true);
    expect(isIOSSafari(MAC_SAFARI, 0)).toBe(false);
  });

  it('ecarte les autres navigateurs iOS et Android', () => {
    expect(isIOSSafari(IPHONE_CHROME, 5)).toBe(false);
    expect(isIOSSafari(ANDROID_CHROME, 5)).toBe(false);
  });
});

describe('installSnoozed', () => {
  const now = 1_800_000_000_000;

  it('jamais ecartee : l’invitation peut s’ouvrir', () => {
    expect(installSnoozed(null, now)).toBe(false);
  });

  it('ecartee il y a moins de deux semaines : elle attend', () => {
    expect(installSnoozed(now - INSTALL_SNOOZE_MS + 1000, now)).toBe(true);
  });

  it('ecartee il y a plus de deux semaines : elle revient', () => {
    expect(installSnoozed(now - INSTALL_SNOOZE_MS - 1000, now)).toBe(false);
  });
});
