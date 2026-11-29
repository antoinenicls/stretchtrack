import { describe, expect, it } from 'vitest';
import { entryDate, sortedEntries, unseenEntries, type ChangelogEntry } from './whatsNew';
import { CHANGELOG } from '@/data/changelog';

const E = (id: string): ChangelogEntry => ({ id, title: id, body: '' });
const LIST = [E('2026-11-06-avis'), E('2026-11-18-neuf'), E('2026-11-18-autre'), E('2026-11-12-android')];

describe('whatsNew', () => {
  it('plus recentes d’abord, l’ordre du fichier le meme jour', () => {
    expect(sortedEntries(LIST).map((e) => e.id)).toEqual([
      '2026-11-18-neuf',
      '2026-11-18-autre',
      '2026-11-12-android',
      '2026-11-06-avis',
    ]);
  });
  it('tout si rien n’a ete vu', () => {
    expect(unseenEntries(LIST, [])).toHaveLength(4);
  });
  it('une entree ajoutee apres coup a une date deja vue reste nouvelle', () => {
    const seen = ['2026-11-06-avis', '2026-11-12-android', '2026-11-18-neuf'];
    expect(unseenEntries(LIST, seen).map((e) => e.id)).toEqual(['2026-11-18-autre']);
  });
  it('date tiree de l’id', () => {
    expect(entryDate(E('2026-11-18-neuf'))).toBe('2026-11-18');
  });
  it('CHANGELOG : id au format AAAA-MM-JJ-sujet, uniques', () => {
    const ids = CHANGELOG.map((e) => e.id);
    for (const id of ids) expect(id).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
