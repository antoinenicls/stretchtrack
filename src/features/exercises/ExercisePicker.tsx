/**
 * Choix des exercices a ajouter a une seance. Selection multiple, ajout en un
 * appui ; un exercice cree ici est coche d'office.
 */

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '@/store/store';
import { Button, Sheet, cx } from '@/ui/primitives';
import ExerciseBrowser, { ExerciseRowContent } from './ExerciseBrowser';
import ExerciseSheet from './ExerciseSheet';
import type { CategoryId } from '@/types';

export default function ExercisePicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (exerciseIds: string[]) => void;
}) {
  const exercises = useStore((s) => s.exercises);
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState<{ name: string; category?: CategoryId } | null>(null);

  useEffect(() => {
    if (open) setSelected([]);
  }, [open]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Ajouter des exercices"
        tall
        footer={
          <Button
            full
            disabled={selected.length === 0}
            onClick={() => {
              onPick(selected);
              onClose();
            }}
          >
            {selected.length === 0 ? 'Ajouter' : `Ajouter ${selected.length} exercice${selected.length > 1 ? 's' : ''}`}
          </Button>
        }
      >
        <ExerciseBrowser
          sticky
          inSheet
          exercises={exercises}
          onCreate={(name, category) => setCreating({ name, category })}
          renderRow={(exercise) => {
            const on = selected.includes(exercise.id);
            return (
              <button
                type="button"
                onClick={() => toggle(exercise.id)}
                aria-pressed={on}
                className={cx(
                  'flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors',
                  on ? 'bg-accent-soft' : 'active:bg-alt',
                )}
              >
                <ExerciseRowContent exercise={exercise} />
                <span
                  className={cx(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    on ? 'border-accent bg-accent text-white' : 'border-ink/15',
                  )}
                >
                  {on && <Check size={14} strokeWidth={3.2} />}
                </span>
              </button>
            );
          }}
        />
      </Sheet>

      <ExerciseSheet
        open={creating !== null}
        exercise={null}
        initialName={creating?.name}
        initialCategory={creating?.category}
        onClose={() => setCreating(null)}
        onCreated={(e) => setSelected((s) => [...s, e.id])}
      />
    </>
  );
}
