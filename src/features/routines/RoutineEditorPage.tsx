/**
 * Une seance : son nom, ses exercices et leurs reglages. Tout s'enregistre au
 * fil de l'eau, il n'y a pas de bouton « Enregistrer » a oublier.
 */

import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, GripVertical, Plus, Share, Trash2 } from 'lucide-react';
import { useStore } from '@/store/store';
import { categoryLabel } from '@/data/catalog';
import { Button, EmptyState, Sheet, Stepper, cx, formatSec } from '@/ui/primitives';
import ExerciseNote from '@/ui/ExerciseNote';
import ExercisePicker from '@/features/exercises/ExercisePicker';
import { useLaunch } from '@/features/session/useLaunch';
import ShareSheet from '@/features/share/ShareSheet';
import { MoveBar, MoveButton, jiggleStyle } from '@/ui/Sortable';
import { useSortable } from '@/ui/useSortable';
import { routineEstimate } from './RoutinesPage';

export default function RoutineEditorPage() {
  const { routineId = '' } = useParams();
  const [params] = useSearchParams();
  const isNew = params.get('nouvelle') === '1';
  const navigate = useNavigate();

  const routine = useStore((s) => s.routines.find((r) => r.id === routineId));
  const exercises = useStore((s) => s.exercises);
  const settings = useStore((s) => s.settings);
  const { updateRoutine, deleteRoutine, addItems, updateItem, removeItem, reorderItems } = useStore.getState();
  const { launch, sheet } = useLaunch();

  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sharing, setSharing] = useState(false);
  /** Mode « Déplacer » : cartes compactes qui fremissent, a maintenir puis glisser. */
  const [moving, setMoving] = useState(false);
  const { dragging, bind } = useSortable({
    enabled: moving,
    onMove: (from, to) => reorderItems(routineId, from, to),
  });
  const itemCount = routine?.items.length ?? 0;
  useEffect(() => {
    if (itemCount < 2) setMoving(false);
  }, [itemCount]);
  /**
   * Exercice dont la corbeille attend un second appui. Le premier la passe au
   * rouge, le second supprime ; sans second appui, elle se desarme seule.
   */
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(null), 3000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  if (!routine) return <Navigate to="/" replace />;

  const leave = () => {
    // Une seance creee puis laissee vide ne merite pas de rester dans la liste.
    if (!routine.name.trim() && routine.items.length === 0) deleteRoutine(routine.id);
    navigate('/');
  };

  const minutes = Math.max(1, Math.round(routineEstimate(routine, exercises, settings) / 60));

  return (
    <div className="pb-8">
      <div className="flex items-center px-2 pt-1">
        <button
          type="button"
          onClick={leave}
          className="pressable flex min-h-[44px] items-center gap-0.5 pr-3 font-display text-[16px] font-bold text-accent"
        >
          <ChevronLeft size={24} strokeWidth={2.6} />
          Séances
        </button>
      </div>

      <div className="px-4">
        <input
          value={routine.name}
          onChange={(e) => updateRoutine(routine.id, { name: e.currentTarget.value })}
          placeholder="Nom de la séance"
          aria-label="Nom de la séance"
          autoFocus={isNew}
          className="w-full bg-transparent font-display text-[28px] font-black tracking-[-1px] placeholder:text-ink-3 focus:outline-none"
          style={{ fontSize: 28 }}
        />
        {routine.items.length > 0 && (
          <p className="num text-[14px] text-ink-2">
            {routine.items.length} exercice{routine.items.length > 1 ? 's' : ''} · ≈ {minutes} min
          </p>
        )}
      </div>

      <div className="mt-4 space-y-3 px-4">
        {routine.items.length === 0 && <EmptyState title="Aucun exercice" />}

        {routine.items.length > 1 &&
          (moving ? (
            <MoveBar hint="Maintiens un exercice, puis fais-le glisser à sa place." onDone={() => setMoving(false)} />
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="min-w-0 flex-1 font-display text-[19px] font-extrabold tracking-[-0.03em]">Exercices</h2>
              <MoveButton onClick={() => setMoving(true)} />
            </div>
          ))}

        {moving && (
          <ul className="space-y-2">
            {routine.items.map((item, index) => {
              const exercise = exercises.find((e) => e.id === item.exerciseId);
              const { ref, onPointerDown, style } = bind(index);
              return (
                <li key={item.id} ref={ref} onPointerDown={onPointerDown} style={style}>
                  <div
                    className={cx('card flex items-center gap-3 px-4 py-3', dragging === index ? 'lifted' : 'jiggle')}
                    style={jiggleStyle(index)}
                  >
                    <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-alt text-[13px] font-bold text-ink-2">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[16px] font-extrabold leading-snug tracking-[-0.02em]">
                        {exercise?.name ?? 'Exercice'}
                      </span>
                      <span className="num block text-[13px] text-ink-2">
                        {formatSec(item.holdSec)}
                        {item.reps > 1 ? ` × ${item.reps}` : ''}
                        {exercise?.bothSides ? ' · chaque côté' : ''}
                      </span>
                    </span>
                    <GripVertical size={22} strokeWidth={2.2} className="shrink-0 text-ink-3" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!moving && routine.items.map((item) => {
          const exercise = exercises.find((e) => e.id === item.exerciseId);
          if (!exercise) return null;
          return (
            <section key={item.id} className="card overflow-hidden">
              <div className="flex items-start gap-2 px-4 pb-1 pt-3">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[16px] font-extrabold leading-snug tracking-[-0.02em]">
                    {exercise.name}
                  </p>
                  <p className="text-[13px] text-ink-3">
                    {categoryLabel(exercise.category)}
                    {exercise.bothSides ? ' · chaque côté' : ''}
                  </p>
                </div>
                <div className="-mr-2 -mt-1 flex shrink-0">
                  <button
                    type="button"
                    aria-label={armed === item.id ? `Confirmer : retirer ${exercise.name}` : `Retirer ${exercise.name}`}
                    onClick={() => {
                      if (armed === item.id) {
                        setArmed(null);
                        removeItem(routine.id, item.id);
                      } else {
                        setArmed(item.id);
                      }
                    }}
                    className={cx(
                      'pressable flex h-10 items-center justify-center gap-1 rounded-xl transition-all duration-200',
                      armed === item.id ? 'bg-red-500 px-2.5 text-white' : 'w-9 text-red-500',
                    )}
                  >
                    <Trash2 size={18} strokeWidth={2.2} />
                    {armed === item.id && <span className="font-display text-[13px] font-bold">Retirer</span>}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-ink-2">Durée</span>
                  <Stepper
                    label="Durée"
                    value={item.holdSec}
                    step={5}
                    min={5}
                    max={600}
                    format={formatSec}
                    unit="s"
                    onChange={(holdSec) => updateItem(routine.id, item.id, { holdSec })}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-ink-2">Répét.</span>
                  <Stepper
                    label="Répétitions"
                    value={item.reps}
                    min={1}
                    max={10}
                    format={(v) => `× ${v}`}
                    onChange={(reps) => updateItem(routine.id, item.id, { reps })}
                  />
                </div>
              </div>

              <div className="pb-2 pt-1">
                <ExerciseNote
                  value={item.notes}
                  onChange={(notes) => updateItem(routine.id, item.id, { notes })}
                  placeholder={exercise.notes || 'Consigne pour cette séance'}
                />
              </div>
            </section>
          );
        })}

        {!moving && (
          <Button variant="tinted" full onClick={() => setPicking(true)}>
            <Plus size={18} strokeWidth={2.6} />
            Ajouter des exercices
          </Button>
        )}

        {!moving && routine.items.length > 0 && (
          <Button full className="min-h-[52px] text-[16px]" onClick={() => launch(routine)}>
            Lancer la séance
          </Button>
        )}

        {!moving && routine.items.length > 0 && (
          <Button variant="tinted" full onClick={() => setSharing(true)}>
            <Share size={17} strokeWidth={2.3} />
            Partager cette séance
          </Button>
        )}

        {!moving && (
          <Button variant="danger" full onClick={() => setConfirmDelete(true)}>
            Supprimer la séance
          </Button>
        )}
      </div>

      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(ids) => addItems(routine.id, ids)} />

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Supprimer la séance ?">
        <div className="space-y-2 pb-2">
          <Button
            variant="danger"
            full
            onClick={() => {
              deleteRoutine(routine.id);
              navigate('/');
            }}
          >
            Oui, supprimer
          </Button>
          <Button variant="secondary" full onClick={() => setConfirmDelete(false)}>
            Annuler
          </Button>
        </div>
      </Sheet>
      <ShareSheet open={sharing} initialIds={[routine.id]} onClose={() => setSharing(false)} />
      {sheet}
    </div>
  );
}
