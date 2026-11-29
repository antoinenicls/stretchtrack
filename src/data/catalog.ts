import type { CategoryId, Exercise, Routine } from '@/types';

export type FamilyId = 'haut' | 'tronc' | 'bas' | 'global';

/**
 * Les categories, rangees en quatre familles. La derniere existe pour tout ce
 * qui n'est pas un muscle : sauts d'activation, rotations type swing de golf,
 * respiration. Sans elle, ces exercices finissaient ranges n'importe ou.
 */
export const FAMILIES: { id: FamilyId; label: string }[] = [
  { id: 'haut', label: 'Haut du corps' },
  { id: 'tronc', label: 'Tronc' },
  { id: 'bas', label: 'Bas du corps' },
  { id: 'global', label: 'Tout le corps' },
];

export const CATEGORIES: { id: CategoryId; label: string; family: FamilyId }[] = [
  { id: 'nuque', label: 'Nuque', family: 'haut' },
  { id: 'epaules', label: 'Épaules', family: 'haut' },
  { id: 'pectoraux', label: 'Pectoraux', family: 'haut' },
  { id: 'bras', label: 'Bras', family: 'haut' },
  { id: 'poignets', label: 'Poignets & avant-bras', family: 'haut' },

  { id: 'dos', label: 'Dos', family: 'tronc' },
  { id: 'lombaires', label: 'Lombaires', family: 'tronc' },
  { id: 'abdos', label: 'Abdos & obliques', family: 'tronc' },

  { id: 'hanches', label: 'Hanches & psoas', family: 'bas' },
  { id: 'adducteurs', label: 'Adducteurs', family: 'bas' },
  { id: 'fessiers', label: 'Fessiers', family: 'bas' },
  { id: 'ischios', label: 'Ischios', family: 'bas' },
  { id: 'quadriceps', label: 'Quadriceps', family: 'bas' },
  { id: 'mollets', label: 'Mollets', family: 'bas' },
  { id: 'chevilles', label: 'Chevilles & pieds', family: 'bas' },

  { id: 'corps-entier', label: 'Corps entier', family: 'global' },
  { id: 'mobilite', label: 'Mobilité & rotations', family: 'global' },
  { id: 'activation', label: 'Activation & sauts', family: 'global' },
  { id: 'respiration', label: 'Respiration & détente', family: 'global' },
];

export const FALLBACK_CATEGORY: CategoryId = 'corps-entier';

export function isCategory(id: unknown): id is CategoryId {
  return CATEGORIES.some((c) => c.id === id);
}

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
  ['avant-bras', 'Extenseurs de l’avant-bras', 'poignets', 30, true],
  ['pecs-porte', 'Pectoraux dans l’encadrement de porte', 'pectoraux', 30, true],
  ['dos-chat', 'Chat-vache', 'dos', 30, false],
  ['dos-enfant', 'Posture de l’enfant', 'lombaires', 45, false],
  ['dos-torsion', 'Torsion allongée', 'lombaires', 30, true],
  ['cobra', 'Cobra', 'abdos', 30, false],
  ['psoas-fente', 'Psoas en fente basse', 'hanches', 45, true],
  ['papillon', 'Papillon', 'adducteurs', 45, false],
  ['pigeon', 'Pigeon', 'fessiers', 45, true],
  ['fessier-4', 'Figure 4 allongée', 'fessiers', 30, true],
  ['ischio-assis', 'Ischios assis jambe tendue', 'ischios', 30, true],
  ['pince', 'Pince debout', 'ischios', 30, false],
  ['quadri-debout', 'Quadriceps debout, talon-fesse', 'quadriceps', 30, true],
  ['mollet-mur', 'Mollet contre un mur', 'mollets', 30, true],
  ['chevilles-cercles', 'Cercles de chevilles', 'chevilles', 20, true],
  ['salutation', 'Salutation au soleil', 'corps-entier', 60, false],
  ['rotations-buste', 'Rotations du buste', 'mobilite', 30, false],
  ['jumping-jacks', 'Jumping jacks', 'activation', 30, false],
  ['respiration-ventrale', 'Respiration ventrale', 'respiration', 60, false],
];

/**
 * Exercices d'origine que la v2 range ailleurs, avec leur ancienne zone. On ne
 * deplace que ceux restes dans cette zone : si l'utilisateur les a deja
 * reclasses lui-meme, son choix prime.
 */
export const RECATEGORIZED: { id: string; from: CategoryId; to: CategoryId }[] = [
  { id: 'avant-bras', from: 'bras', to: 'poignets' },
  { id: 'dos-enfant', from: 'dos', to: 'lombaires' },
  { id: 'dos-torsion', from: 'dos', to: 'lombaires' },
  { id: 'papillon', from: 'hanches', to: 'adducteurs' },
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
