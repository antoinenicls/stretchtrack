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

  it('reglages d’avant le theme sombre : tout est garde, le theme suit le telephone', () => {
    // Forme exacte des reglages enregistres avant l'ajout de `theme`.
    const { theme: _absent, ...before } = { ...DEFAULT_SETTINGS, sound: false, transitionSec: 12, dailyGoal: 3 };
    const old = {
      exercises: [{ id: 'x', name: 'Ischios', category: 'ischios', holdSec: 30, sides: 'both', notes: '' }],
      settings: before,
      whatsNewSeen: ['a'],
    };
    const merged = mergePersisted(old, current);
    expect(merged.exercises).toEqual(old.exercises);
    expect(merged.settings).toEqual({ ...before, theme: 'system' });
  });

  it('un theme choisi est garde, une valeur inconnue retombe sur « système »', () => {
    expect(mergePersisted({ settings: { theme: 'dark' } }, current).settings.theme).toBe('dark');
    expect(mergePersisted({ settings: { theme: 'light' } }, current).settings.theme).toBe('light');
    expect(mergePersisted({ settings: { theme: 'sepia' } }, current).settings.theme).toBe('system');
  });

  it('garde la date de refus enregistree', () => {
    const merged = mergePersisted({ installPromptDismissedAt: 1234, whatsNewSeen: [] }, current);
    expect(merged.installPromptDismissedAt).toBe(1234);
  });
});

describe('deleteDone', () => {
  it('retire la seance du calendrier et recale « faite il y a… »', async () => {
    const { useStore } = await import('./store');
    const routine = useStore.getState().routines[0]!;
    useStore.setState({
      history: [
        { id: 'a', routineId: routine.id, name: routine.name, at: 1000, durationMs: 1, exercises: 1 },
        { id: 'b', routineId: routine.id, name: routine.name, at: 2000, durationMs: 1, exercises: 1 },
      ],
      routines: useStore.getState().routines.map((r) => (r.id === routine.id ? { ...r, lastDoneAt: 2000 } : r)),
    });
    useStore.getState().deleteDone('b');
    expect(useStore.getState().history.map((h) => h.id)).toEqual(['a']);
    expect(useStore.getState().routines[0]!.lastDoneAt).toBe(1000);
    useStore.getState().deleteDone('a');
    expect(useStore.getState().history).toEqual([]);
    expect(useStore.getState().routines[0]!.lastDoneAt).toBeUndefined();
  });
});
