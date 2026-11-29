import { describe, expect, it } from 'vitest';
import { CATEGORIES, SEED_EXERCISES } from '@/data/catalog';
import { migrateExercises } from '@/store/store';
import type { Exercise } from '@/types';

const ex = (id: string, category: string): Exercise =>
  ({ id, name: id, category, holdSec: 30, bothSides: false, notes: '' }) as Exercise;

describe('categories', () => {
  it('chaque exercice d’origine a une categorie connue', () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const e of SEED_EXERCISES) expect(ids.has(e.category)).toBe(true);
  });

  it('reclasse les exercices d’origine restes dans leur ancienne zone', () => {
    const out = migrateExercises([ex('papillon', 'hanches'), ex('dos-enfant', 'dos'), ex('avant-bras', 'bras')]);
    expect(out.map((e) => e.category)).toEqual(['adducteurs', 'lombaires', 'poignets']);
  });

  it('respecte un exercice deja deplace par l’utilisateur', () => {
    expect(migrateExercises([ex('papillon', 'fessiers')])[0]!.category).toBe('fessiers');
  });

  it('range une zone inconnue dans Corps entier', () => {
    expect(migrateExercises([ex('perso', 'truc')])[0]!.category).toBe('corps-entier');
    expect(migrateExercises([ex('perso', 'mollets')])[0]!.category).toBe('mollets');
  });
});

describe('seances', () => {
  it('duplique juste sous l’originale, avec de nouveaux ids, et deplace', async () => {
    const { useStore } = await import('@/store/store');
    const { routines } = useStore.getState();
    const first = routines[0]!;
    const copyId = useStore.getState().duplicateRoutine(first.id)!;
    const after = useStore.getState().routines;
    expect(after[1]!.id).toBe(copyId);
    expect(after[1]!.name).toBe(`${first.name} (copie)`);
    expect(after[1]!.items.map((i) => i.exerciseId)).toEqual(first.items.map((i) => i.exerciseId));
    expect(after[1]!.items.some((i) => first.items.some((f) => f.id === i.id))).toBe(false);
    useStore.getState().moveRoutine(copyId, -1);
    expect(useStore.getState().routines[0]!.id).toBe(copyId);
  });
});
