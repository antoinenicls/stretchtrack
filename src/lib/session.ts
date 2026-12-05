/**
 * Moteur du chrono d'une seance. Fonctions PURES : l'heure est passee en
 * argument, ce qui permet de tester et de rattraper un retard d'un coup.
 *
 * Le chrono repose sur une heure de FIN (`endsAt`), jamais sur un compteur
 * decremente : un compteur JavaScript gele quand l'ecran s'eteint, l'horloge
 * murale, elle, continue. Au reveil, `catchUp` rejoue tout ce qui s'est passe.
 */

import type { Exercise, Routine, Session, SessionItem, Settings } from '@/types';

export function stepsOf(item: Pick<SessionItem, 'reps' | 'bothSides'>): number {
  return Math.max(1, item.reps) * (item.bothSides ? 2 : 1);
}

/** Libelle du maintien `step` : cote et repetition. */
export function stepLabel(item: SessionItem, step: number): string {
  const rep = item.bothSides ? Math.floor(step / 2) : step;
  const parts: string[] = [];
  if (item.bothSides) parts.push(step % 2 === 0 ? 'Côté gauche' : 'Côté droit');
  if (item.reps > 1) parts.push(`${rep + 1}/${item.reps}`);
  return parts.join(' · ');
}

export function phaseDurationMs(session: Session, settings: Settings): number {
  const item = session.items[session.current];
  if (!item) return 0;
  if (session.phase === 'setup') return settings.setupSec * 1000;
  return session.phase === 'prep' ? settings.transitionSec * 1000 : item.holdSec * 1000;
}

/**
 * Debut d'un exercice, chrono arrete : la mise en place s'il y en a une, sinon
 * directement le maintien. Appuyer sur Start lance alors le decompte de mise
 * en place, pas le maintien : on a le temps de se mettre en position.
 */
function fresh(item: SessionItem, setupSec: number): Pick<Session, 'step' | 'phase' | 'running' | 'endsAt' | 'remainingMs'> {
  return setupSec > 0
    ? { step: 0, phase: 'setup', running: false, endsAt: null, remainingMs: setupSec * 1000 }
    : { step: 0, phase: 'hold', running: false, endsAt: null, remainingMs: item.holdSec * 1000 };
}

/**
 * Temps restant de la phase. Jamais plus que ce qu'il restait au depart
 * (`remainingMs`) : l'ecran se rafraichit tous les dixiemes de seconde, et
 * juste apres Start, son heure peut dater d'avant l'appui. Sans ce plafond,
 * 10 s affichees en arrondi superieur devenaient « 11 » un instant, puis
 * revenaient a 10.
 */
export function remainingMs(session: Session, now: number): number {
  if (session.running && session.endsAt !== null) return Math.min(session.remainingMs, Math.max(0, session.endsAt - now));
  return session.remainingMs;
}

/**
 * Mise en place a appliquer pour (re)commencer un exercice. En mode « au
 * début », seulement tant que la seance n'a pas vraiment commence (aucun
 * exercice fait) : ensuite, on se replace pendant les pauses.
 */
export function setupFor(settings: Pick<Settings, 'setupSec' | 'setupMode'>, doneCount: number): number {
  return settings.setupMode === 'each' || doneCount === 0 ? settings.setupSec : 0;
}

/**
 * Duree totale estimee d'une seance : mises en place et pauses comprises.
 * « Au début » : une seule mise en place, puis une pause entre les exercices.
 */
export function estimateSec(
  items: Pick<SessionItem, 'holdSec' | 'reps' | 'bothSides'>[],
  transitionSec: number,
  setupSec = 0,
  setupMode: Settings['setupMode'] = 'each',
): number {
  let total = 0;
  items.forEach((item, i) => {
    const steps = stepsOf(item);
    total += steps * item.holdSec + (steps - 1) * transitionSec;
    if (setupMode === 'each') total += setupSec;
    else total += i === 0 ? setupSec : transitionSec;
  });
  return total;
}

export function createSession(routine: Routine, exercises: Exercise[], now: number, setupSec = 0): Session | null {
  const items: SessionItem[] = [];
  for (const it of routine.items) {
    const ex = exercises.find((e) => e.id === it.exerciseId);
    if (!ex) continue;
    items.push({
      id: it.id,
      exerciseId: ex.id,
      name: ex.name,
      holdSec: it.holdSec,
      reps: it.reps,
      bothSides: ex.bothSides,
      // La consigne propre a la seance passe avant celle de l'exercice.
      notes: it.notes || ex.notes,
      done: false,
    });
  }
  const first = items[0];
  if (!first) return null;
  return {
    routineId: routine.id,
    name: routine.name,
    startedAt: now,
    items,
    current: 0,
    ...fresh(first, setupSec),
  };
}

export function start(s: Session, now: number): Session {
  if (s.running) return s;
  return { ...s, running: true, endsAt: now + s.remainingMs };
}

export function pause(s: Session, now: number): Session {
  if (!s.running) return s;
  return { ...s, running: false, endsAt: null, remainingMs: remainingMs(s, now) };
}

/**
 * Remet le maintien en cours a zero, chrono arrete. Avec une mise en place,
 * on y repasse : recommencer, c'est souvent se replacer.
 */
export function restartStep(s: Session, setupSec = 0): Session {
  const item = s.items[s.current];
  if (!item) return s;
  return setupSec > 0
    ? { ...s, running: false, endsAt: null, phase: 'setup', remainingMs: setupSec * 1000 }
    : { ...s, running: false, endsAt: null, phase: 'hold', remainingMs: item.holdSec * 1000 };
}

/** Fait d'un exercice l'exercice courant, depuis son debut. */
export function select(s: Session, index: number, setupSec = 0): Session {
  const item = s.items[index];
  if (!item) return s;
  return { ...s, current: index, ...fresh(item, setupSec) };
}

/** Saute la mise en place ou la pause : le maintien commence tout de suite. */
export function skipPrep(s: Session, now: number): Session {
  const item = s.items[s.current];
  if (!item || s.phase === 'hold') return s;
  const ms = item.holdSec * 1000;
  return { ...s, phase: 'hold', running: true, endsAt: now + ms, remainingMs: ms };
}

/** Ce maintien est le tout dernier de la seance : sa fin la termine. */
export function isFinalStep(s: Session): boolean {
  const item = s.items[s.current];
  if (!item || s.phase !== 'hold' || s.step + 1 < stepsOf(item)) return false;
  return s.items.every((it, i) => i === s.current || it.done);
}

/** Premier exercice non fait apres `from`, en revenant au debut si besoin. */
export function nextPending(items: SessionItem[], from: number): number {
  for (let k = 1; k <= items.length; k += 1) {
    const i = (from + k) % items.length;
    if (!items[i]!.done) return i;
  }
  return -1;
}

export function isFinished(s: Pick<Session, 'items'>): boolean {
  return s.items.every((it) => it.done);
}

/**
 * Pose ou retire l'heure de fin selon que tout est coche. Decocher un
 * exercice apres coup relance le temps ; recocher ne l'ecrase pas.
 */
function stampFinish(s: Session, at: number): Session {
  if (!isFinished(s)) return s.finishedAt === undefined ? s : { ...s, finishedAt: undefined };
  return s.finishedAt === undefined ? { ...s, finishedAt: at } : s;
}

/** Temps ecoule depuis le debut, fige une fois la seance terminee. */
export function elapsedMs(s: Session, now: number): number {
  return Math.max(0, (s.finishedAt ?? now) - s.startedAt);
}

export function toggleDone(s: Session, index: number, now: number = Date.now(), setupSec = 0): Session {
  const items = s.items.map((it, i) => (i === index ? { ...it, done: !it.done } : it));
  const next = stampFinish({ ...s, items }, now);
  // Cocher l'exercice courant a la main : on passe au suivant.
  if (index === s.current && items[index]!.done) {
    const n = nextPending(items, index);
    return n === -1 ? { ...next, running: false, endsAt: null } : select(next, n, setupSec);
  }
  return next;
}

export type SessionEvent =
  /** Fin d'un maintien, l'exercice continue. */
  | 'step'
  /** Fin de la pause ou de la mise en place, le maintien commence. */
  | 'go'
  /** Dernier maintien de l'exercice termine. */
  | 'exercise'
  /** Tous les exercices sont faits. */
  | 'finished';

/**
 * Passe a la suite quand la phase courante est ecoulee. `at` est l'heure de fin
 * de cette phase : la suivante part de la, pas du moment ou on le constate.
 */
export function advance(s: Session, settings: Settings): { session: Session; event: SessionEvent } {
  const item = s.items[s.current]!;
  const at = s.endsAt ?? Date.now();
  const transitionMs = settings.transitionSec * 1000;
  const setupMs = (settings.setupSec ?? 0) * 1000;

  if (s.phase === 'prep' || s.phase === 'setup') {
    return {
      session: { ...s, phase: 'hold', running: true, endsAt: at + item.holdSec * 1000, remainingMs: item.holdSec * 1000 },
      event: 'go',
    };
  }

  if (s.step + 1 < stepsOf(item)) {
    const step = s.step + 1;
    const session: Session =
      transitionMs > 0
        ? { ...s, step, phase: 'prep', running: true, endsAt: at + transitionMs, remainingMs: transitionMs }
        : { ...s, step, phase: 'hold', running: true, endsAt: at + item.holdSec * 1000, remainingMs: item.holdSec * 1000 };
    return { session, event: 'step' };
  }

  const items = s.items.map((it, i) => (i === s.current ? { ...it, done: true } : it));
  const n = nextPending(items, s.current);
  if (n === -1) {
    return { session: { ...s, items, running: false, endsAt: null, remainingMs: 0, finishedAt: at }, event: 'finished' };
  }

  // « Avant chaque exercice » : mise en place. « Au début » : on se replace
  // pendant la pause, comme entre deux cotes.
  const each = settings.setupMode === 'each' && setupMs > 0;
  const nextItem = items[n]!;
  let session: Session = { ...s, items, current: n, ...fresh(nextItem, each ? setupMs / 1000 : 0) };
  if (settings.autoNext) {
    session = each
      ? { ...session, running: true, endsAt: at + setupMs }
      : transitionMs > 0
        ? { ...session, phase: 'prep', running: true, endsAt: at + transitionMs, remainingMs: transitionMs }
        : { ...session, running: true, endsAt: at + nextItem.holdSec * 1000 };
  }
  return { session, event: 'exercise' };
}

/**
 * Rejoue toutes les phases ecoulees jusqu'a `now`. Renvoie les evenements avec
 * l'heure ou ils se sont produits, pour ne pas sonner un vieux signal.
 */
export function catchUp(
  s: Session,
  now: number,
  settings: Settings,
): { session: Session; events: { event: SessionEvent; at: number }[] } {
  const events: { event: SessionEvent; at: number }[] = [];
  let session = s;
  // Garde-fou : une seance ne compte jamais des milliers de phases.
  for (let guard = 0; guard < 1000 && session.running && session.endsAt !== null && session.endsAt <= now; guard += 1) {
    const at = session.endsAt;
    const result = advance(session, settings);
    session = result.session;
    events.push({ event: result.event, at });
  }
  return { session, events };
}
