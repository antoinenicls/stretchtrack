/**
 * Recherche, filtre par zone et liste groupee des etirements.
 * Partagee entre l'onglet Exercices et le selecteur d'une seance : les deux
 * listes doivent se lire pareil.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { Plus, Search } from 'lucide-react';
import { CATEGORIES } from '@/data/catalog';
import { Chip, cx } from '@/ui/primitives';
import type { CategoryId, Exercise } from '@/types';

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export default function ExerciseBrowser({
  exercises,
  renderRow,
  onCreate,
  sticky = false,
  inSheet = false,
}: {
  exercises: Exercise[];
  renderRow: (exercise: Exercise) => ReactNode;
  onCreate: (name: string, category: CategoryId | undefined) => void;
  /** Recherche collee en haut quand la liste defile (onglet). */
  sticky?: boolean;
  /** Dans une feuille : la recherche collee prend son fond, pas celui de l'ecran (distincts en sombre). */
  inSheet?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId | null>(null);

  const groups = useMemo(() => {
    const q = normalize(query.trim());
    const filtered = exercises
      .filter((e) => (category ? e.category === category : true))
      .filter((e) => (q ? normalize(e.name).includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return CATEGORIES.map((c) => ({ ...c, items: filtered.filter((e) => e.category === c.id) })).filter(
      (g) => g.items.length > 0,
    );
  }, [exercises, query, category]);

  return (
    <div>
      <div className={cx(inSheet ? 'bg-surface' : 'bg-canvas', 'pb-2', sticky && 'sticky top-0 z-10')}>
        <label className="flex items-center gap-2 rounded-xl bg-alt px-3">
          <Search size={18} className="shrink-0 text-ink-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            placeholder="Rechercher"
            aria-label="Rechercher un exercice"
            className="min-w-0 flex-1 bg-transparent py-2.5 placeholder:text-ink-3 focus:outline-none"
          />
        </label>
        <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <Chip active={category === null} onClick={() => setCategory(null)}>
            Tout
          </Chip>
          {/* Seulement les zones qui ont des exercices : 19 puces, ca ne se parcourt plus. */}
          {CATEGORIES.filter((c) => c.id === category || exercises.some((e) => e.category === c.id)).map((c) => (
            <Chip key={c.id} active={category === c.id} onClick={() => setCategory(category === c.id ? null : c.id)}>
              {c.label}
            </Chip>
          ))}
        </div>
      </div>

      {groups.map((g) => (
        <section key={g.id} className="mt-3">
          <p className="mb-1 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">
            {g.label}
          </p>
          <ul className="card divide-y divide-line overflow-hidden">
            {g.items.map((e) => (
              <li key={e.id}>{renderRow(e)}</li>
            ))}
          </ul>
        </section>
      ))}

      <button
        type="button"
        onClick={() => onCreate(query.trim(), category ?? undefined)}
        className="pressable mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-accent-soft px-4 font-display text-[15px] font-bold text-accent"
      >
        <Plus size={18} strokeWidth={2.6} />
        {query.trim() ? `Créer « ${query.trim()} »` : 'Créer un exercice'}
      </button>
    </div>
  );
}

/** Ligne d'exercice : nom et reglages par defaut. */
export function ExerciseRowContent({ exercise }: { exercise: Exercise }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold leading-snug">{exercise.name}</span>
      <span className="num block text-[13px] text-ink-2">
        {exercise.holdSec} s{exercise.bothSides ? ' · chaque côté' : ''}
      </span>
    </span>
  );
}
