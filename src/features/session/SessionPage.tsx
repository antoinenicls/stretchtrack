/**
 * La seance en cours : l'exercice du moment en grand, son chrono, un gros
 * bouton Start / Pause, et la liste a cocher dessous.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useStore } from '@/store/store';
import * as engine from '@/lib/session';
import { playFinale, preview, tap } from '@/lib/feedback';
import { dayStreak } from '@/lib/streak';
import { canVibrate, isIOS } from '@/lib/platform';
import { Button, Sheet, cx } from '@/ui/primitives';
import Confetti from '@/ui/Confetti';
import Flame from '@/ui/Flame';
import type { Session, SessionItem } from '@/types';

/** Heure courante, rafraichie tant que le chrono tourne. */
/**
 * Heure courante, rafraichie tant que la seance tourne. Reprise a l'instant
 * meme ou le chrono change (Start, pause, phase suivante) : sinon le premier
 * affichage utilisait une heure vieille d'un dixieme de seconde.
 */
function useNow(active: boolean, resetKey: unknown): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [active, resetKey]);
  return now;
}

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  return `${m}:${String(total % 60).padStart(2, '0')}`;
}

function countdown(ms: number): string {
  const sec = Math.ceil(ms / 1000);
  return sec >= 60 ? clock(sec * 1000) : String(sec);
}

function itemSummary(item: SessionItem): string {
  return `${item.holdSec} s${item.reps > 1 ? ` × ${item.reps}` : ''}${item.bothSides ? ' · chaque côté' : ''}`;
}

function phaseLabel(session: Session, item: SessionItem): string {
  if (session.phase === 'setup') return 'Mets-toi en place';
  if (session.phase === 'prep') {
    // Pause avant un nouvel exercice (mode « au début ») : c'est la qu'on se replace.
    if (session.step === 0) return 'Mets-toi en place';
    return item.bothSides && session.step % 2 === 1 ? 'Change de côté' : 'Prépare-toi';
  }
  return engine.stepLabel(item, session.step) || 'Tiens la position';
}

export default function SessionPage() {
  const session = useStore((s) => s.session);
  const settings = useStore((s) => s.settings);
  const { setSession, updateSettings, finishSession } = useStore.getState();
  const navigate = useNavigate();
  const now = useNow(session !== null && !engine.isFinished(session), session?.endsAt);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const finishedNow = session !== null && engine.isFinished(session);

  // Confettis a la fin : quand elle arrive sous nos yeux, ou si on revient sur
  // l'ecran juste apres (la seance s'est terminee pendant qu'on etait ailleurs).
  const [confetti, setConfetti] = useState(0);
  const wasFinished = useRef<boolean | null>(null);
  useEffect(() => {
    const before = wasFinished.current;
    wasFinished.current = finishedNow;
    if (!finishedNow) return;
    const recent = session?.finishedAt !== undefined && Date.now() - session.finishedAt < 60_000;
    if (before === false || (before === null && recent)) setConfetti((n) => n + 1);
  }, [finishedNow, session?.finishedAt]);

  if (!session) return <Navigate to="/" replace />;

  const item = session.items[session.current]!;
  const finished = engine.isFinished(session);
  const doneCount = session.items.filter((i) => i.done).length;
  const remaining = engine.remainingMs(session, now);
  const duration = engine.phaseDurationMs(session, settings) || 1;
  const progress = Math.min(1, Math.max(0, 1 - remaining / duration));
  const steps = engine.stepsOf(item);
  const isPrep = session.phase !== 'hold';
  const setupSec = engine.setupFor(settings, doneCount);
  // Pas encore lance : on rappelle de monter le volume avant le premier maintien.
  const notStarted = !session.running && doneCount === 0 && session.step === 0 && remaining >= duration;

  const update = (fn: (s: Session) => Session) => {
    const current = useStore.getState().session;
    if (!current) return;
    const next = fn(current);
    setSession(next);
    // Derniere case cochee a la main : la fanfare, tout de suite.
    if (!engine.isFinished(current) && engine.isFinished(next)) playFinale(settings.sound, settings.vibration);
  };

  const toggleRun = () => {
    tap();
    update((s) => (s.running ? engine.pause(s, Date.now()) : engine.start(s, Date.now())));
  };

  const end = () => {
    finishSession();
    navigate('/');
  };

  const R = 96;
  const C = 2 * Math.PI * R;

  return (
    <div className="flex min-h-full flex-col pb-[calc(env(safe-area-inset-bottom)+16px)]">
      {/* En-tete */}
      <div className="sticky top-0 z-10 bg-canvas/95 backdrop-blur">
        <div className="flex items-center gap-1 px-2 py-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Réduire la séance"
            className="pressable flex h-11 w-11 shrink-0 items-center justify-center text-accent"
          >
            <ChevronLeft size={26} strokeWidth={2.6} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[16px] font-extrabold leading-tight tracking-[-0.02em]">
              {session.name || 'Séance'}
            </p>
            <p className="num text-[13px] text-ink-2">
              {doneCount}/{session.items.length} · {clock(engine.elapsedMs(session, now))}
            </p>
          </div>
          <Button
            variant={finished ? 'success' : 'secondary'}
            className="h-9 min-h-0 shrink-0 px-4 text-[14px]"
            onClick={() => (finished ? end() : setConfirmEnd(true))}
          >
            Terminer
          </Button>
        </div>
        <div className="h-1 bg-alt">
          <div
            className="h-full bg-done transition-[width] duration-500 ease-ease"
            style={{ width: `${(doneCount / session.items.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Exercice du moment */}
      {finished ? (
        <FinishedCard session={session} now={now} onEnd={end} />
      ) : (
        <section className="px-4 pt-5 text-center">
          <p className="font-display text-[24px] font-black leading-tight tracking-[-0.03em]">{item.name}</p>
          {item.notes && (
            <p className="mx-auto mt-2 max-w-[36ch] rounded-lg border-l-[3px] border-pr bg-pr-soft px-3 py-2 text-left text-[14px] leading-snug text-pr-ink">
              {item.notes}
            </p>
          )}

          {/* Anneau : l'appuyer demarre ou met en pause, comme le bouton. */}
          <button
            type="button"
            onClick={toggleRun}
            aria-label={session.running ? 'Pause' : 'Démarrer'}
            className="relative mx-auto mt-5 block h-[232px] w-[232px] max-w-full"
          >
            <svg viewBox="0 0 232 232" className="h-full w-full -rotate-90">
              <circle cx="116" cy="116" r={R} fill="none" className="stroke-alt" strokeWidth="14" />
              <circle
                cx="116"
                cy="116"
                r={R}
                fill="none"
                stroke={isPrep ? '#F59E0B' : '#0A84FF'}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * progress}
                style={{ transition: session.running ? 'stroke-dashoffset 0.1s linear' : 'none' }}
              />
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={cx(
                  'num font-display text-[64px] font-black leading-none tracking-[-2px]',
                  isPrep ? 'text-pr' : 'text-ink',
                  !session.running && 'opacity-60',
                )}
              >
                {countdown(remaining)}
              </span>
              <span className="mt-2 text-[14px] font-semibold text-ink-2">{phaseLabel(session, item)}</span>
            </span>
          </button>

          {/* Mise en place ou pause en cours : on peut commencer sans attendre. */}
          {isPrep && session.running && (
            <button
              type="button"
              onClick={() => {
                tap();
                update((s) => engine.skipPrep(s, Date.now()));
              }}
              className="pressable mx-auto mt-1 flex min-h-[40px] items-center px-4 font-display text-[14px] font-bold text-accent"
            >
              Je suis prêt, on commence
            </button>
          )}

          {steps > 1 && (
            <div className="mt-3 flex justify-center gap-1.5" aria-label={`Maintien ${session.step + 1} sur ${steps}`}>
              {Array.from({ length: steps }, (_, i) => (
                <span
                  key={i}
                  className={cx(
                    'h-2 rounded-full transition-all duration-300',
                    i < session.step ? 'w-2 bg-done' : i === session.step ? 'w-5 bg-accent' : 'w-2 bg-ink/10',
                  )}
                />
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-6">
            <button
              type="button"
              aria-label="Recommencer"
              onClick={() => update((s) => engine.restartStep(s, setupSec))}
              className="pressable flex h-14 w-14 items-center justify-center rounded-full bg-alt text-ink-2 active:bg-line-2"
            >
              <RotateCcw size={22} strokeWidth={2.4} />
            </button>
            <button
              type="button"
              onClick={toggleRun}
              className={cx(
                'pressable flex h-[76px] w-[76px] items-center justify-center rounded-full shadow-lg',
                session.running ? 'bg-ink text-canvas active:bg-ink-2' : 'bg-accent text-white active:bg-accent-dark',
              )}
              aria-label={session.running ? 'Pause' : 'Démarrer'}
            >
              {session.running ? (
                <Pause size={30} strokeWidth={2.6} fill="currentColor" />
              ) : (
                <Play size={30} strokeWidth={2.6} fill="currentColor" className="ml-1" />
              )}
            </button>
            <button
              type="button"
              aria-label="Valider et passer au suivant"
              onClick={() => {
                tap();
                update((s) => engine.toggleDone(s, s.current, Date.now(), setupSec));
              }}
              className="pressable flex h-14 w-14 items-center justify-center rounded-full bg-done-soft text-done active:bg-done-border"
            >
              <SkipForward size={22} strokeWidth={2.4} fill="currentColor" />
            </button>
          </div>

          <div className="mt-4 flex justify-center gap-2">
            <QuickToggle
              on={settings.sound}
              onClick={() => updateSettings({ sound: !settings.sound })}
              iconOn={<Volume2 size={16} strokeWidth={2.4} />}
              iconOff={<VolumeX size={16} strokeWidth={2.4} />}
              label="Son"
            />
            {settings.sound && (
              <button
                type="button"
                onClick={() => preview(settings.chimeId, isIOS && settings.ignoreSilentSwitch)}
                className="pressable flex min-h-[36px] items-center rounded-pill bg-alt px-3.5 text-[13px] font-semibold text-ink-2"
              >
                Tester
              </button>
            )}
            {/* Sur iPhone la vibration n'existe pas : un bouton qui ne fait rien tromperait. */}
            {canVibrate && (
              <QuickToggle
                on={settings.vibration}
                onClick={() => updateSettings({ vibration: !settings.vibration })}
                iconOn={<Vibrate size={16} strokeWidth={2.4} />}
                iconOff={<VibrateOff size={16} strokeWidth={2.4} />}
                label="Vibration"
              />
            )}
          </div>
          {settings.sound && notStarted && (
            <p className="mx-auto mt-3 max-w-[34ch] text-[12px] leading-snug text-ink-3">
              Monte le volume de ton téléphone : une app web ne peut pas le régler à ta place. « Tester » pour vérifier.
            </p>
          )}
        </section>
      )}

      {/* Liste a cocher */}
      <section className="mt-7 px-4">
        <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">
          Au programme
        </p>
        <ul className="card divide-y divide-line overflow-hidden">
          {session.items.map((it, i) => {
            const current = i === session.current && !finished;
            return (
              <li key={it.id} className={cx('flex items-center gap-1 pr-2 transition-colors', current && 'bg-accent-soft')}>
                <button
                  type="button"
                  onClick={() => {
                    tap();
                    update((s) => engine.toggleDone(s, i, Date.now(), setupSec));
                  }}
                  aria-label={it.done ? `Décocher ${it.name}` : `Cocher ${it.name}`}
                  aria-pressed={it.done}
                  className="flex h-14 w-14 shrink-0 items-center justify-center"
                >
                  <span
                    className={cx(
                      'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors duration-200',
                      it.done ? 'border-done bg-done text-white animate-check-pop' : 'border-ink/15',
                    )}
                  >
                    {it.done && <Check size={16} strokeWidth={3.2} />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => update((s) => engine.select(s, i, setupSec))}
                  className="min-w-0 flex-1 py-2.5 text-left"
                >
                  <span
                    className={cx(
                      'block text-[15px] font-semibold leading-snug',
                      it.done && 'text-ink-3 line-through decoration-ink-3/50',
                    )}
                  >
                    {it.name}
                  </span>
                  <span className="num block text-[13px] text-ink-2">{itemSummary(it)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Confetti fire={confetti} />

      <Sheet open={confirmEnd} onClose={() => setConfirmEnd(false)} title="Terminer la séance ?">
        <div className="space-y-2 pb-2">
          <p className="num pb-1 text-[15px] text-ink-2">
            {doneCount}/{session.items.length} exercices faits.
          </p>
          <Button variant="danger" full onClick={end}>
            Terminer
          </Button>
          <Button variant="secondary" full onClick={() => setConfirmEnd(false)}>
            Continuer
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

/**
 * Fin de seance : bravo, le temps, et la flamme avec cette seance comptee
 * (elle n'entre dans l'historique qu'au « Terminer », mais elle est faite).
 */
function FinishedCard({ session, now, onEnd }: { session: Session; now: number; onEnd: () => void }) {
  const history = useStore((s) => s.history);
  const goal = useStore((s) => s.settings.dailyGoal);
  const at = session.finishedAt ?? now;
  const streak = useMemo(() => dayStreak([...history.map((h) => h.at), at], goal, new Date(Math.max(at, now))), [history, at, goal, now]);

  return (
    <section className="mx-4 mt-6 flex flex-col items-center rounded-card bg-done-soft px-6 py-9 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-done text-white animate-pr-pop">
        <Check size={34} strokeWidth={3} />
      </span>
      <p className="mt-4 font-display text-[26px] font-black tracking-[-0.03em]">Bravo !</p>
      <p className="num mt-1 text-[15px] text-ink-2">
        Séance terminée · {session.items.length} exercice{session.items.length > 1 ? 's' : ''} ·{' '}
        {clock(engine.elapsedMs(session, now))}
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-sm animate-scale-in">
        <Flame state={streak.todayDone ? 'lit' : streak.current > 0 ? 'pending' : 'out'} />
        <div className="text-left">
          <p className="num font-display text-[22px] font-black leading-none text-orange-600 dark:text-orange-400">
            {streak.current} jour{streak.current > 1 ? 's' : ''}
          </p>
          <p className="mt-1 text-[13px] leading-snug text-ink-2">
            {streak.todayDone
              ? streak.current > 1
                ? 'd’affilée, journée cochée'
                : 'Journée cochée, la flamme est allumée'
              : `Encore ${streak.remaining} séance${streak.remaining > 1 ? 's' : ''} pour cocher la journée`}
          </p>
        </div>
      </div>

      <Button variant="success" className="mt-6 min-w-[200px]" onClick={onEnd}>
        Terminer
      </Button>
    </section>
  );
}

function QuickToggle({
  on,
  onClick,
  iconOn,
  iconOff,
  label,
}: {
  on: boolean;
  onClick: () => void;
  iconOn: React.ReactNode;
  iconOff: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cx(
        'pressable flex min-h-[36px] items-center gap-1.5 rounded-pill px-3.5 text-[13px] font-semibold transition-colors',
        on ? 'bg-accent-soft text-accent' : 'bg-alt text-ink-3',
      )}
    >
      {on ? iconOn : iconOff}
      {label}
    </button>
  );
}
