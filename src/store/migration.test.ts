/**
 * Migration v2 -> v3 (historique des seances), de bout en bout : un
 * localStorage tel que l'ecrit la version en production, rempli de donnees,
 * ouvert avec le code actuel.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

const V2_STATE = {
  exercises: [
    { id: 'perso-1', name: 'Mon étirement', category: 'ischios', holdSec: 40, bothSides: true, notes: 'genou souple' },
  ],
  routines: [
    {
      id: 'r1',
      name: 'Matin',
      items: [{ id: 'i1', exerciseId: 'perso-1', holdSec: 45, reps: 2, notes: 'doux' }],
      lastDoneAt: new Date(2026, 11, 4, 8).getTime(),
    },
    { id: 'r2', name: 'Soir', items: [] },
  ],
  settings: {
    sound: false,
    chimeId: 'gong',
    countdownBeeps: false,
    vibration: true,
    transitionSec: 12,
    autoNext: true,
    keepAwake: false,
    ignoreSilentSwitch: false,
  },
  session: null,
  whatsNewSeen: ['2026-11-29-avis'],
  installPromptDismissedAt: 1234,
};

function stubStorage(initial: Record<string, string>) {
  const data = new Map(Object.entries(initial));
  const localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
  // zustand lit `window.localStorage` ; les tests tournent sous Node, sans fenetre.
  vi.stubGlobal('window', { localStorage });
  return data;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('migration v2 -> v3', () => {
  it('ouvre une base v2 sans rien perdre, et reprend la derniere seance dans l’historique', async () => {
    const data = stubStorage({ stretchtrack: JSON.stringify({ state: V2_STATE, version: 2 }) });
    vi.resetModules();
    const { useStore } = await import('./store');
    await useStore.persist.rehydrate();
    const s = useStore.getState();

    expect(s.exercises).toEqual(expect.arrayContaining(V2_STATE.exercises));
    expect(s.routines).toEqual(V2_STATE.routines);
    expect(s.settings).toMatchObject(V2_STATE.settings);
    expect(s.whatsNewSeen).toEqual(V2_STATE.whatsNewSeen);
    expect(s.installPromptDismissedAt).toBe(1234);

    // Nouveaux reglages : valeurs par defaut.
    expect(s.settings.setupSec).toBe(10);
    expect(s.settings.dailyGoal).toBe(1);

    // La seance deja faite apparait au calendrier ; celle jamais faite, non.
    expect(s.history).toHaveLength(1);
    expect(s.history[0]).toMatchObject({ routineId: 'r1', name: 'Matin', at: V2_STATE.routines[0]!.lastDoneAt });

    // Reecrite en v3, toujours complete.
    useStore.getState().updateSettings({ sound: true });
    const saved = JSON.parse(data.get('stretchtrack')!);
    expect(saved.version).toBe(3);
    expect(saved.state.routines).toEqual(V2_STATE.routines);
    expect(saved.state.history).toHaveLength(1);
  });

  it('une base deja en v3 garde son historique tel quel', async () => {
    const history = [{ id: 'h', routineId: 'r1', name: 'Matin', at: 5, durationMs: 60_000, exercises: 1 }];
    stubStorage({ stretchtrack: JSON.stringify({ state: { ...V2_STATE, history }, version: 3 }) });
    vi.resetModules();
    const { useStore } = await import('./store');
    await useStore.persist.rehydrate();
    expect(useStore.getState().history).toEqual(history);
  });
});
