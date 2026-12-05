/**
 * Etat de l'app, persiste dans le localStorage.
 *
 * Quelques dizaines d'exercices et de seances : pas besoin d'IndexedDB. Tout
 * tient dans un seul objet, ecrit a chaque changement.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FALLBACK_CATEGORY, RECATEGORIZED, SEED_EXERCISES, SEED_ROUTINES, isCategory } from '@/data/catalog';
import * as engine from '@/lib/session';
import { CHANGELOG } from '@/data/changelog';
import type { Exercise, Routine, RoutineItem, Session, Settings } from '@/types';

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  chimeId: 'cloche',
  countdownBeeps: true,
  vibration: true,
  transitionSec: 5,
  autoNext: false,
  keepAwake: true,
  ignoreSilentSwitch: true,
};

/**
 * v1 -> v2 : nouvelles categories. Les exercices d'origine passent dans leur
 * nouvelle zone (sauf si l'utilisateur les avait deja deplaces), et une zone
 * inconnue tombe dans « Corps entier » plutot que de disparaitre des listes.
 */
export function migrateExercises(exercises: Exercise[]): Exercise[] {
  return exercises.map((e) => {
    const moved = RECATEGORIZED.find((r) => r.id === e.id && r.from === e.category);
    if (moved) return { ...e, category: moved.to };
    return isCategory(e.category) ? e : { ...e, category: FALLBACK_CATEGORY };
  });
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

interface State {
  exercises: Exercise[];
  routines: Routine[];
  settings: Settings;
  session: Session | null;
  /** Nouveautes deja montrees (« Quoi de neuf »). */
  whatsNewSeen: string[];
  /** Date ou l'invitation a installer l'app a ete ecartee (Safari iOS). */
  installPromptDismissedAt: number | null;

  saveExercise: (exercise: Exercise) => void;
  deleteExercise: (id: string) => void;

  createRoutine: () => string;
  updateRoutine: (id: string, patch: Partial<Omit<Routine, 'id'>>) => void;
  deleteRoutine: (id: string) => void;
  /** Copie placee juste sous l'originale. Renvoie l'id de la copie. */
  duplicateRoutine: (id: string) => string | null;
  moveRoutine: (id: string, direction: -1 | 1) => void;
  addItems: (routineId: string, exerciseIds: string[]) => void;
  updateItem: (routineId: string, itemId: string, patch: Partial<Omit<RoutineItem, 'id'>>) => void;
  removeItem: (routineId: string, itemId: string) => void;
  moveItem: (routineId: string, itemId: string, direction: -1 | 1) => void;

  updateSettings: (patch: Partial<Settings>) => void;

  setSession: (session: Session | null) => void;
  /** Termine la seance et note la date sur son modele. */
  finishSession: () => void;
  markWhatsNewSeen: () => void;
  dismissInstallPrompt: () => void;
  /** Ajoute des seances recues (et les exercices qui manquaient). Ne remplace rien. */
  importProgram: (exercises: Exercise[], routines: Routine[]) => void;
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      exercises: SEED_EXERCISES,
      routines: SEED_ROUTINES,
      settings: DEFAULT_SETTINGS,
      session: null,
      // Installation neuve : tout est deja « vu », il n'y a rien de nouveau pour elle.
      whatsNewSeen: CHANGELOG.map((e) => e.id),
      installPromptDismissedAt: null,

      saveExercise: (exercise) =>
        set((s) => ({
          exercises: s.exercises.some((e) => e.id === exercise.id)
            ? s.exercises.map((e) => (e.id === exercise.id ? exercise : e))
            : [...s.exercises, exercise],
        })),

      // Retire aussi l'exercice des seances : une ligne orpheline n'aurait plus de nom.
      deleteExercise: (id) =>
        set((s) => ({
          exercises: s.exercises.filter((e) => e.id !== id),
          routines: s.routines.map((r) => ({ ...r, items: r.items.filter((it) => it.exerciseId !== id) })),
        })),

      createRoutine: () => {
        const id = uid();
        set((s) => ({ routines: [...s.routines, { id, name: '', items: [] }] }));
        return id;
      },

      updateRoutine: (id, patch) =>
        set((s) => ({ routines: s.routines.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),

      deleteRoutine: (id) => set((s) => ({ routines: s.routines.filter((r) => r.id !== id) })),

      duplicateRoutine: (id) => {
        const { routines } = get();
        const i = routines.findIndex((r) => r.id === id);
        const source = routines[i];
        if (!source) return null;
        const copy: Routine = {
          id: uid(),
          name: `${source.name || 'Séance'} (copie)`,
          items: source.items.map((it) => ({ ...it, id: uid() })),
        };
        set({ routines: [...routines.slice(0, i + 1), copy, ...routines.slice(i + 1)] });
        return copy.id;
      },

      moveRoutine: (id, direction) =>
        set((s) => {
          const i = s.routines.findIndex((r) => r.id === id);
          const j = i + direction;
          if (i < 0 || j < 0 || j >= s.routines.length) return s;
          const routines = [...s.routines];
          [routines[i], routines[j]] = [routines[j]!, routines[i]!];
          return { routines };
        }),

      addItems: (routineId, exerciseIds) => {
        const { exercises } = get();
        const items: RoutineItem[] = exerciseIds.flatMap((exId) => {
          const ex = exercises.find((e) => e.id === exId);
          return ex ? [{ id: uid(), exerciseId: ex.id, holdSec: ex.holdSec, reps: 1, notes: '' }] : [];
        });
        set((s) => ({
          routines: s.routines.map((r) => (r.id === routineId ? { ...r, items: [...r.items, ...items] } : r)),
        }));
      },

      updateItem: (routineId, itemId, patch) =>
        set((s) => ({
          routines: s.routines.map((r) =>
            r.id === routineId
              ? { ...r, items: r.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) }
              : r,
          ),
        })),

      removeItem: (routineId, itemId) =>
        set((s) => ({
          routines: s.routines.map((r) =>
            r.id === routineId ? { ...r, items: r.items.filter((it) => it.id !== itemId) } : r,
          ),
        })),

      moveItem: (routineId, itemId, direction) =>
        set((s) => ({
          routines: s.routines.map((r) => {
            if (r.id !== routineId) return r;
            const i = r.items.findIndex((it) => it.id === itemId);
            const j = i + direction;
            if (i < 0 || j < 0 || j >= r.items.length) return r;
            const items = [...r.items];
            [items[i], items[j]] = [items[j]!, items[i]!];
            return { ...r, items };
          }),
        })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      setSession: (session) => set({ session }),

      importProgram: (exercises, routines) =>
        set((s) => ({ exercises: [...s.exercises, ...exercises], routines: [...s.routines, ...routines] })),

      markWhatsNewSeen: () =>
        set((s) => ({ whatsNewSeen: [...new Set([...s.whatsNewSeen, ...CHANGELOG.map((e) => e.id)])] })),

      dismissInstallPrompt: () => set({ installPromptDismissedAt: Date.now() }),

      finishSession: () => {
        const { session } = get();
        if (!session) return;
        const now = Date.now();
        set((s) => ({
          session: null,
          routines: engine.isFinished(session)
            ? s.routines.map((r) => (r.id === session.routineId ? { ...r, lastDoneAt: now } : r))
            : s.routines,
        }));
      },
    }),
    {
      name: 'stretchtrack',
      version: 2,
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<State>;
        if (version < 2 && Array.isArray(p.exercises)) p.exercises = migrateExercises(p.exercises);
        return p as State;
      },
      merge: mergePersisted,
    },
  ),
);

/**
 * Etat enregistre + etat neuf. Un champ ajoute plus tard (reglage, date de
 * refus de l'invitation a installer) prend sa valeur par defaut.
 */
export function mergePersisted<T extends Pick<State, 'settings' | 'whatsNewSeen'>>(persisted: unknown, current: T): T {
  const p = (persisted ?? {}) as Partial<State>;
  return {
    ...current,
    ...p,
    settings: { ...DEFAULT_SETTINGS, ...p.settings },
    // Donnees deja la mais aucune nouveaute vue : quelqu'un qui utilisait
    // l'app avant le « Quoi de neuf », il doit tout voir.
    whatsNewSeen: persisted ? (p.whatsNewSeen ?? []) : current.whatsNewSeen,
  };
}
