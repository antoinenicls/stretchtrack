/**
 * Creation et modification d'un etirement de la bibliotheque.
 */

import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, FAMILIES } from '@/data/catalog';
import { uid, useStore } from '@/store/store';
import { Button, Chip, Sheet, Stepper, Toggle, formatSec } from '@/ui/primitives';
import { useAutoGrow } from '@/ui/useAutoGrow';
import type { CategoryId, Exercise } from '@/types';

export default function ExerciseSheet({
  open,
  exercise,
  initialName = '',
  initialCategory,
  onClose,
  onCreated,
}: {
  open: boolean;
  /** Absent : creation. */
  exercise: Exercise | null;
  initialName?: string;
  initialCategory?: CategoryId;
  onClose: () => void;
  onCreated?: (exercise: Exercise) => void;
}) {
  const saveExercise = useStore((s) => s.saveExercise);
  const deleteExercise = useStore((s) => s.deleteExercise);
  const usedIn = useStore((s) =>
    exercise ? s.routines.filter((r) => r.items.some((it) => it.exerciseId === exercise.id)).length : 0,
  );

  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryId>('dos');
  const [holdSec, setHoldSec] = useState(30);
  const [bothSides, setBothSides] = useState(false);
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  useAutoGrow(notesRef, notes);

  useEffect(() => {
    if (!open) return;
    setName(exercise?.name ?? initialName);
    setCategory(exercise?.category ?? initialCategory ?? 'dos');
    setHoldSec(exercise?.holdSec ?? 30);
    setBothSides(exercise?.bothSides ?? false);
    setNotes(exercise?.notes ?? '');
    setConfirmDelete(false);
  }, [open, exercise, initialName, initialCategory]);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: Exercise = { id: exercise?.id ?? uid(), name: trimmed, category, holdSec, bothSides, notes: notes.trim() };
    saveExercise(next);
    if (!exercise) onCreated?.(next);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={exercise ? 'Modifier l’exercice' : 'Nouvel exercice'}
      footer={
        <Button full disabled={!name.trim()} onClick={save}>
          Enregistrer
        </Button>
      }
    >
      <div className="space-y-5 pb-2">
        <input
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Nom de l’étirement"
          aria-label="Nom de l’étirement"
          autoFocus={!exercise}
          className="w-full rounded-xl bg-alt px-4 py-3 font-semibold placeholder:text-ink-3 focus:outline-none"
        />

        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">Catégorie</p>
          <div className="space-y-3">
            {FAMILIES.map((f) => (
              <div key={f.id}>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[1.2px] text-ink-3">{f.label}</p>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.filter((c) => c.family === f.id).map((c) => (
                    <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
                      {c.label}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card divide-y divide-line">
          <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1 text-[15px] font-semibold">Durée</span>
            <Stepper label="Durée" value={holdSec} step={5} min={5} max={600} format={formatSec} unit="s" onChange={setHoldSec} />
          </div>
          <Toggle label="Chaque côté" hint="Gauche puis droite" checked={bothSides} onChange={setBothSides} />
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">Notes</p>
          <textarea
            ref={notesRef}
            value={notes}
            onChange={(e) => setNotes(e.currentTarget.value)}
            rows={2}
            placeholder="Placement, respiration…"
            aria-label="Notes"
            className="w-full resize-none overflow-hidden rounded-xl bg-alt px-4 py-3 leading-snug placeholder:text-ink-3 focus:outline-none"
          />
        </div>

        {exercise &&
          (confirmDelete ? (
            <div className="space-y-2">
              {usedIn > 0 && (
                <p className="text-[14px] text-ink-2">
                  Il sera aussi retiré de {usedIn} séance{usedIn > 1 ? 's' : ''}.
                </p>
              )}
              <Button
                variant="danger"
                full
                onClick={() => {
                  deleteExercise(exercise.id);
                  onClose();
                }}
              >
                Oui, supprimer
              </Button>
            </div>
          ) : (
            <Button variant="danger" full onClick={() => setConfirmDelete(true)}>
              Supprimer l’exercice
            </Button>
          ))}
      </div>
    </Sheet>
  );
}
