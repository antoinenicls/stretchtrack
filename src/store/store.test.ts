import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, mergePersisted } from './store';

describe('mergePersisted', () => {
  // Etat neuf, reduit aux champs utiles au test.
  const current = {
    exercises: [],
    routines: [],
    settings: DEFAULT_SETTINGS,
    session: null,
    whatsNewSeen: ['a', 'b'],
    installPromptDismissedAt: null as number | null,
  };

  it('donnees enregistrees avant l’invitation a installer : rien ne se perd, le champ prend sa valeur par defaut', () => {
    const old = {
      exercises: [{ id: 'x', name: 'Ischios', category: 'ischios', holdSec: 30, sides: 'both', notes: '' }],
      routines: [{ id: 'r', name: 'Matin', items: [{ id: 'i', exerciseId: 'x', holdSec: 45, reps: 2, notes: 'doux' }] }],
      settings: { ...DEFAULT_SETTINGS, sound: false, transitionSec: 12 },
      session: null,
      whatsNewSeen: ['a'],
    };

    const merged = mergePersisted(old, current);

    expect(merged.exercises).toEqual(old.exercises);
    expect(merged.routines).toEqual(old.routines);
    expect(merged.settings).toEqual(old.settings);
    expect(merged.whatsNewSeen).toEqual(['a']);
    expect(merged.installPromptDismissedAt).toBeNull();
  });

  it('garde la date de refus enregistree', () => {
    const merged = mergePersisted({ installPromptDismissedAt: 1234, whatsNewSeen: [] }, current);
    expect(merged.installPromptDismissedAt).toBe(1234);
  });
});
