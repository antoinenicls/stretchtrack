/**
 * Sauvegarde complete des donnees, dans un fichier que l'utilisateur garde.
 *
 * StretchTrack n'a pas de serveur : tout vit dans le navigateur du telephone.
 * Effacer les donnees de Safari ou changer de telephone, c'est tout perdre.
 * Ce fichier est le seul filet : seances, exercices, reglages et calendrier.
 *
 * COMPATIBILITE. Un fichier de sauvegarde peut dormir des mois avant d'etre
 * restaure : il doit pouvoir l'etre par toutes les versions a venir. D'ou :
 *  - `version` du FICHIER, a n'incrementer que si son enveloppe change ;
 *  - `stateVersion`, la version des donnees au moment de la sauvegarde. A la
 *    restauration, elles passent par les memes migrations que le stockage du
 *    telephone (`migratePersisted`) : une vieille sauvegarde arrive au format
 *    du jour, comme un telephone qui n'aurait pas ouvert l'app depuis.
 *  - a la lecture, une entree abimee est ecartee, pas le fichier entier.
 *
 * RESTAURER N'EFFACE RIEN de ce qui n'est que sur le telephone : on fusionne.
 * Ce qui est dans la sauvegarde revient (et l'emporte a identifiant egal), ce
 * qui a ete cree depuis reste. Et l'etat d'avant est mis de cote pour pouvoir
 * annuler (voir `features/backup`).
 */

import { FALLBACK_CATEGORY, isCategory } from '@/data/catalog';
import { DEFAULT_SETTINGS, STATE_VERSION, migratePersisted, normalizeSettings } from '@/store/store';
import type { DoneSession, Exercise, Routine, RoutineItem, Settings } from '@/types';

export const BACKUP_FORMAT = 'stretchtrack.backup';
/** Version de l'enveloppe du fichier. Les donnees ont la leur (`stateVersion`). */
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupData {
  exercises: Exercise[];
  routines: Routine[];
  settings: Settings;
  history: DoneSession[];
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: number;
  stateVersion: number;
  data: BackupData;
}

export function buildBackup(data: BackupData, now: number = Date.now()): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_FORMAT_VERSION,
    createdAt: now,
    stateVersion: STATE_VERSION,
    data: {
      exercises: data.exercises,
      routines: data.routines,
      settings: data.settings,
      history: data.history,
    },
  };
}

export function backupFilename(now: number = Date.now()): string {
  const d = new Date(now);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `stretchtrack-sauvegarde-${day}.json`;
}

/* -------------------------------------------------------------------------- */
/* Lecture                                                                     */
/* -------------------------------------------------------------------------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function readExercise(v: unknown): Exercise | null {
  if (!isObj(v) || typeof v.id !== 'string' || !str(v.name).trim()) return null;
  return {
    id: v.id,
    name: str(v.name),
    category: isCategory(v.category) ? v.category : FALLBACK_CATEGORY,
    holdSec: num(v.holdSec, 30),
    bothSides: v.bothSides === true,
    notes: str(v.notes),
  };
}

function readItem(v: unknown): RoutineItem | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.exerciseId !== 'string') return null;
  return { id: v.id, exerciseId: v.exerciseId, holdSec: num(v.holdSec, 30), reps: num(v.reps, 1), notes: str(v.notes) };
}

function readRoutine(v: unknown): Routine | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  const routine: Routine = {
    id: v.id,
    name: str(v.name),
    items: list(v.items).map(readItem).filter((i): i is RoutineItem => i !== null),
  };
  if (typeof v.lastDoneAt === 'number') routine.lastDoneAt = v.lastDoneAt;
  return routine;
}

function readDone(v: unknown): DoneSession | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.at !== 'number') return null;
  return {
    id: v.id,
    routineId: str(v.routineId),
    name: str(v.name),
    at: v.at,
    durationMs: num(v.durationMs, 0),
    exercises: num(v.exercises, 0),
  };
}

/** Reglages connus seulement, chacun du bon type ; le reste prend la valeur par defaut. */
function readSettings(v: unknown): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  if (!isObj(v)) return out;
  const target = out as unknown as Obj;
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (typeof v[key] === typeof target[key]) target[key] = v[key];
  }
  return normalizeSettings(out);
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; error: string };

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Ce fichier n’est pas lisible. Il a peut-être été abîmé pendant la copie.' };
  }
  if (!isObj(raw)) return { ok: false, error: 'Ce fichier n’est pas une sauvegarde StretchTrack.' };
  if (raw.format === 'stretchtrack.program') {
    return { ok: false, error: 'C’est un fichier de séances partagées : ouvre-le avec « Importer », en bas de l’onglet Séances.' };
  }
  if (raw.format !== BACKUP_FORMAT) return { ok: false, error: 'Ce fichier n’est pas une sauvegarde StretchTrack.' };
  if (typeof raw.version !== 'number' || raw.version > BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      error: 'Cette sauvegarde vient d’une version plus récente de StretchTrack. Ferme et rouvre l’app pour la mettre à jour.',
    };
  }
  if (!isObj(raw.data)) return { ok: false, error: 'Cette sauvegarde est incomplète.' };

  // Une sauvegarde ancienne passe par les memes migrations que le telephone.
  const stateVersion = num(raw.stateVersion, 1);
  if (stateVersion > STATE_VERSION) {
    return {
      ok: false,
      error: 'Cette sauvegarde vient d’une version plus récente de StretchTrack. Ferme et rouvre l’app pour la mettre à jour.',
    };
  }
  const data = migratePersisted(structuredClone(raw.data), stateVersion) as Obj;

  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: raw.version,
    createdAt: num(raw.createdAt, 0),
    stateVersion: STATE_VERSION,
    data: {
      exercises: list(data.exercises).map(readExercise).filter((e): e is Exercise => e !== null),
      routines: list(data.routines).map(readRoutine).filter((r): r is Routine => r !== null),
      settings: readSettings(data.settings),
      history: list(data.history).map(readDone).filter((h): h is DoneSession => h !== null),
    },
  };
  if (backup.data.exercises.length === 0 && backup.data.routines.length === 0 && backup.data.history.length === 0) {
    return { ok: false, error: 'Cette sauvegarde est vide.' };
  }
  return { ok: true, backup };
}

/* -------------------------------------------------------------------------- */
/* Restauration                                                                */
/* -------------------------------------------------------------------------- */

/** Ceux de `incoming` d'abord, dans leur ordre ; puis ceux qui n'existent que dans `current`. */
function unionById<T extends { id: string }>(incoming: T[], current: T[]): T[] {
  const ids = new Set(incoming.map((x) => x.id));
  return [...incoming, ...current.filter((x) => !ids.has(x.id))];
}

/**
 * Fusionne une sauvegarde dans les donnees du telephone. Rien de ce qui n'est
 * que sur le telephone ne disparait ; a identifiant egal, la sauvegarde
 * l'emporte (c'est ce qu'on vient chercher en restaurant). Les reglages sont
 * ceux de la sauvegarde.
 */
export function mergeBackup(current: BackupData, backup: BackupData): BackupData {
  return {
    exercises: unionById(backup.exercises, current.exercises),
    routines: unionById(backup.routines, current.routines),
    settings: backup.settings,
    history: unionById(backup.history, current.history).sort((a, b) => a.at - b.at),
  };
}
