/**
 * Shell de l'application. Routage par HASH, comme MacroTrack et GymTrack : en
 * PWA iOS, changer de chemin ouvre un mini-Safari par-dessus l'app.
 */

import { useLayoutEffect, useRef } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, Check, ChevronRight, ListChecks, Pause, PersonStanding, Play, Settings as SettingsIcon } from 'lucide-react';
import { cx } from './ui/primitives';
import { useStore } from './store/store';
import * as engine from './lib/session';
import { tap } from './lib/feedback';
import { useSessionRunner } from './features/session/useSessionRunner';
import RoutinesPage from './features/routines/RoutinesPage';
import RoutineEditorPage from './features/routines/RoutineEditorPage';
import SessionPage from './features/session/SessionPage';
import ExercisesPage from './features/exercises/ExercisesPage';
import SettingsPage from './features/settings/SettingsPage';
import ProgressPage from './features/progress/ProgressPage';
import WhatsNew from './features/whatsnew/WhatsNew';
import IOSInstallPrompt from './features/install/IOSInstallPrompt';

const TABS = [
  { to: '/', label: 'Séances', Icon: ListChecks },
  { to: '/suivi', label: 'Suivi', Icon: CalendarCheck },
  { to: '/exercices', label: 'Exercices', Icon: PersonStanding },
  { to: '/reglages', label: 'Réglages', Icon: SettingsIcon },
];

/** Bande opaque du haut : retire le flou d'iOS 26 sur les titres (voir GymTrack). */
const TOP_EDGE = 'calc(env(safe-area-inset-top) + 8px)';

export default function App() {
  useSessionRunner();
  const location = useLocation();
  const inSession = location.pathname === '/seance';

  // C'est le <main> qui defile : chaque ecran doit s'ouvrir en haut, pas a la
  // hauteur ou l'on avait laisse le precedent.
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="flex h-full flex-col" style={{ height: 'var(--vh)', paddingTop: TOP_EDGE }}>
      <div aria-hidden className="fixed inset-x-0 top-0 z-40 bg-canvas" style={{ height: TOP_EDGE }} />
      <main ref={mainRef} className="scroll-area flex-1">
        <div key={location.pathname} className="min-h-full animate-page-in">
          <Routes location={location}>
            <Route path="/" element={<RoutinesPage />} />
            <Route path="/seances/:routineId" element={<RoutineEditorPage />} />
            <Route path="/seance" element={<SessionPage />} />
            <Route path="/suivi" element={<ProgressPage />} />
            <Route path="/exercices" element={<ExercisesPage />} />
            <Route path="/reglages" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      {!inSession && <MiniSessionBar />}
      {/* Invitation a installer l'app (Safari iOS seulement), jamais en meme temps que « Quoi de neuf ». */}
      <IOSInstallPrompt />
      <WhatsNew />

      {!inSession && (
        <nav
          className="relative z-30 shrink-0 border-t border-line bg-canvas/95 backdrop-blur"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <ul className="flex">
            {TABS.map(({ to, label, Icon }) => (
              <li key={to} className="flex-1">
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    cx(
                      'pressable flex min-h-[52px] flex-col items-center justify-center gap-1 pb-1 pt-2',
                      isActive ? 'text-accent' : 'text-ink-3',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cx(
                          'transition-transform duration-300 ease-ease',
                          isActive ? 'scale-110' : 'scale-100',
                        )}
                      >
                        <Icon size={22} strokeWidth={isActive ? 2.4 : 2} />
                      </span>
                      <span className="text-[10px] font-semibold tracking-tight">{label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

/**
 * Seance ouverte ailleurs dans l'app.
 *
 * Deux gestes, deux cibles : le rond Lecture / Pause fait exactement ce que
 * montre son icone (le chrono part ou s'arrete, sans quitter l'ecran), et le
 * reste de la barre rouvre la seance. Avant, le triangle Lecture ouvrait la
 * seance sans lancer le chrono : on appuyait dessus pour rien.
 */
function MiniSessionBar() {
  const session = useStore((s) => s.session);
  const navigate = useNavigate();
  if (!session) return null;
  const done = session.items.filter((i) => i.done).length;
  const finished = engine.isFinished(session);

  const toggle = () => {
    tap();
    const { session: current, setSession } = useStore.getState();
    if (!current) return;
    setSession(current.running ? engine.pause(current, Date.now()) : engine.start(current, Date.now()));
  };

  return (
    <div className="pressable-wide relative z-30 mx-3 mb-2 flex shrink-0 items-center gap-1 rounded-2xl bg-accent py-1.5 pl-1.5 pr-2 text-white shadow-lg">
      {finished ? (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Check size={20} strokeWidth={3} />
        </span>
      ) : (
        <button
          type="button"
          onClick={toggle}
          aria-label={session.running ? 'Mettre le chrono en pause' : 'Lancer le chrono'}
          className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 active:bg-white/30"
        >
          {session.running ? (
            <Pause size={18} strokeWidth={2.6} fill="currentColor" />
          ) : (
            <Play size={18} strokeWidth={2.6} fill="currentColor" className="ml-0.5" />
          )}
        </button>
      )}
      <button
        type="button"
        onClick={() => navigate('/seance')}
        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 pl-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[15px] font-bold leading-tight">{session.name || 'Séance'}</span>
          <span className="num block text-[13px] text-white/80">
            {done}/{session.items.length} · {finished ? 'terminée' : session.running ? 'en cours' : 'en pause'}
          </span>
        </span>
        <span className="flex shrink-0 items-center font-display text-[14px] font-bold">
          Ouvrir
          <ChevronRight size={18} strokeWidth={2.6} />
        </span>
      </button>
    </div>
  );
}
