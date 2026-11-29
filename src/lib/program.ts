/**
 * Seances transferables d'un appareil a l'autre, comme dans GymTrack.
 *
 * StretchTrack n'a pas de serveur : les seances voyagent dans un fichier JSON
 * que l'un exporte et que l'autre importe.
 *
 * Les identifiants d'exercice sont propres a chaque appareil (un exercice cree
 * a la main porte un id aleatoire). Le fichier embarque donc la DEFINITION de
 * chaque exercice, et l'import rapproche par nom normalise avant de creer ce
 * qui manque.
 */

import { FALLBACK_CATEGORY, isCategory } from '@/data/catalog';
import type { CategoryId, Exercise, Routine } from '@/types';

/** Incremente a chaque changement cassant du format. */
export const PROGRAM_FORMAT_VERSION = 1;
export const PROGRAM_FORMAT = 'stretchtrack.program';

export interface ProgramExercise {
  /** Cle de rapprochement : le nom normalise, jamais un id d'appareil. */
  ref: string;
  name: string;
  category: CategoryId;
  holdSec: number;
  bothSides: boolean;
  notes: string;
}

export interface ProgramItem {
  ref: string;
  holdSec: number;
  reps: number;
  notes: string;
}

export interface ProgramRoutine {
  name: string;
  items: ProgramItem[];
}

export interface Program {
  format: typeof PROGRAM_FORMAT;
  version: number;
  name: string;
  /** Mot joint par l'expediteur, affiche au moment d'importer. */
  note: string;
  createdAt: number;
  exercises: ProgramExercise[];
  routines: ProgramRoutine[];
}

/** Normalisation servant de cle de rapprochement entre appareils. */
export function normalizeRef(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

export function buildProgram(input: {
  name: string;
  note: string;
  routines: Routine[];
  exercises: Exercise[];
  now?: number;
}): Program {
  const byId = new Map(input.exercises.map((e) => [e.id, e]));
  const used = new Map<string, ProgramExercise>();

  const routines = input.routines.map((routine) => ({
    name: routine.name,
    items: routine.items.flatMap((item) => {
      const ex = byId.get(item.exerciseId);
      // Un exercice supprime ne peut pas etre decrit : il ne part pas.
      if (!ex) return [];
      const ref = normalizeRef(ex.name);
      if (!used.has(ref)) {
        used.set(ref, {
          ref,
          name: ex.name,
          category: ex.category,
          holdSec: ex.holdSec,
          bothSides: ex.bothSides,
          notes: ex.notes,
        });
      }
      return [{ ref, holdSec: item.holdSec, reps: item.reps, notes: item.notes }];
    }),
  }));

  return {
    format: PROGRAM_FORMAT,
    version: PROGRAM_FORMAT_VERSION,
    name: input.name,
    note: input.note,
    createdAt: input.now ?? Date.now(),
    exercises: [...used.values()],
    routines,
  };
}

/* -------------------------------------------------------------------------- */
/* Import                                                                      */
/* -------------------------------------------------------------------------- */

export type ParseResult = { ok: true; program: Program } | { ok: false; error: string };

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const int = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/**
 * Analyse un fichier recu. La structure est reellement verifiee, et chaque
 * valeur ramenee dans ses bornes : le fichier a transite par un message ou un
 * mail, il a pu etre tronque, modifie, ou ne jamais avoir ete un fichier
 * StretchTrack.
 */
export function parseProgram(raw: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Ce fichier n’est pas lisible. Il a peut-être été modifié pendant l’envoi.' };
  }
  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'Ce fichier ne contient pas de séances.' };
  }

  const c = data as Record<string, unknown>;
  if (c.format === 'gymtrack.program') {
    return { ok: false, error: 'C’est un fichier GymTrack : ouvre-le dans GymTrack.' };
  }
  if (c.format !== PROGRAM_FORMAT) {
    return { ok: false, error: 'Ce fichier n’est pas un fichier de séances StretchTrack.' };
  }
  if (typeof c.version !== 'number' || c.version > PROGRAM_FORMAT_VERSION) {
    return {
      ok: false,
      error: 'Ces séances ont été créées avec une version plus récente de StretchTrack. Ferme et rouvre l’app pour la mettre à jour.',
    };
  }
  if (!Array.isArray(c.exercises) || !Array.isArray(c.routines)) {
    return { ok: false, error: 'Ce fichier est incomplet.' };
  }

  const exercises: ProgramExercise[] = [];
  for (const e of c.exercises as Record<string, unknown>[]) {
    const name = str(e?.name).trim();
    if (!name) return { ok: false, error: 'Ce fichier contient un exercice sans nom.' };
    exercises.push({
      ref: normalizeRef(name),
      name,
      category: isCategory(e.category) ? e.category : FALLBACK_CATEGORY,
      holdSec: int(e.holdSec, 5, 600, 30),
      bothSides: e.bothSides === true,
      notes: str(e.notes),
    });
  }

  // Les references du fichier peuvent ne pas suivre notre normalisation (fichier
  // retouche a la main) : on les relie par la ref ecrite, puis par le nom.
  const refMap = new Map<string, string>();
  (c.exercises as Record<string, unknown>[]).forEach((e, i) => {
    refMap.set(str(e?.ref) || exercises[i]!.ref, exercises[i]!.ref);
  });

  const routines: ProgramRoutine[] = [];
  for (const r of c.routines as Record<string, unknown>[]) {
    if (typeof r?.name !== 'string' || !Array.isArray(r.items)) {
      return { ok: false, error: 'Ce fichier est incomplet.' };
    }
    const items: ProgramItem[] = [];
    for (const it of r.items as Record<string, unknown>[]) {
      const ref = refMap.get(str(it?.ref));
      if (!ref) return { ok: false, error: 'Ce fichier fait référence à un exercice qu’il ne décrit pas.' };
      items.push({ ref, holdSec: int(it.holdSec, 5, 600, 30), reps: int(it.reps, 1, 10, 1), notes: str(it.notes) });
    }
    routines.push({ name: r.name, items });
  }
  if (routines.length === 0) return { ok: false, error: 'Ce fichier ne contient aucune séance.' };

  return {
    ok: true,
    program: {
      format: PROGRAM_FORMAT,
      version: c.version,
      name: str(c.name, 'Séances importées'),
      note: str(c.note),
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
      exercises,
      routines,
    },
  };
}

export interface ImportPlan {
  /** Exercices deja presents chez le destinataire, rapproches par nom. */
  matched: { ref: string; exerciseId: string }[];
  /** Exercices absents, crees a l'import. */
  missing: ProgramExercise[];
  routineCount: number;
}

/** Prepare l'import sans rien ecrire, pour annoncer ce qui va se passer. */
export function planImport(program: Program, existing: Pick<Exercise, 'id' | 'name'>[]): ImportPlan {
  const byRef = new Map(existing.map((e) => [normalizeRef(e.name), e.id]));
  const matched: ImportPlan['matched'] = [];
  const missing: ProgramExercise[] = [];
  for (const ex of program.exercises) {
    const id = byRef.get(ex.ref);
    if (id) matched.push({ ref: ex.ref, exerciseId: id });
    else if (!missing.some((m) => m.ref === ex.ref)) missing.push(ex);
  }
  return { matched, missing, routineCount: program.routines.length };
}

/**
 * Ce qu'il faut ajouter a la bibliotheque et aux seances. Rien n'est remplace :
 * un exercice deja present garde ses propres reglages.
 */
export function materialize(
  program: Program,
  plan: ImportPlan,
  makeId: () => string,
): { exercises: Exercise[]; routines: Routine[] } {
  const refToId = new Map(plan.matched.map((m) => [m.ref, m.exerciseId]));
  const exercises: Exercise[] = plan.missing.map((m) => {
    const id = makeId();
    refToId.set(m.ref, id);
    return { id, name: m.name, category: m.category, holdSec: m.holdSec, bothSides: m.bothSides, notes: m.notes };
  });

  const routines: Routine[] = program.routines.map((r) => ({
    id: makeId(),
    name: r.name,
    items: r.items.flatMap((it) => {
      const exerciseId = refToId.get(it.ref);
      return exerciseId ? [{ id: makeId(), exerciseId, holdSec: it.holdSec, reps: it.reps, notes: it.notes }] : [];
    }),
  }));
  return { exercises, routines };
}
