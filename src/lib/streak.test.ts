import { describe, expect, it } from 'vitest';
import { countByDay, dayKey, dayStreak, monthGrid, moveIndex } from './streak';

/** Une heure locale, le jour donne. */
const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).getTime();
const now = new Date(2026, 11, 5, 18); // samedi 5 decembre 2026, 18 h

describe('dayKey', () => {
  it('compte en heure locale', () => {
    expect(dayKey(at(2026, 12, 5, 23))).toBe('2026-12-05');
    expect(countByDay([at(2026, 12, 5, 7), at(2026, 12, 5, 21), at(2026, 12, 4)]).get('2026-12-05')).toBe(2);
  });
});

describe('dayStreak', () => {
  it('rien de fait : flamme eteinte', () => {
    expect(dayStreak([], 1, now)).toMatchObject({ current: 0, todayDone: false, remaining: 1, best: 0 });
  });

  it('une seance par jour : la serie compte aujourd’hui des qu’il est coche', () => {
    const done = [at(2026, 12, 3), at(2026, 12, 4), at(2026, 12, 5)];
    expect(dayStreak(done, 1, now)).toMatchObject({ current: 3, todayDone: true, remaining: 0, best: 3 });
  });

  it('aujourd’hui pas encore fait ne casse pas la serie', () => {
    const done = [at(2026, 12, 3), at(2026, 12, 4)];
    expect(dayStreak(done, 1, now)).toMatchObject({ current: 2, todayDone: false, remaining: 1 });
  });

  it('un jour manque hier : la serie repart de zero', () => {
    const done = [at(2026, 12, 1), at(2026, 12, 2), at(2026, 12, 3)];
    expect(dayStreak(done, 1, now)).toMatchObject({ current: 0, best: 3 });
  });

  it('objectif de deux seances : une seule ne coche pas la journee', () => {
    const done = [at(2026, 12, 4, 8), at(2026, 12, 4, 20), at(2026, 12, 5, 8)];
    expect(dayStreak(done, 2, now)).toMatchObject({ current: 1, todayDone: false, todayCount: 1, remaining: 1 });
    const evening = [...done, at(2026, 12, 5, 17)];
    expect(dayStreak(evening, 2, now)).toMatchObject({ current: 2, todayDone: true, remaining: 0 });
  });

  it('traverse le changement d’heure sans sauter de jour', () => {
    const spring = new Date(2026, 2, 30, 12); // lundi apres le passage a l'heure d'ete
    const done = [at(2026, 3, 28), at(2026, 3, 29), at(2026, 3, 30)];
    expect(dayStreak(done, 1, spring).current).toBe(3);
  });
});

describe('monthGrid', () => {
  it('commence le lundi et marque aujourd’hui', () => {
    const weeks = monthGrid(2026, 11, now); // decembre 2026 : le 1er est un mardi
    expect(weeks[0]![0]).toBeNull();
    expect(weeks[0]![1]!.day).toBe(1);
    expect(weeks.flat().find((d) => d?.isToday)?.day).toBe(5);
    expect(weeks.flat().find((d) => d?.day === 6)?.isFuture).toBe(true);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
});

describe('moveIndex', () => {
  it('deplace un element vers le bas ou le haut', () => {
    expect(moveIndex(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveIndex(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveIndex(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
});
