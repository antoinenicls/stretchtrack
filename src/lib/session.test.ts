import { describe, expect, it } from 'vitest';
import type { Exercise, Routine, Settings } from '@/types';
import { catchUp, createSession, elapsedMs, estimateSec, isFinalStep, pause, remainingMs, select, setupFor, skipPrep, start, stepLabel, toggleDone } from './session';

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
  setupSec: 0,
  setupMode: 'each',
  dailyGoal: 1,
  autoNext: false,
  keepAwake: true,
  ignoreSilentSwitch: true,
  theme: 'system',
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
    // A : 2 x 20 + 5 ; B : 2 cotes x 10 + 5. Sans mise en place, on enchaine.
    expect(estimateSec(s.items, 5)).toBe(45 + 25);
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

  it('mise en place : Start lance le decompte, pas le maintien', () => {
    const withSetup = { ...settings, setupSec: 10 };
    let s = createSession(routine, exercises, 0, 10)!;
    expect(s.phase).toBe('setup');
    expect(s.remainingMs).toBe(10_000);
    s = start(s, 0);
    const r = catchUp(s, 30_000, withSetup);
    // 10 s de mise en place, puis 20 s de maintien.
    expect(r.events.map((e) => e.event)).toEqual(['go', 'step']);
    expect(r.events.map((e) => e.at)).toEqual([10_000, 30_000]);
  });

  it('mise en place avant chaque exercice, meme en enchainement automatique', () => {
    const withSetup = { ...settings, setupSec: 10, autoNext: true };
    let s = start(createSession(routine, exercises, 0, 10)!, 0);
    // 10 + 20 + 5 + 20 = 55 s : fin de A, la mise en place de B demarre seule.
    s = catchUp(s, 55_000, withSetup).session;
    expect(s.current).toBe(1);
    expect(s.phase).toBe('setup');
    expect(s.running).toBe(true);
    expect(s.endsAt).toBe(65_000);
  });

  it('sans enchainement, l’exercice suivant attend en mise en place', () => {
    let s = start(createSession(routine, exercises, 0, 10)!, 0);
    s = catchUp(s, 55_000, { ...settings, setupSec: 10 }).session;
    expect(s).toMatchObject({ current: 1, phase: 'setup', running: false, remainingMs: 10_000 });
    expect(select(s, 0, 10).phase).toBe('setup');
    expect(select(s, 0, 0).phase).toBe('hold');
  });

  it('on peut sauter la mise en place', () => {
    const s = skipPrep(start(createSession(routine, exercises, 0, 10)!, 0), 3_000);
    expect(s).toMatchObject({ phase: 'hold', running: true, endsAt: 23_000 });
  });

  it('estime la duree avec les mises en place', () => {
    const s = createSession(routine, exercises, 0)!;
    expect(estimateSec(s.items, 5, 10)).toBe(10 + 45 + 10 + 25);
  });

  it('reconnait le tout dernier maintien de la seance', () => {
    let s = createSession(routine, exercises, 0)!;
    expect(isFinalStep(s)).toBe(false);
    s = toggleDone(s, 0);
    expect(isFinalStep(s)).toBe(false); // B se fait des deux cotes : il reste le droit
    s = { ...s, step: 1 };
    expect(isFinalStep(s)).toBe(true);
  });

  it('« au début » : mise en place au lancement, puis pause entre les exercices', () => {
    const first = { ...settings, setupSec: 10, setupMode: 'first' as const, autoNext: true };
    let s = start(createSession(routine, exercises, 0, 10)!, 0);
    expect(s.phase).toBe('setup');
    // 10 + 20 + 5 + 20 = 55 s : fin de A, la PAUSE de 5 s part, pas une mise en place.
    s = catchUp(s, 55_000, first).session;
    expect(s).toMatchObject({ current: 1, phase: 'prep', running: true, endsAt: 60_000 });
    const r = catchUp(s, 60_000, first);
    expect(r.events.map((e) => e.event)).toEqual(['go']);
    expect(r.session.phase).toBe('hold');
  });

  it('« au début » sans enchainement : l’exercice suivant part directement au Start', () => {
    let s = start(createSession(routine, exercises, 0, 10)!, 0);
    s = catchUp(s, 55_000, { ...settings, setupSec: 10, setupMode: 'first' }).session;
    expect(s).toMatchObject({ current: 1, phase: 'hold', running: false });
  });

  it('mise en place a (re)commencer selon le mode', () => {
    expect(setupFor({ setupSec: 10, setupMode: 'first' }, 0)).toBe(10);
    expect(setupFor({ setupSec: 10, setupMode: 'first' }, 1)).toBe(0);
    expect(setupFor({ setupSec: 10, setupMode: 'each' }, 3)).toBe(10);
  });

  it('estime « au début » : une mise en place, puis des pauses', () => {
    const s = createSession(routine, exercises, 0)!;
    expect(estimateSec(s.items, 5, 10, 'first')).toBe(10 + 45 + 5 + 25);
  });

  it('le chrono n’affiche jamais plus que le temps restant au depart', () => {
    // Start a 1000 ; l'ecran a encore l'heure 950 (rafraichi juste avant).
    const s = start(createSession(routine, exercises, 0)!, 1000);
    expect(remainingMs(s, 950)).toBe(20_000);
    expect(remainingMs(s, 1500)).toBe(19_500);
  });
});
