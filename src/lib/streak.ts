/**
 * Regularite : jours coches, flamme et calendrier.
 *
 * Adapte de la flamme de GymTrack, qui compte en SEMAINES (on ne s'entraine
 * pas tous les jours). Ici on compte en JOURS : on s'etire tous les jours.
 *
 * Un jour est coche des que l'objectif du jour est atteint : une seance
 * terminee par defaut, plus pour qui s'etire matin et soir ou enchaine
 * plusieurs routines. Un jour entame mais pas fini compte comme « en cours ».
 *
 * Tout est en heure LOCALE : une seance a 23h50 compte pour ce jour-la, pas
 * pour le lendemain en temps universel.
 */

/** `AAAA-MM-JJ`, heure locale. */
export function dayKey(at: number | Date): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Nombre de seances par jour. */
export function countByDay(doneAt: number[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const at of doneAt) {
    const key = dayKey(at);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** Veille d'une date, a minuit. `setDate` et non -24 h : un changement d'heure fait des jours de 23 h. */
function previousDay(d: Date): Date {
  const p = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  p.setDate(p.getDate() - 1);
  return p;
}

export interface DayStreak {
  /** Jours coches d'affilee, aujourd'hui compris s'il l'est deja. */
  current: number;
  /** Aujourd'hui est deja coche : la flamme est allumee. */
  todayDone: boolean;
  /** Seances terminees aujourd'hui. */
  todayCount: number;
  /** Seances qu'il reste a faire aujourd'hui pour le cocher. */
  remaining: number;
  /** Plus longue serie jamais tenue. */
  best: number;
  /** Seances a faire chaque jour pour qu'il compte. */
  target: number;
}

/**
 * La flamme : combien de jours d'affilee l'objectif est tenu.
 *
 * Aujourd'hui ne casse jamais la serie : la journee n'est pas finie, il serait
 * absurde d'annoncer une serie rompue a 8 h du matin. On le compte s'il est
 * deja coche, on l'ignore sinon.
 */
export function dayStreak(doneAt: number[], goal: number, now: Date = new Date()): DayStreak {
  const target = Math.max(1, goal);
  const past = doneAt.filter((at) => at <= now.getTime());
  const counts = countByDay(past);
  const ok = (d: Date): boolean => (counts.get(dayKey(d)) ?? 0) >= target;

  const todayCount = counts.get(dayKey(now)) ?? 0;
  const todayDone = todayCount >= target;

  let current = todayDone ? 1 : 0;
  for (let d = previousDay(now); ok(d); d = previousDay(d)) current += 1;

  // Record : on parcourt les jours depuis la premiere seance.
  let best = 0;
  if (past.length > 0) {
    const first = new Date(Math.min(...past));
    let run = 0;
    for (let d = new Date(now.getFullYear(), now.getMonth(), now.getDate()); d >= previousDay(first); d = previousDay(d)) {
      if (ok(d)) {
        run += 1;
        best = Math.max(best, run);
      } else if (dayKey(d) !== dayKey(now)) {
        run = 0;
      }
    }
  }

  return { current, todayDone, todayCount, remaining: Math.max(0, target - todayCount), best: Math.max(best, current), target };
}

export interface CalendarDay {
  key: string;
  day: number;
  isToday: boolean;
  isFuture: boolean;
}

/**
 * Le mois en semaines du LUNDI au dimanche (convention francaise), les cases
 * hors du mois a `null`.
 */
export function monthGrid(year: number, month: number, now: Date = new Date()): (CalendarDay | null)[][] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const todayKey = dayKey(now);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const cells: (CalendarDay | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) {
    const date = new Date(year, month, day);
    const key = dayKey(date);
    cells.push({ key, day, isToday: key === todayKey, isFuture: date.getTime() > todayStart });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Deplace l'element `from` a la place `to` (glisser-deposer). */
export function moveIndex<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}
