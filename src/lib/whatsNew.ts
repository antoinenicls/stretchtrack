/**
 * « Quoi de neuf » : nouveautes pas encore vues, montrees une fois a l'ouverture.
 *
 * Reprise de GymTrack et MacroTrack, a une difference pres : on memorise la
 * LISTE des entrees vues, pas seulement la plus recente. Plusieurs nouveautes
 * sortent souvent le meme jour ; avec un seul id, une entree ajoutee apres
 * coup a cette date pouvait passer pour deja vue.
 */

export interface ChangelogEntry {
  /** `AAAA-MM-JJ-sujet`, unique. */
  id: string;
  title: string;
  body: string;
}

/** Au-dela, la feuille propose « Voir les N autres » plutot qu'un mur de texte. */
export const WHATS_NEW_MAX = 3;

/** Date (`AAAA-MM-JJ`) d'une entree, tiree de son id. */
export function entryDate(entry: ChangelogEntry): string {
  return entry.id.slice(0, 10);
}

/** Plus recentes d'abord ; le meme jour, l'ordre du fichier (la plus importante en haut). */
export function sortedEntries(entries: ChangelogEntry[]): ChangelogEntry[] {
  return [...entries].sort((a, b) => (entryDate(a) < entryDate(b) ? 1 : entryDate(a) > entryDate(b) ? -1 : 0));
}

export function unseenEntries(entries: ChangelogEntry[], seen: readonly string[]): ChangelogEntry[] {
  return sortedEntries(entries).filter((e) => !seen.includes(e.id));
}
