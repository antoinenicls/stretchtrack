/**
 * La seance en cours : l'exercice du moment en grand, son chrono, un gros
 * bouton Start / Pause, et la liste a cocher dessous.
 */

import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, Pause, Play, RotateCcw, SkipForward, Vibrate, VibrateOff, Volume2, VolumeX } from 'lucide-react';
import { useStore } from '@/store/store';
import * as engine from '@/lib/session';
import { tap } from '@/lib/feedback';
import { canVibrate } from '@/lib/platform';
import { Button, Sheet, cx } from '@/ui/primitives';
import type { Session, SessionItem } from '@/types';

/** Heure courante, rafraichie tant que le chrono tourne. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [active]);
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
  if (session.phase === 'prep') {
    return item.bothSides && session.step % 2 === 1 ? 'Change de côté' : 'Prépare-toi';
  }
  return engine.stepLabel(item, session.step) || 'Tiens la position';
}

export default function SessionPage() {
  const session = useStore((s) => s.session);
  const settings = useStore((s) => s.settings);
  const { setSession, updateSettings, finishSession } = useStore.getState();
  const navigate = useNavigate();
  const now = useNow(session !== null && !engine.isFinished(session));
  const [confirmEnd, setConfirmEnd] = useState(false);

  if (!session) return <Navigate to="/" replace />;

  const item = session.items[session.current]!;
  const finished = engine.isFinished(session);
  const doneCount = session.items.filter((i) => i.done).length;
  const remaining = engine.remainingMs(session, now);
  const duration = engine.phaseDurationMs(session, settings) || 1;
  const progress = Math.min(1, Math.max(0, 1 - remaining / duration));
  const steps = engine.stepsOf(item);
  const isPrep = session.phase === 'prep';

  const update = (fn: (s: Session) => Session) => {
    const current = useStore.getState().session;
    if (current) setSession(fn(current));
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
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur">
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
        <section className="mx-4 mt-6 flex flex-col items-center rounded-card bg-done-soft px-6 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-done text-white animate-pr-pop">
            <Check size={34} strokeWidth={3} />
          </span>
          <p className="mt-4 font-display text-[24px] font-black tracking-[-0.03em]">Séance terminée</p>
          <p className="num mt-1 text-[15px] text-ink-2">
            {session.items.length} exercices · {clock(engine.elapsedMs(session, now))}
          </p>
          <Button variant="success" className="mt-6 min-w-[200px]" onClick={end}>
            Terminer
          </Button>
        </section>
      ) : (
        <section className="px-4 pt-5 text-center">
          <p className="font-display text-[24px] font-black leading-tight tracking-[-0.03em]">{item.name}</p>
          {item.notes && (
            <p className="mx-auto mt-2 max-w-[36ch] rounded-lg border-l-[3px] border-pr bg-pr-soft px-3 py-2 text-left text-[14px] leading-snug text-[#92400E]">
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
              <circle cx="116" cy="116" r={R} fill="none" stroke="#F5F5F7" strokeWidth="14" />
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

          {steps > 1 && (
            <div className="mt-3 flex justify-center gap-1.5" aria-label={`Maintien ${session.step + 1} sur ${steps}`}>
              {Array.from({ length: steps }, (_, i) => (
                <span
                  key={i}
                  className={cx(
                    'h-2 rounded-full transition-all duration-300',
                    i < session.step ? 'w-2 bg-done' : i === session.step ? 'w-5 bg-accent' : 'w-2 bg-black/10',
                  )}
                />
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-6">
            <button
              type="button"
              aria-label="Recommencer"
              onClick={() => update(engine.restartStep)}
              className="pressable flex h-14 w-14 items-center justify-center rounded-full bg-alt text-ink-2 active:bg-line-2"
            >
              <RotateCcw size={22} strokeWidth={2.4} />
            </button>
            <button
              type="button"
              onClick={toggleRun}
              className={cx(
                'pressable flex h-[76px] w-[76px] items-center justify-center rounded-full text-white shadow-lg',
                session.running ? 'bg-ink active:bg-black' : 'bg-accent active:bg-accent-dark',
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
                update((s) => engine.toggleDone(s, s.current));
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
                    update((s) => engine.toggleDone(s, i));
                  }}
                  aria-label={it.done ? `Décocher ${it.name}` : `Cocher ${it.name}`}
                  aria-pressed={it.done}
                  className="flex h-14 w-14 shrink-0 items-center justify-center"
                >
                  <span
                    className={cx(
                      'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors duration-200',
                      it.done ? 'border-done bg-done text-white animate-check-pop' : 'border-black/15',
                    )}
                  >
                    {it.done && <Check size={16} strokeWidth={3.2} />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => update((s) => engine.select(s, i))}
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
