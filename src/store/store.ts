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
import { moveIndex } from '@/lib/streak';
import { isThemePref } from '@/lib/theme';
import type { DoneSession, Exercise, Routine, RoutineItem, Session, Settings } from '@/types';

/** Version du format enregistre. A incrementer avec une migration dans `migratePersisted`. */
export const STATE_VERSION = 3;

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  chimeId: 'cloche',
  countdownBeeps: true,
  vibration: true,
  transitionSec: 5,
  setupSec: 10,
  setupMode: 'first',
  dailyGoal: 1,
  autoNext: false,
  keepAwake: true,
  ignoreSilentSwitch: true,
  theme: 'system',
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

/**
 * v2 -> v3 : historique des seances, pour le calendrier et la flamme.
 *
 * Avant, seule la DERNIERE fois de chaque seance etait notee (`lastDoneAt`).
 * On en fait une premiere entree d'historique par seance : le calendrier ne
 * part pas vide pour qui utilisait deja l'app. Rien n'est retire ni reecrit :
 * `lastDoneAt` reste en place.
 */
export function historyFromRoutines(routines: Routine[]): DoneSession[] {
  return routines
    .filter((r) => typeof r.lastDoneAt === 'number')
    .map((r) => ({
      id: `reprise-${r.id}`,
      routineId: r.id,
      name: r.name,
      at: r.lastDoneAt!,
      durationMs: 0,
      exercises: r.items.length,
    }))
    .sort((a, b) => a.at - b.at);
}

/** Migration de l'etat enregistre, version par version. N'efface rien. */
export function migratePersisted(persisted: unknown, version: number): unknown {
  const p = (persisted ?? {}) as Partial<State>;
  if (version < 2 && Array.isArray(p.exercises)) p.exercises = migrateExercises(p.exercises);
  if (version < 3 && !Array.isArray(p.history)) p.history = historyFromRoutines(Array.isArray(p.routines) ? p.routines : []);
  return p;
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
  /** Seances terminees, de la plus ancienne a la plus recente. */
  history: DoneSession[];
  /** Derniere sauvegarde creee depuis les Reglages. */
  lastBackupAt: number | null;

  saveExercise: (exercise: Exercise) => void;
  deleteExercise: (id: string) => void;

  createRoutine: () => string;
  updateRoutine: (id: string, patch: Partial<Omit<Routine, 'id'>>) => void;
  deleteRoutine: (id: string) => void;
  /** Copie placee juste sous l'originale. Renvoie l'id de la copie. */
  duplicateRoutine: (id: string) => string | null;
  /** Glisser-deposer : la seance `from` prend la place `to`. */
  reorderRoutines: (from: number, to: number) => void;
  addItems: (routineId: string, exerciseIds: string[]) => void;
  updateItem: (routineId: string, itemId: string, patch: Partial<Omit<RoutineItem, 'id'>>) => void;
  removeItem: (routineId: string, itemId: string) => void;
  reorderItems: (routineId: string, from: number, to: number) => void;

  updateSettings: (patch: Partial<Settings>) => void;

  setSession: (session: Session | null) => void;
  /** Termine la seance ; si tout est fait, la note au calendrier. */
  finishSession: () => void;
  markWhatsNewSeen: () => void;
  dismissInstallPrompt: () => void;
  markBackedUp: () => void;
  /** Retire une seance du calendrier (lancee par erreur, essai…). */
  deleteDone: (id: string) => void;
  /** Remplace les donnees par celles donnees (restauration ou son annulation). La seance en cours reste. */
  setData: (data: Pick<State, 'exercises' | 'routines' | 'settings' | 'history'>) => void;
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
      history: [],
      lastBackupAt: null,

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

      reorderRoutines: (from, to) => set((s) => ({ routines: moveIndex(s.routines, from, to) })),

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

      reorderItems: (routineId, from, to) =>
        set((s) => ({
          routines: s.routines.map((r) => (r.id === routineId ? { ...r, items: moveIndex(r.items, from, to) } : r)),
        })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      setSession: (session) => set({ session }),

      importProgram: (exercises, routines) =>
        set((s) => ({ exercises: [...s.exercises, ...exercises], routines: [...s.routines, ...routines] })),

      markWhatsNewSeen: () =>
        set((s) => ({ whatsNewSeen: [...new Set([...s.whatsNewSeen, ...CHANGELOG.map((e) => e.id)])] })),

      dismissInstallPrompt: () => set({ installPromptDismissedAt: Date.now() }),

      markBackedUp: () => set({ lastBackupAt: Date.now() }),

      // « Faite il y a… » sur la carte de la seance suit : elle reprend la
      // precedente fois restante, ou disparait s'il n'y en a plus.
      deleteDone: (id) =>
        set((s) => {
          const removed = s.history.find((h) => h.id === id);
          if (!removed) return s;
          const history = s.history.filter((h) => h.id !== id);
          const last = Math.max(-Infinity, ...history.filter((h) => h.routineId === removed.routineId).map((h) => h.at));
          return {
            history,
            routines: s.routines.map((r) => {
              if (r.id !== removed.routineId) return r;
              if (Number.isFinite(last)) return { ...r, lastDoneAt: last };
              const { lastDoneAt: _gone, ...rest } = r;
              return rest;
            }),
          };
        }),

      setData: ({ exercises, routines, settings, history }) => set({ exercises, routines, settings, history }),

      finishSession: () => {
        const { session } = get();
        if (!session) return;
        if (!engine.isFinished(session)) {
          set({ session: null });
          return;
        }
        const at = session.finishedAt ?? Date.now();
        const done: DoneSession = {
          id: uid(),
          routineId: session.routineId,
          name: session.name,
          at,
          durationMs: engine.elapsedMs(session, at),
          exercises: session.items.length,
        };
        set((s) => ({
          session: null,
          history: [...s.history, done],
          routines: s.routines.map((r) => (r.id === session.routineId ? { ...r, lastDoneAt: at } : r)),
        }));
      },
    }),
    {
      name: 'stretchtrack',
      version: STATE_VERSION,
      migrate: (persisted, version) => migratePersisted(persisted, version) as State,
      merge: mergePersisted,
    },
  ),
);

/** Une valeur inattendue (fichier retouche, version future) retombe sur le defaut. */
export function normalizeSettings(settings: Settings): Settings {
  const out = { ...settings };
  if (out.setupMode !== 'each' && out.setupMode !== 'first') out.setupMode = DEFAULT_SETTINGS.setupMode;
  if (!isThemePref(out.theme)) out.theme = DEFAULT_SETTINGS.theme;
  return out;
}

/**
 * Etat enregistre + etat neuf. Un champ ajoute plus tard (reglage, date de
 * refus de l'invitation a installer) prend sa valeur par defaut.
 */
export function mergePersisted<T extends Pick<State, 'settings' | 'whatsNewSeen'>>(persisted: unknown, current: T): T {
  const p = (persisted ?? {}) as Partial<State>;
  return {
    ...current,
    ...p,
    settings: normalizeSettings({ ...DEFAULT_SETTINGS, ...p.settings }),
    // Donnees deja la mais aucune nouveaute vue : quelqu'un qui utilisait
    // l'app avant le « Quoi de neuf », il doit tout voir.
    whatsNewSeen: persisted ? (p.whatsNewSeen ?? []) : current.whatsNewSeen,
  };
}
