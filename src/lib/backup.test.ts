import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/store/store';
import { buildBackup, mergeBackup, parseBackup, type BackupData } from './backup';

const data: BackupData = {
  exercises: [
    { id: 'pigeon', name: 'Pigeon', category: 'fessiers', holdSec: 45, bothSides: true, notes: '' },
    { id: 'perso', name: 'Mon étirement', category: 'ischios', holdSec: 40, bothSides: false, notes: 'genou souple' },
  ],
  routines: [
    {
      id: 'r1',
      name: 'Matin',
      items: [{ id: 'i1', exerciseId: 'perso', holdSec: 50, reps: 2, notes: 'doux' }],
      lastDoneAt: 1_796_000_000_000,
    },
  ],
  settings: { ...DEFAULT_SETTINGS, sound: false, setupSec: 15, dailyGoal: 2 },
  history: [
    { id: 'h1', routineId: 'r1', name: 'Matin', at: 1_795_900_000_000, durationMs: 420_000, exercises: 1 },
    { id: 'h2', routineId: 'r1', name: 'Matin', at: 1_796_000_000_000, durationMs: 410_000, exercises: 1 },
  ],
};

describe('sauvegarde', () => {
  it('aller-retour : tout revient a l’identique', () => {
    const parsed = parseBackup(JSON.stringify(buildBackup(data, 1_796_100_000_000)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.createdAt).toBe(1_796_100_000_000);
    expect(parsed.backup.data).toEqual(data);
  });

  it('restaurer ne fait rien disparaitre de ce qui n’est que sur le telephone', () => {
    const phone: BackupData = {
      exercises: [
        { id: 'pigeon', name: 'Pigeon', category: 'fessiers', holdSec: 30, bothSides: true, notes: '' },
        { id: 'nouveau', name: 'Créé depuis', category: 'dos', holdSec: 20, bothSides: false, notes: '' },
      ],
      routines: [{ id: 'r9', name: 'Soir', items: [{ id: 'x', exerciseId: 'nouveau', holdSec: 20, reps: 1, notes: '' }] }],
      settings: DEFAULT_SETTINGS,
      history: [{ id: 'h9', routineId: 'r9', name: 'Soir', at: 1_796_200_000_000, durationMs: 60_000, exercises: 1 }],
    };
    const merged = mergeBackup(phone, data);
    expect(merged.exercises.map((e) => e.id)).toEqual(['pigeon', 'perso', 'nouveau']);
    // A identifiant egal, la sauvegarde l'emporte.
    expect(merged.exercises[0]!.holdSec).toBe(45);
    expect(merged.routines.map((r) => r.id)).toEqual(['r1', 'r9']);
    expect(merged.history.map((h) => h.id)).toEqual(['h1', 'h2', 'h9']);
    expect(merged.settings).toEqual(data.settings);
  });

  it('refuse un fichier de seances partagees, en disant quoi en faire', () => {
    const parsed = parseBackup('{"format":"stretchtrack.program","version":1}');
    expect(parsed).toMatchObject({ ok: false, error: expect.stringContaining('Importer') });
  });

  it('refuse une sauvegarde d’une version plus recente et un fichier illisible', () => {
    expect(parseBackup('{"format":"stretchtrack.backup","version":99,"data":{}}').ok).toBe(false);
    expect(parseBackup('pas du json').ok).toBe(false);
  });

  it('ecarte une entree abimee sans rejeter toute la sauvegarde', () => {
    const raw = buildBackup(data) as unknown as { data: { exercises: unknown[]; history: unknown[] } };
    raw.data.exercises.push({ name: 'sans id' }, 42);
    raw.data.history.push({ id: 'h3' });
    const parsed = parseBackup(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.data.exercises).toHaveLength(2);
    expect(parsed.backup.data.history).toHaveLength(2);
  });

  it('une sauvegarde de donnees plus anciennes (v2, sans historique) passe par les migrations', () => {
    const old = {
      format: 'stretchtrack.backup',
      version: 1,
      createdAt: 1,
      stateVersion: 2,
      data: { exercises: data.exercises, routines: data.routines, settings: { sound: true } },
    };
    const parsed = parseBackup(JSON.stringify(old));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.data.history).toHaveLength(1);
    expect(parsed.backup.data.history[0]!.at).toBe(1_796_000_000_000);
    expect(parsed.backup.data.settings.setupSec).toBe(DEFAULT_SETTINGS.setupSec);
  });

  /**
   * Fichier FIGE, tel que StretchTrack sauvegarde aujourd'hui (enveloppe v1,
   * donnees v3). Il doit se restaurer avec toutes les versions a venir. Ne pas
   * modifier ce texte pour faire passer le test : c'est le code qui doit
   * continuer a le lire.
   */
  it('restaure toujours une sauvegarde v1 / donnees v3', () => {
    const v1 = `{
      "format": "stretchtrack.backup",
      "version": 1,
      "createdAt": 1796100000000,
      "stateVersion": 3,
      "data": {
        "exercises": [
          { "id": "perso", "name": "Mon étirement", "category": "ischios", "holdSec": 40, "bothSides": false, "notes": "genou souple" }
        ],
        "routines": [
          { "id": "r1", "name": "Matin", "items": [
            { "id": "i1", "exerciseId": "perso", "holdSec": 50, "reps": 2, "notes": "doux" }
          ], "lastDoneAt": 1796000000000 }
        ],
        "settings": {
          "sound": false, "chimeId": "gong", "countdownBeeps": true, "vibration": true, "transitionSec": 5,
          "setupSec": 15, "dailyGoal": 2, "autoNext": false, "keepAwake": true, "ignoreSilentSwitch": true
        },
        "history": [
          { "id": "h1", "routineId": "r1", "name": "Matin", "at": 1796000000000, "durationMs": 410000, "exercises": 1 }
        ]
      }
    }`;
    const parsed = parseBackup(v1);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const d = parsed.backup.data;
    expect(d.exercises[0]).toMatchObject({ id: 'perso', name: 'Mon étirement', holdSec: 40, notes: 'genou souple' });
    expect(d.routines[0]!.items[0]).toMatchObject({ exerciseId: 'perso', holdSec: 50, reps: 2, notes: 'doux' });
    expect(d.settings).toMatchObject({ sound: false, chimeId: 'gong', setupSec: 15, dailyGoal: 2 });
    // Sauvegarde d'avant le theme sombre : l'app suit le telephone.
    expect(d.settings.theme).toBe('system');
    expect(d.history).toEqual([
      { id: 'h1', routineId: 'r1', name: 'Matin', at: 1796000000000, durationMs: 410000, exercises: 1 },
    ]);
  });
});
