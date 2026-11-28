import type { CategoryId, Exercise, Routine } from '@/types';

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'nuque', label: 'Nuque' },
  { id: 'epaules', label: 'Épaules' },
  { id: 'bras', label: 'Bras' },
  { id: 'pectoraux', label: 'Pectoraux' },
  { id: 'dos', label: 'Dos' },
  { id: 'hanches', label: 'Hanches' },
  { id: 'fessiers', label: 'Fessiers' },
  { id: 'ischios', label: 'Ischios' },
  { id: 'quadriceps', label: 'Quadriceps' },
  { id: 'mollets', label: 'Mollets' },
];

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

type Seed = [id: string, name: string, category: CategoryId, holdSec: number, bothSides: boolean];

const SEED: Seed[] = [
  ['nuque-laterale', 'Inclinaison latérale de la nuque', 'nuque', 30, true],
  ['nuque-flexion', 'Flexion de la nuque', 'nuque', 30, false],
  ['epaule-croise', 'Bras croisé devant la poitrine', 'epaules', 30, true],
  ['epaule-dos', 'Main dans le dos (serviette)', 'epaules', 30, true],
  ['triceps', 'Triceps derrière la tête', 'bras', 30, true],
  ['avant-bras', 'Extenseurs de l’avant-bras', 'bras', 30, true],
  ['pecs-porte', 'Pectoraux dans l’encadrement de porte', 'pectoraux', 30, true],
  ['dos-enfant', 'Posture de l’enfant', 'dos', 45, false],
  ['dos-chat', 'Chat-vache', 'dos', 30, false],
  ['dos-torsion', 'Torsion allongée', 'dos', 30, true],
  ['psoas-fente', 'Psoas en fente basse', 'hanches', 45, true],
  ['papillon', 'Papillon (adducteurs)', 'hanches', 45, false],
  ['pigeon', 'Pigeon', 'fessiers', 45, true],
  ['fessier-4', 'Figure 4 allongée', 'fessiers', 30, true],
  ['ischio-assis', 'Ischios assis jambe tendue', 'ischios', 30, true],
  ['pince', 'Pince debout', 'ischios', 30, false],
  ['quadri-debout', 'Quadriceps debout, talon-fesse', 'quadriceps', 30, true],
  ['mollet-mur', 'Mollet contre un mur', 'mollets', 30, true],
];

export const SEED_EXERCISES: Exercise[] = SEED.map(([id, name, category, holdSec, bothSides]) => ({
  id,
  name,
  category,
  holdSec,
  bothSides,
  notes: '',
}));

/** Une seance d'exemple, pour que l'app ne s'ouvre pas sur du vide. */
export const SEED_ROUTINES: Routine[] = [
  {
    id: 'routine-soir',
    name: 'Routine du soir',
    items: [
      ['r1', 'dos-enfant', 45, 1],
      ['r2', 'psoas-fente', 30, 2],
      ['r3', 'pigeon', 45, 1],
      ['r4', 'ischio-assis', 30, 2],
      ['r5', 'mollet-mur', 30, 1],
    ].map(([id, exerciseId, holdSec, reps]) => ({
      id: id as string,
      exerciseId: exerciseId as string,
      holdSec: holdSec as number,
      reps: reps as number,
      notes: '',
    })),
  },
];
