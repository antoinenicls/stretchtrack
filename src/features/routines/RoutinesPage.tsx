import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ListChecks, MoreHorizontal, Plus, Share } from 'lucide-react';
import { useStore } from '@/store/store';
import { estimateSec } from '@/lib/session';
import { Button, EmptyState, PageTitle } from '@/ui/primitives';
import { useLaunch } from '@/features/session/useLaunch';
import ShareSheet from '@/features/share/ShareSheet';
import ImportSheet from '@/features/share/ImportSheet';
import RoutineMenu from './RoutineMenu';
import type { Exercise, Routine } from '@/types';

/** Duree estimee d'un modele, a partir des exercices de la bibliotheque. */
export function routineEstimate(routine: Routine, exercises: Exercise[], transitionSec: number): number {
  const items = routine.items.flatMap((it) => {
    const ex = exercises.find((e) => e.id === it.exerciseId);
    return ex ? [{ holdSec: it.holdSec, reps: it.reps, bothSides: ex.bothSides }] : [];
  });
  return estimateSec(items, transitionSec);
}

function lastDone(at: number | undefined): string | null {
  if (!at) return null;
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(new Date()) - day(new Date(at))) / 86_400_000);
  if (days <= 0) return 'Faite aujourd’hui';
  if (days === 1) return 'Faite hier';
  return `Faite il y a ${days} j`;
}

export default function RoutinesPage() {
  const routines = useStore((s) => s.routines);
  const exercises = useStore((s) => s.exercises);
  const transitionSec = useStore((s) => s.settings.transitionSec);
  const createRoutine = useStore((s) => s.createRoutine);
  const navigate = useNavigate();
  const { launch, sheet } = useLaunch();
  /** Seances a partager : vide = choix parmi toutes, sinon celle du menu. */
  const [sharing, setSharing] = useState<string[] | null>(null);
  const [menuFor, setMenuFor] = useState<Routine | null>(null);
  const [importing, setImporting] = useState(false);
  const canShare = routines.some((r) => r.items.length > 0);

  const create = () => navigate(`/seances/${createRoutine()}?nouvelle=1`);

  return (
    <div className="pb-6">
      <PageTitle>Séances</PageTitle>

      <div className="mt-3 px-4">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="min-w-0 flex-1 font-display text-[19px] font-extrabold tracking-[-0.03em]">
            Mes séances
          </h2>
          <Button variant="tinted" className="h-9 min-h-0 shrink-0 gap-1 px-3.5 text-[14px]" onClick={create}>
            <Plus size={16} strokeWidth={2.6} />
            Créer
          </Button>
        </div>

        {routines.length === 0 ? (
          <EmptyState
            icon={<ListChecks size={36} />}
            title="Aucune séance"
            action={<Button onClick={create}>Créer une séance</Button>}
          />
        ) : (
          <ul className="stagger space-y-2">
            {routines.map((routine) => {
              const minutes = Math.max(1, Math.round(routineEstimate(routine, exercises, transitionSec) / 60));
              const last = lastDone(routine.lastDoneAt);
              return (
                <li key={routine.id}>
                  <div className="card flex items-center gap-2 p-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/seances/${routine.id}`)}
                      className="min-w-0 flex-1 pl-1 text-left"
                    >
                      <span className="block font-display text-[16px] font-extrabold leading-snug tracking-[-0.02em]">
                        {routine.name || 'Séance sans nom'}
                      </span>
                      <span className="num mt-0.5 block text-[13px] text-ink-2">
                        {routine.items.length} exercice{routine.items.length > 1 ? 's' : ''} · ≈ {minutes} min
                      </span>
                      {last && <span className="mt-0.5 block text-[12px] text-ink-3">{last}</span>}
                    </button>
                    <Button
                      className="px-4"
                      disabled={routine.items.length === 0}
                      onClick={() => launch(routine)}
                    >
                      Lancer
                    </Button>
                    <button
                      type="button"
                      onClick={() => setMenuFor(routine)}
                      aria-label={`Options de ${routine.name || 'la séance'}`}
                      className="pressable -mr-1 flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-ink-3 active:bg-alt"
                    >
                      <MoreHorizontal size={20} strokeWidth={2.4} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Echange avec un ami, par fichier : pas de compte, pas de serveur. */}
        <div className="mt-6 flex gap-2">
          {canShare && (
            <Button variant="tinted" className="flex-1" onClick={() => setSharing([])}>
              <Share size={17} strokeWidth={2.3} />
              Partager
            </Button>
          )}
          <Button variant="tinted" className="flex-1" onClick={() => setImporting(true)}>
            <Download size={17} strokeWidth={2.3} />
            Importer
          </Button>
        </div>
      </div>
      <ShareSheet open={sharing !== null} initialIds={sharing ?? []} onClose={() => setSharing(null)} />
      <RoutineMenu routine={menuFor} onClose={() => setMenuFor(null)} onShare={(r) => setSharing([r.id])} />
      <ImportSheet open={importing} onClose={() => setImporting(false)} />
      {sheet}
    </div>
  );
}
