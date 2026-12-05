/**
 * Fait tourner la seance en cours, ou que l'on soit dans l'app.
 *
 * Monte une fois dans le shell : le chrono continue si l'on va modifier un
 * exercice entre deux etirements.
 */

import { useEffect } from 'react';
import { useStore } from '@/store/store';
import { catchUp, isFinalStep } from '@/lib/session';
import { cancelCues, phaseEnded, scheduleCues, setKeepAwake } from '@/lib/feedback';

export function useSessionRunner(): void {
  const running = useStore((s) => s.session?.running ?? false);
  const endsAt = useStore((s) => s.session?.endsAt ?? null);
  const phase = useStore((s) => s.session?.phase ?? 'hold');
  const final = useStore((s) => (s.session ? isFinalStep(s.session) : false));
  const active = useStore((s) => s.session !== null);
  const { sound, chimeId, countdownBeeps, keepAwake } = useStore((s) => s.settings);

  // Sons programmes d'avance pour la phase en cours, refaits a chaque changement.
  // Mise en place et pause finissent sur le meme « top » ; le dernier maintien, sur la fanfare.
  const kind = phase === 'hold' ? (final ? 'final' : 'hold') : 'prep';
  useEffect(() => {
    if (running && endsAt !== null) void scheduleCues(endsAt, kind, { sound, chimeId, countdownBeeps });
    else cancelCues();
  }, [running, endsAt, kind, sound, chimeId, countdownBeeps]);

  useEffect(() => {
    setKeepAwake(active && keepAwake);
    return () => setKeepAwake(false);
  }, [active, keepAwake]);

  // Battement : constate les fins de phase et passe a la suite.
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const { session, settings, setSession } = useStore.getState();
      if (!session?.running || session.endsAt === null || session.endsAt > Date.now()) return;
      const now = Date.now();
      const { session: next, events } = catchUp(session, now, settings);
      // Seul le dernier evenement s'annonce : les precedents sont passes.
      // « go » clot une pause ou une mise en place ; « finished », la seance.
      const last = events[events.length - 1];
      if (last) {
        const ended = last.event === 'go' ? 'prep' : last.event === 'finished' ? 'final' : 'hold';
        phaseEnded(ended, now - last.at, settings.vibration);
      }
      setSession(next);
    };
    const id = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running]);
}
