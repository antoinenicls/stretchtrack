import type { ChimeId } from '@/lib/restChime';

export type CategoryId =
  // Haut du corps
  | 'nuque'
  | 'epaules'
  | 'pectoraux'
  | 'bras'
  | 'poignets'
  // Tronc
  | 'dos'
  | 'lombaires'
  | 'abdos'
  // Bas du corps
  | 'hanches'
  | 'adducteurs'
  | 'fessiers'
  | 'ischios'
  | 'quadriceps'
  | 'mollets'
  | 'chevilles'
  // Tout le corps
  | 'corps-entier'
  | 'mobilite'
  | 'activation'
  | 'respiration';

/** Un etirement de la bibliotheque. */
export interface Exercise {
  id: string;
  name: string;
  category: CategoryId;
  /** Duree de maintien proposee quand on l'ajoute a une seance. */
  holdSec: number;
  /** Se fait a gauche puis a droite : chaque repetition compte deux maintiens. */
  bothSides: boolean;
  notes: string;
}

/** Un etirement place dans une seance, avec ses propres reglages. */
export interface RoutineItem {
  id: string;
  exerciseId: string;
  holdSec: number;
  reps: number;
  notes: string;
}

/** Une seance terminee, pour le calendrier et la flamme. */
export interface DoneSession {
  id: string;
  routineId: string;
  /** Nom au moment de la seance : la seance peut etre renommee ou supprimee depuis. */
  name: string;
  /** Heure de fin. */
  at: number;
  /** Duree, 0 si inconnue (seances reprises d'avant l'historique). */
  durationMs: number;
  exercises: number;
}

export interface Routine {
  id: string;
  name: string;
  items: RoutineItem[];
  lastDoneAt?: number;
}

/** `system` : suit le mode clair / sombre du telephone. */
export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  sound: boolean;
  chimeId: ChimeId;
  /** Petits bips sur les 3 dernieres secondes d'un maintien. */
  countdownBeeps: boolean;
  vibration: boolean;
  /** Pause entre deux repetitions (ou deux cotes). 0 = on enchaine. */
  transitionSec: number;
  /** Duree de la mise en place. 0 = aucune. */
  setupSec: number;
  /**
   * `first` : au lancement de la seance seulement, puis on se replace pendant
   * les pauses. `each` : avant chaque exercice.
   */
  setupMode: 'first' | 'each';
  /** Seances a terminer dans la journee pour la cocher au calendrier. */
  dailyGoal: number;
  /** A la fin d'un exercice, le suivant demarre seul. */
  autoNext: boolean;
  keepAwake: boolean;
  /** iPhone : les sons passent meme bouton silence active (coupe la musique a cote). */
  ignoreSilentSwitch: boolean;
  theme: ThemePref;
}

/** Copie figee d'un exercice au lancement : modifier la seance ne casse pas celle en cours. */
export interface SessionItem {
  id: string;
  exerciseId: string;
  name: string;
  holdSec: number;
  reps: number;
  bothSides: boolean;
  notes: string;
  done: boolean;
}

/**
 * `setup` : mise en place avant un exercice (le temps de prendre la position).
 * `prep` : courte pause entre deux repetitions ou deux cotes.
 */
export type Phase = 'hold' | 'prep' | 'setup';

export interface Session {
  routineId: string;
  name: string;
  startedAt: number;
  /** Heure ou le dernier exercice a ete fait : le temps de la seance s'arrete la. */
  finishedAt?: number;
  items: SessionItem[];
  current: number;
  /** Maintien en cours dans l'exercice courant (repetitions x cotes). */
  step: number;
  phase: Phase;
  running: boolean;
  /** Heure de fin de la phase, quand le chrono tourne. */
  endsAt: number | null;
  /** Temps restant, quand le chrono est arrete. */
  remainingMs: number;
}
