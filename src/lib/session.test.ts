import { describe, expect, it } from 'vitest';
import type { Exercise, Routine, Settings } from '@/types';
import { catchUp, createSession, elapsedMs, estimateSec, pause, remainingMs, start, stepLabel, toggleDone } from './session';

const exercises: Exercise[] = [
  { id: 'a', name: 'A', category: 'dos', holdSec: 30, bothSides: false, notes: 'note A' },
  { id: 'b', name: 'B', category: 'dos', holdSec: 30, bothSides: true, notes: '' },
];
const routine: Routine = {
  id: 'r',
  name: 'R',
  items: [
    { id: '1', exerciseId: 'a', holdSec: 20, reps: 2, notes: '' },
    { id: '2', exerciseId: 'b', holdSec: 10, reps: 1, notes: 'perso' },
  ],
};
const settings: Settings = {
  sound: true,
  chimeId: 'cloche',
  countdownBeeps: true,
  vibration: true,
  transitionSec: 5,
  autoNext: false,
  keepAwake: true,
  ignoreSilentSwitch: true,
};

describe('session', () => {
  it('fige les exercices et leurs consignes', () => {
    const s = createSession(routine, exercises, 0)!;
    expect(s.items.map((i) => i.notes)).toEqual(['note A', 'perso']);
    expect(s.remainingMs).toBe(20_000);
  });

  it('met en pause et reprend sans perdre de temps', () => {
    let s = start(createSession(routine, exercises, 0)!, 1000);
    s = pause(s, 6000);
    expect(remainingMs(s, 99_999)).toBe(15_000);
    s = start(s, 10_000);
    expect(s.endsAt).toBe(25_000);
  });

  it('enchaine repetitions et pauses, puis s’arrete sur l’exercice suivant', () => {
    let s = start(createSession(routine, exercises, 0)!, 0);
    // 20 s de maintien, 5 s de pause, 20 s de maintien.
    const r = catchUp(s, 45_000, settings);
    s = r.session;
    expect(r.events.map((e) => e.event)).toEqual(['step', 'go', 'exercise']);
    expect(r.events.map((e) => e.at)).toEqual([20_000, 25_000, 45_000]);
    expect(s.items[0]!.done).toBe(true);
    expect(s.current).toBe(1);
    expect(s.running).toBe(false);
  });

  it('enchaine les exercices quand c’est demande, cote par cote', () => {
    let s = createSession(routine, exercises, 0)!;
    s = toggleDone(s, 0);
    s = start(s, 0);
    expect(stepLabel(s.items[1]!, s.step)).toBe('Côté gauche');
    const r = catchUp(s, 25_000, { ...settings, autoNext: true });
    expect(r.events.map((e) => e.event)).toEqual(['step', 'go', 'finished']);
  });

  it('estime la duree avec les pauses', () => {
    const s = createSession(routine, exercises, 0)!;
    // A : 2 x 20 + 5 ; transition 5 ; B : 2 cotes x 10 + 5.
    expect(estimateSec(s.items, 5)).toBe(45 + 5 + 25);
  });

  it('fige le temps de la seance une fois tout coche', () => {
    let s = createSession(routine, exercises, 0)!;
    s = toggleDone(s, 0, 60_000);
    expect(s.finishedAt).toBeUndefined();
    s = toggleDone(s, 1, 90_000);
    expect(elapsedMs(s, 500_000)).toBe(90_000);
    // Decocher relance le temps.
    s = toggleDone(s, 1, 100_000);
    expect(elapsedMs(s, 500_000)).toBe(500_000);
  });

  it('fige le temps a la fin du dernier maintien, pas au moment ou on le constate', () => {
    let s = createSession(routine, exercises, 0)!;
    s = toggleDone(s, 0, 0);
    s = start(s, 1_000);
    // Exercice b : 10 s, chaque cote, pause de 5 s -> fini a 1 + 10 + 5 + 10 = 26 s.
    s = catchUp(s, 300_000, settings).session;
    expect(s.finishedAt).toBe(26_000);
    expect(elapsedMs(s, 999_000)).toBe(26_000);
  });
});
