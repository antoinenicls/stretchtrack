import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store/store';
import { createSession, isFinished } from '@/lib/session';
import { Button, Sheet } from '@/ui/primitives';
import type { Routine } from '@/types';

/**
 * Lancer une seance. Une seule a la fois : si une autre est ouverte, on
 * demande avant de l'abandonner.
 */
export function useLaunch(): { launch: (routine: Routine) => void; sheet: ReactNode } {
  const navigate = useNavigate();
  const [conflict, setConflict] = useState<Routine | null>(null);

  const go = (routine: Routine) => {
    const { exercises, setSession, settings } = useStore.getState();
    const session = createSession(routine, exercises, Date.now(), settings.setupSec);
    if (!session) return;
    setSession(session);
    navigate('/seance');
  };

  const launch = (routine: Routine) => {
    const current = useStore.getState().session;
    // Seance precedente finie mais jamais fermee : on l'enregistre, rien a demander.
    if (current && isFinished(current)) {
      useStore.getState().finishSession();
      go(routine);
      return;
    }
    if (!current) go(routine);
    else if (current.routineId === routine.id) navigate('/seance');
    else setConflict(routine);
  };

  const sheet = (
    <Sheet open={conflict !== null} onClose={() => setConflict(null)} title="Une séance est en cours">
      <div className="space-y-2 pb-2">
        <Button full onClick={() => navigate('/seance')}>
          Reprendre la séance en cours
        </Button>
        <Button
          variant="danger"
          full
          onClick={() => {
            if (conflict) go(conflict);
            setConflict(null);
          }}
        >
          L’abandonner et lancer « {conflict?.name || 'Séance'} »
        </Button>
      </div>
    </Sheet>
  );

  return { launch, sheet };
}
