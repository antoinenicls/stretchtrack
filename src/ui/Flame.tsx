/**
 * La flamme de regularite, reprise de GymTrack. Un corps et un coeur, chacun
 * en degrade. Les identifiants de degrade passent par useId, sans quoi deux
 * flammes sur la meme page se voleraient leurs couleurs.
 *
 * Trois etats :
 *  - allumee : aujourd'hui est deja coche, elle vacille ;
 *  - en attente : la serie court, mais aujourd'hui reste a faire. Couleurs
 *    passees, pour donner envie de la rallumer sans annoncer une perte ;
 *  - eteinte : aucune serie en cours, gris.
 */

import { useId } from 'react';
import type { DayStreak } from '@/lib/streak';
import { cx } from './primitives';

export type FlameState = 'lit' | 'pending' | 'out';

export function flameState(streak: Pick<DayStreak, 'todayDone' | 'current'>): FlameState {
  return streak.todayDone ? 'lit' : streak.current > 0 ? 'pending' : 'out';
}

export default function Flame({ state, size = 'lg' }: { state: FlameState; size?: 'sm' | 'lg' }) {
  const id = useId().replace(/:/g, '');
  const outer = `flame-outer-${id}`;
  const inner = `flame-inner-${id}`;
  const box = size === 'lg' ? 'h-14 w-12' : 'h-[22px] w-[18px]';

  const colors =
    state === 'out'
      ? // Flamme eteinte : grise, et sombre en theme sombre (variables de index.css).
        { outer: ['var(--flame-off-1)', 'var(--flame-off-2)'], inner: ['var(--flame-off-3)', 'var(--flame-off-4)'] }
      : { outer: ['#EA580C', '#FBBF24'], inner: ['#FDE68A', '#FFFBEB'] };

  return (
    <span className={cx('relative flex shrink-0 items-end justify-center', box)}>
      {state === 'lit' && size === 'lg' && (
        <span
          className="absolute bottom-1 left-1/2 h-10 w-10 -translate-x-1/2 rounded-full bg-orange-400/35 blur-xl"
          aria-hidden
        />
      )}
      <svg
        viewBox="0 0 32 40"
        className={cx(
          'relative origin-bottom',
          box,
          state === 'lit' && 'animate-flame drop-shadow-[0_4px_8px_rgba(234,88,12,0.35)]',
          state === 'pending' && 'opacity-45 saturate-50',
        )}
        aria-hidden
      >
        <defs>
          <linearGradient id={outer} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" style={{ stopColor: colors.outer[0] }} />
            <stop offset="100%" style={{ stopColor: colors.outer[1] }} />
          </linearGradient>
          <linearGradient id={inner} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" style={{ stopColor: colors.inner[0] }} />
            <stop offset="100%" style={{ stopColor: colors.inner[1] }} />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${outer})`}
          d="M16 1.5c.6 6.2 5.6 9.6 8.7 14.4 3.4 5.2 3.9 11.4.6 16.3C22.9 35.8 19.6 38.5 16 38.5S8.6 36.3 6 32.3C2.6 27 3.4 20.6 6.6 15.8c.8 2.6 2.2 4.4 4.2 5.4-.6-4.7.4-9.3 2.4-12.6 1.1-1.9 2.2-4.2 2.8-7.1z"
        />
        <path
          fill={`url(#${inner})`}
          d="M16.4 19.5c.5 3.4 3.4 5.2 4.6 8.4 1.4 3.6-.1 7.8-4.4 8.6-.2 0-.4.1-.6.1-3.5 0-5.8-2.6-5.4-6 .2-1.8 1-3.2 2.1-4.4.2 1.4.9 2.4 1.9 3-.1-3.4.6-6.5 1.8-9.7z"
        />
      </svg>
    </span>
  );
}
