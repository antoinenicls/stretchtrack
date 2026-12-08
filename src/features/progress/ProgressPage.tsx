/**
 * Suivi : la flamme, l'objectif du jour et le calendrier des jours coches.
 *
 * Un jour se coche tout seul des que l'objectif du jour est atteint (une
 * seance terminee par defaut). Pour qui fait plusieurs seances par jour, matin
 * et soir ou plusieurs routines, l'objectif monte : le jour ne se coche qu'a
 * la derniere. Entre les deux, la case montre ou on en est (1/2).
 */

import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Minus, Plus, Trash2 } from 'lucide-react';
import { useStore } from '@/store/store';
import { countByDay, dayKey, dayStreak, monthGrid, type DayStreak } from '@/lib/streak';
import { Card, PageTitle, cx } from '@/ui/primitives';
import Flame, { flameState } from '@/ui/Flame';
import type { DoneSession } from '@/types';

/** Assez pour qui enchaine beaucoup de petites seances, sans devenir absurde. */
const MAX_GOAL = 10;
const DAY_INITIALS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MONTH_FMT = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const DAY_FMT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const TIME_FMT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

/** Une phrase, qui dit toujours ce qu'il faut faire ou ce qui a ete fait. */
export function streakLine(streak: DayStreak, total: number): string {
  if (streak.todayDone) {
    if (streak.current >= streak.best && streak.current > 1) return 'Journée cochée. C’est ta plus longue série, continue.';
    if (streak.best > streak.current) return `Journée cochée, la flamme brûle. Ton record : ${plural(streak.best, 'jour')}.`;
    return 'Journée cochée, la flamme est allumée.';
  }
  if (streak.current > 0) return `Encore ${plural(streak.remaining, 'séance')} aujourd’hui pour garder la flamme.`;
  if (total === 0) return 'Termine ta première séance pour allumer la flamme.';
  return `${plural(streak.remaining, 'séance')} aujourd’hui pour rallumer la flamme.`;
}

export function StreakCard({ streak, total }: { streak: DayStreak; total: number }) {
  const state = flameState(streak);
  return (
    <section className="card overflow-hidden">
      <div className="flex items-stretch">
        <div
          className={cx(
            'relative flex min-w-0 flex-1 items-center gap-3 overflow-hidden p-4',
            state === 'lit' && 'bg-gradient-to-br from-orange-50 via-amber-50/60 to-surface dark:from-orange-500/20 dark:via-amber-500/5',
          )}
        >
          <Flame state={state} />
          <div className="min-w-0">
            <p
              className={cx(
                'num font-display text-[34px] font-black leading-none tracking-[-1px]',
                state === 'lit' ? 'text-orange-600 dark:text-orange-400' : state === 'pending' ? 'text-ink' : 'text-ink-3',
              )}
            >
              {streak.current}
            </p>
            <p className="mt-1 text-[12px] leading-tight text-ink-2">
              jour{streak.current > 1 ? 's' : ''}
              <br />
              d’affilée
            </p>
          </div>
        </div>
        <div className="my-4 w-px shrink-0 bg-line" aria-hidden />
        <div className="flex shrink-0 flex-col justify-center px-5 py-4 text-right">
          <p className="num font-display text-[34px] font-black leading-none tracking-[-1px]">{total}</p>
          <p className="mt-1 text-[12px] leading-tight text-ink-2">
            séance{total > 1 ? 's' : ''}
            <br />
            au total
          </p>
        </div>
      </div>
      <p className="border-t border-line px-4 py-2.5 text-[13px] leading-snug text-ink-2">{streakLine(streak, total)}</p>
    </section>
  );
}

function Label({ children }: { children: string }) {
  return <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">{children}</p>;
}

export default function ProgressPage() {
  const history = useStore((s) => s.history);
  const goal = useStore((s) => s.settings.dailyGoal);
  const updateSettings = useStore((s) => s.updateSettings);

  const doneAt = useMemo(() => history.map((h) => h.at), [history]);
  const counts = useMemo(() => countByDay(doneAt), [doneAt]);
  const streak = dayStreak(doneAt, goal);
  const setGoal = (g: number) => updateSettings({ dailyGoal: Math.min(MAX_GOAL, Math.max(1, g)) });

  return (
    <div className="pb-8">
      <PageTitle>Suivi</PageTitle>

      <div className="space-y-6 px-4 pt-3">
        <StreakCard streak={streak} total={history.length} />

        <section>
          <Label>Objectif du jour</Label>
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="num font-display text-[26px] font-black leading-none">
                  {streak.todayCount}
                  <span className="text-[16px] text-ink-3"> / {goal}</span>
                </p>
                <p className="mt-1 text-[12px] text-ink-2">
                  {streak.todayDone
                    ? 'Objectif atteint aujourd’hui'
                    : `Encore ${plural(streak.remaining, 'séance')} aujourd’hui`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setGoal(goal - 1)}
                  disabled={goal <= 1}
                  aria-label="Diminuer l’objectif"
                  className="pressable flex h-10 w-10 items-center justify-center rounded-xl bg-alt text-ink-2 disabled:opacity-30"
                >
                  <Minus size={17} strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  onClick={() => setGoal(goal + 1)}
                  disabled={goal >= MAX_GOAL}
                  aria-label="Augmenter l’objectif"
                  className="pressable flex h-10 w-10 items-center justify-center rounded-xl bg-alt text-ink-2 disabled:opacity-30"
                >
                  <Plus size={17} strokeWidth={2.5} />
                </button>
              </div>
            </div>
            <p className="mt-3 border-t border-line pt-3 text-[13px] leading-snug text-ink-2">
              {goal === 1
                ? 'Une séance terminée suffit à cocher la journée. Tu en fais plusieurs par jour ? Monte l’objectif.'
                : `La journée se coche à la ${goal}ᵉ séance terminée, quelle que soit la séance.`}
            </p>
          </Card>
        </section>

        <section>
          <Label>Calendrier</Label>
          <Card className="p-4">
            <Calendar counts={counts} goal={goal} history={history} />
          </Card>
        </section>
      </div>
    </div>
  );
}

function Calendar({ counts, goal, history }: { counts: Map<string, number>; goal: number; history: DoneSession[] }) {
  const now = new Date();
  const [cursor, setCursor] = useState(() => ({ year: now.getFullYear(), month: now.getMonth() }));
  const [selected, setSelected] = useState(() => dayKey(now));

  const weeks = monthGrid(cursor.year, cursor.month, now);
  const firstYear = history.length > 0 ? new Date(Math.min(...history.map((h) => h.at))) : now;
  const canPrev =
    cursor.year > firstYear.getFullYear() || (cursor.year === firstYear.getFullYear() && cursor.month > firstYear.getMonth());
  const canNext = cursor.year < now.getFullYear() || (cursor.year === now.getFullYear() && cursor.month < now.getMonth());
  const checked = weeks.flat().filter((d) => d && (counts.get(d.key) ?? 0) >= goal).length;

  const shift = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const daySessions = history.filter((h) => dayKey(h.at) === selected).sort((a, b) => a.at - b.at);
  const [sy, sm, sd] = selected.split('-').map(Number);
  const selectedDate = new Date(sy!, sm! - 1, sd!);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[17px] font-extrabold capitalize tracking-[-0.02em]">
            {MONTH_FMT.format(new Date(cursor.year, cursor.month, 1))}
          </p>
          <p className="num text-[12px] text-ink-2">
            {checked} jour{checked > 1 ? 's' : ''} coché{checked > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            disabled={!canPrev}
            aria-label="Mois précédent"
            className="pressable flex h-9 w-9 items-center justify-center rounded-xl bg-alt text-ink-2 disabled:opacity-30"
          >
            <ChevronLeft size={17} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            disabled={!canNext}
            aria-label="Mois suivant"
            className="pressable flex h-9 w-9 items-center justify-center rounded-xl bg-alt text-ink-2 disabled:opacity-30"
          >
            <ChevronRight size={17} strokeWidth={2.5} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {DAY_INITIALS.map((d, i) => (
          <span key={i} className="pb-1 text-[11px] font-semibold text-ink-3">
            {d}
          </span>
        ))}
        {weeks.flat().map((day, i) => {
          if (!day) return <span key={`x${i}`} />;
          const count = counts.get(day.key) ?? 0;
          const done = count >= goal;
          const partial = count > 0 && !done;
          const isSelected = day.key === selected;
          return (
            <button
              key={day.key}
              type="button"
              disabled={day.isFuture}
              onClick={() => setSelected(day.key)}
              aria-label={`${day.day}${done ? ', cochée' : partial ? `, ${count} sur ${goal}` : ''}`}
              aria-pressed={isSelected}
              className="flex aspect-square items-center justify-center rounded-xl disabled:cursor-default"
            >
              <span
                className={cx(
                  'relative flex h-[38px] w-[38px] max-w-full items-center justify-center rounded-full text-[14px] font-semibold transition-colors duration-200',
                  done && 'bg-done text-white',
                  partial && 'border-2 border-done text-done',
                  !done && !partial && (day.isFuture ? 'text-ink-3/60' : 'bg-alt text-ink-2'),
                  day.isToday && !done && 'ring-2 ring-accent ring-offset-1',
                  isSelected && done && 'ring-2 ring-done/40 ring-offset-1',
                  isSelected && !done && !day.isToday && 'ring-2 ring-ink/15 ring-offset-1',
                )}
              >
                {done ? <Check size={18} strokeWidth={3.2} /> : partial ? <span className="num text-[11px] font-bold">{count}/{goal}</span> : day.day}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p className="text-[13px] font-semibold capitalize text-ink">{DAY_FMT.format(selectedDate)}</p>
        {daySessions.length === 0 ? (
          <p className="mt-1 text-[13px] text-ink-2">Aucune séance ce jour-là.</p>
        ) : (
          <ul className="mt-1 divide-y divide-line">
            {daySessions.map((h) => (
              <DoneRow key={h.id} done={h} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * Une seance faite, dans le detail d'un jour. La corbeille demande un second
 * appui : le premier la passe au rouge (« Supprimer »), le second supprime.
 * Sans second appui, elle se desarme seule apres quelques secondes.
 */
function DoneRow({ done }: { done: DoneSession }) {
  const deleteDone = useStore((s) => s.deleteDone);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <li className="flex min-h-[48px] items-center gap-2 text-[14px]">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-done text-white">
        <Check size={12} strokeWidth={3.4} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{done.name || 'Séance'}</span>
        <span className="num block text-[12px] text-ink-2">
          {done.durationMs > 0 ? `${Math.max(1, Math.round(done.durationMs / 60000))} min · ` : ''}
          {TIME_FMT.format(done.at)}
        </span>
      </span>
      <button
        type="button"
        aria-label={armed ? `Confirmer : supprimer ${done.name || 'la séance'}` : `Supprimer ${done.name || 'la séance'}`}
        onClick={() => {
          if (armed) deleteDone(done.id);
          else setArmed(true);
        }}
        className={cx(
          'pressable -mr-1 flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl transition-all duration-200',
          armed ? 'bg-red-500 px-3 text-white' : 'w-10 text-ink-3 active:text-red-500',
        )}
      >
        <Trash2 size={17} strokeWidth={2.2} />
        {armed && <span className="font-display text-[13px] font-bold">Supprimer</span>}
      </button>
    </li>
  );
}
