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
