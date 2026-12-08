/**
 * « Mes données », dans les Reglages : sauvegarder tout dans un fichier, et le
 * restaurer (nouveau telephone, donnees de Safari effacees…).
 *
 * Restaurer FUSIONNE (voir `lib/backup`) : rien de ce qui n'est que sur le
 * telephone ne disparait. Et avant d'ecrire, l'etat d'avant est mis de cote :
 * « Annuler la restauration » y revient, en cas de mauvais fichier.
 */

import { useRef, useState, type ReactNode } from 'react';
import { Check, ChevronRight, Download, RotateCcw, Upload } from 'lucide-react';
import { useStore } from '@/store/store';
import { backupFilename, buildBackup, mergeBackup, parseBackup, type Backup, type BackupData } from '@/lib/backup';
import { countByDay } from '@/lib/streak';
import { saveFile } from '@/lib/files';
import { Button, Sheet, cx } from '@/ui/primitives';

const DATE_FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const SHORT_FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

/** Etat d'avant la derniere restauration, pour pouvoir l'annuler. */
const SNAPSHOT_KEY = 'stretchtrack-avant-restauration';

interface Snapshot {
  at: number;
  data: BackupData;
}

function readSnapshot(): Snapshot | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as Snapshot;
    return typeof snap.at === 'number' && snap.data ? snap : null;
  } catch {
    return null;
  }
}

function currentData(): BackupData {
  const { exercises, routines, settings, history } = useStore.getState();
  return { exercises, routines, settings, history };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

function Row({
  icon,
  label,
  hint,
  onClick,
  tone = 'accent',
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
  tone?: 'accent' | 'muted';
}) {
  return (
    <button type="button" onClick={onClick} className="pressable-wide flex w-full items-center gap-3 p-3.5 text-left active:bg-alt">
      <span
        className={cx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
          tone === 'accent' ? 'bg-accent-soft text-accent' : 'bg-alt text-ink-2',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        <span className="block text-[12px] leading-snug text-ink-2">{hint}</span>
      </span>
      <ChevronRight size={17} className="shrink-0 text-ink-3" />
    </button>
  );
}

export default function BackupSection() {
  const lastBackupAt = useStore((s) => s.lastBackupAt);
  const [saved, setSaved] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(readSnapshot);

  const save = async (): Promise<void> => {
    const backup = buildBackup(currentData());
    const result = await saveFile(JSON.stringify(backup, null, 2), backupFilename(backup.createdAt), 'Sauvegarde StretchTrack');
    if (result === 'cancelled') return;
    useStore.getState().markBackedUp();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 4000);
  };

  return (
    <section>
      <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Mes données</p>
      <div className="card divide-y divide-line overflow-hidden">
        <Row
          icon={saved ? <Check size={19} strokeWidth={2.8} /> : <Download size={19} strokeWidth={2.3} />}
          label={saved ? 'Sauvegarde créée' : 'Sauvegarder mes données'}
          hint={
            lastBackupAt
              ? `Dernière sauvegarde le ${SHORT_FMT.format(lastBackupAt)}. Séances, exercices, réglages et calendrier.`
              : 'Séances, exercices, réglages et calendrier, dans un fichier à garder.'
          }
          onClick={() => void save()}
        />
        <Row
          icon={<Upload size={19} strokeWidth={2.3} />}
          label="Restaurer une sauvegarde"
          hint="Nouveau téléphone, données effacées : reprends tout depuis ton fichier."
          onClick={() => setRestoring(true)}
        />
        {snapshot && (
          <Row
            tone="muted"
            icon={<RotateCcw size={19} strokeWidth={2.3} />}
            label="Annuler la restauration"
            hint={`Revenir aux données d’avant la restauration du ${SHORT_FMT.format(snapshot.at)}.`}
            onClick={() => setUndoing(true)}
          />
        )}
      </div>
      <p className="mt-2 px-1 text-[12px] leading-snug text-ink-3">
        Tes données ne sont que sur ce téléphone. Une sauvegarde de temps en temps, rangée dans Fichiers ou envoyée à
        toi-même, évite de tout perdre.
      </p>

      <RestoreSheet open={restoring} onClose={() => setRestoring(false)} onRestored={() => setSnapshot(readSnapshot())} />

      <Sheet open={undoing} onClose={() => setUndoing(false)} title="Annuler la restauration ?">
        <div className="space-y-3 pb-2">
          <p className="text-[15px] leading-relaxed text-ink-2">
            Tes séances, exercices, réglages et ton calendrier reviennent tels qu’ils étaient juste avant la
            restauration{snapshot ? ` du ${SHORT_FMT.format(snapshot.at)}` : ''}. Ce que tu as fait depuis sera perdu.
          </p>
          <Button
            variant="danger"
            full
            onClick={() => {
              if (snapshot) useStore.getState().setData(snapshot.data);
              try {
                localStorage.removeItem(SNAPSHOT_KEY);
              } catch {
                /* rien */
              }
              setSnapshot(null);
              setUndoing(false);
            }}
          >
            Oui, annuler la restauration
          </Button>
          <Button variant="secondary" full onClick={() => setUndoing(false)}>
            Garder les données actuelles
          </Button>
        </div>
      </Sheet>
    </section>
  );
}

/** En deux temps, comme l'import de seances : on montre ce que contient le fichier, puis on ecrit. */
function RestoreSheet({ open, onClose, onRestored }: { open: boolean; onClose: () => void; onRestored: () => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const reset = (): void => {
    setBackup(null);
    setError(null);
    setDone(false);
  };

  const close = (): void => {
    reset();
    onClose();
  };

  const handleFile = async (file: File): Promise<void> => {
    reset();
    const result = parseBackup(await file.text());
    if (result.ok) setBackup(result.backup);
    else setError(result.error);
  };

  const confirm = (): void => {
    if (!backup) return;
    const before = currentData();
    try {
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: Date.now(), data: before } satisfies Snapshot));
    } catch {
      /* stockage plein : la fusion n'efface rien de toute facon */
    }
    useStore.getState().setData(mergeBackup(before, backup.data));
    onRestored();
    setDone(true);
  };

  const d = backup?.data;
  const days = d ? countByDay(d.history.map((h) => h.at)).size : 0;

  return (
    <Sheet open={open} onClose={close} title="Restaurer une sauvegarde">
      <div className="space-y-4 pb-2">
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) void handleFile(file);
            e.currentTarget.value = '';
          }}
        />

        {!backup && !error && (
          <>
            <p className="text-[15px] leading-relaxed text-ink-2">
              Choisis ton fichier de sauvegarde (il commence par{' '}
              <span className="font-semibold">stretchtrack-sauvegarde</span>). Tu verras ce qu’il contient avant de
              valider.
            </p>
            <Button full variant="tinted" onClick={() => inputRef.current?.click()}>
              <Upload size={17} strokeWidth={2.2} />
              Choisir le fichier
            </Button>
          </>
        )}

        {error && (
          <>
            <p className="rounded-xl bg-red-50 px-4 py-3 text-[14px] leading-snug text-red-700 dark:bg-red-500/15 dark:text-red-300">{error}</p>
            <Button full variant="tinted" onClick={() => inputRef.current?.click()}>
              Choisir un autre fichier
            </Button>
          </>
        )}

        {backup && d && !done && (
          <>
            <div className="card p-4">
              <p className="text-[13px] text-ink-2">
                Sauvegarde du {backup.createdAt ? DATE_FMT.format(backup.createdAt) : 'jour inconnu'}
              </p>
              <ul className="num mt-2 space-y-1 text-[15px] font-semibold">
                <li>{plural(d.routines.length, 'séance')}</li>
                <li>{plural(d.exercises.length, 'exercice')}</li>
                <li>
                  {plural(d.history.length, 'séance')} faite{d.history.length > 1 ? 's' : ''} au calendrier
                  {days > 0 ? `, sur ${plural(days, 'jour')}` : ''}
                </li>
              </ul>
            </div>
            <p className="text-[14px] leading-relaxed text-ink-2">
              Tout ce qui est dans la sauvegarde revient sur ce téléphone, réglages compris. Ce que tu as créé ici
              depuis est gardé : rien n’est effacé. Et tu pourras annuler depuis les Réglages.
            </p>
            <Button full onClick={confirm}>
              Restaurer
            </Button>
            <Button full variant="secondary" onClick={close}>
              Annuler
            </Button>
          </>
        )}

        {done && (
          <>
            <div className="flex items-center gap-3 rounded-xl bg-done-soft px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-done text-white">
                <Check size={18} strokeWidth={3} />
              </span>
              <p className="text-[15px] font-semibold">Données restaurées</p>
            </div>
            <Button full onClick={close}>
              OK
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
