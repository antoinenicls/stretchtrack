import { describe, expect, it } from 'vitest';
import { buildProgram, materialize, parseProgram, planImport } from './program';
import type { Exercise, Routine } from '@/types';

const mine: Exercise[] = [
  { id: 'pigeon', name: 'Pigeon', category: 'fessiers', holdSec: 45, bothSides: true, notes: '' },
  { id: 'x1', name: 'Lymphatique hop', category: 'activation', holdSec: 30, bothSides: false, notes: 'Petits sauts' },
];
const routine: Routine = {
  id: 'r',
  name: 'Matin',
  items: [
    { id: 'i1', exerciseId: 'x1', holdSec: 40, reps: 2, notes: '' },
    { id: 'i2', exerciseId: 'pigeon', holdSec: 60, reps: 1, notes: 'Doucement' },
    { id: 'i3', exerciseId: 'supprime', holdSec: 30, reps: 1, notes: '' },
  ],
};

let n = 0;
const makeId = () => `new${++n}`;

describe('program', () => {
  it('aller-retour : un ami sans « Lymphatique hop » le recoit, le Pigeon est rapproche par nom', () => {
    const file = JSON.stringify(buildProgram({ name: 'Matin', note: 'Tiens', routines: [routine], exercises: mine }));
    const parsed = parseProgram(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const theirs = [{ id: 'leur-pigeon', name: 'pigeon' }];
    const plan = planImport(parsed.program, theirs);
    expect(plan.matched).toEqual([{ ref: 'pigeon', exerciseId: 'leur-pigeon' }]);
    expect(plan.missing.map((e) => e.name)).toEqual(['Lymphatique hop']);

    const out = materialize(parsed.program, plan, makeId);
    expect(out.exercises[0]).toMatchObject({ name: 'Lymphatique hop', category: 'activation', notes: 'Petits sauts' });
    // L'exercice supprime ne voyage pas ; les reglages de la seance, si.
    expect(out.routines[0]!.items.map((i) => [i.exerciseId, i.holdSec, i.reps, i.notes])).toEqual([
      [out.exercises[0]!.id, 40, 2, ''],
      ['leur-pigeon', 60, 1, 'Doucement'],
    ]);
  });

  it('refuse ce qui n’est pas un fichier StretchTrack', () => {
    expect(parseProgram('pas du json').ok).toBe(false);
    expect(parseProgram('{"format":"gymtrack.program"}')).toMatchObject({ ok: false, error: expect.stringContaining('GymTrack') });
    expect(parseProgram('{"format":"stretchtrack.program","version":99,"exercises":[],"routines":[]}').ok).toBe(false);
  });

  it('refuse une reference vers un exercice non decrit', () => {
    const raw = { format: 'stretchtrack.program', version: 1, exercises: [], routines: [{ name: 'R', items: [{ ref: 'x' }] }] };
    expect(parseProgram(JSON.stringify(raw)).ok).toBe(false);
  });

  it('ramene les valeurs dans leurs bornes et une categorie inconnue dans Corps entier', () => {
    const raw = {
      format: 'stretchtrack.program',
      version: 1,
      exercises: [{ ref: 'a', name: 'A', category: 'inconnue', holdSec: 99999 }],
      routines: [{ name: 'R', items: [{ ref: 'a', holdSec: -3, reps: 50 }] }],
    };
    const parsed = parseProgram(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.program.exercises[0]).toMatchObject({ category: 'corps-entier', holdSec: 600 });
    expect(parsed.program.routines[0]!.items[0]).toMatchObject({ holdSec: 5, reps: 10 });
  });

  /**
   * Fichier FIGE, tel que StretchTrack l'exporte aujourd'hui (format v1). Des
   * fichiers comme celui-ci circulent deja entre utilisateurs : ils doivent
   * s'importer pour toujours. Ne pas modifier ce texte pour faire passer le
   * test ; si le format evolue, c'est le code qui doit continuer a le lire.
   */
  it('importe toujours un fichier v1 deja en circulation', () => {
    const v1 = `{
      "format": "stretchtrack.program",
      "version": 1,
      "name": "Matin",
      "note": "Tiens, essaie ça",
      "createdAt": 1796000000000,
      "exercises": [
        { "ref": "pigeon", "name": "Pigeon", "category": "fessiers", "holdSec": 45, "bothSides": true, "notes": "" },
        { "ref": "lymphatique-hop", "name": "Lymphatique hop", "category": "activation", "holdSec": 30, "bothSides": false, "notes": "Petits sauts" }
      ],
      "routines": [
        { "name": "Matin", "items": [
          { "ref": "lymphatique-hop", "holdSec": 40, "reps": 2, "notes": "" },
          { "ref": "pigeon", "holdSec": 60, "reps": 1, "notes": "Doucement" }
        ] }
      ]
    }`;
    const parsed = parseProgram(v1);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.program).toMatchObject({ name: 'Matin', note: 'Tiens, essaie ça', createdAt: 1796000000000 });
    expect(parsed.program.exercises.map((e) => [e.name, e.category, e.holdSec, e.bothSides, e.notes])).toEqual([
      ['Pigeon', 'fessiers', 45, true, ''],
      ['Lymphatique hop', 'activation', 30, false, 'Petits sauts'],
    ]);
    expect(parsed.program.routines[0]!.items.map((i) => [i.ref, i.holdSec, i.reps, i.notes])).toEqual([
      ['lymphatique-hop', 40, 2, ''],
      ['pigeon', 60, 1, 'Doucement'],
    ]);
  });
});
