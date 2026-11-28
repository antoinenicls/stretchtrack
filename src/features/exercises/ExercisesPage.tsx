import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '@/store/store';
import { PageTitle } from '@/ui/primitives';
import ExerciseBrowser, { ExerciseRowContent } from './ExerciseBrowser';
import ExerciseSheet from './ExerciseSheet';
import type { CategoryId, Exercise } from '@/types';

export default function ExercisesPage() {
  const exercises = useStore((s) => s.exercises);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [creating, setCreating] = useState<{ name: string; category?: CategoryId } | null>(null);

  return (
    <div className="pb-6">
      <PageTitle>Exercices</PageTitle>
      <div className="px-4 pt-2">
        <ExerciseBrowser
          sticky
          exercises={exercises}
          onCreate={(name, category) => setCreating({ name, category })}
          renderRow={(exercise) => (
            <button
              type="button"
              onClick={() => setEditing(exercise)}
              className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-alt"
            >
              <ExerciseRowContent exercise={exercise} />
              {exercise.notes && <span className="h-2 w-2 shrink-0 rounded-full bg-pr" aria-label="A une note" />}
              <ChevronRight size={18} className="shrink-0 text-ink-3" />
            </button>
          )}
        />
      </div>

      <ExerciseSheet open={editing !== null} exercise={editing} onClose={() => setEditing(null)} />
      <ExerciseSheet
        open={creating !== null}
        exercise={null}
        initialName={creating?.name}
        initialCategory={creating?.category}
        onClose={() => setCreating(null)}
      />
    </div>
  );
}
