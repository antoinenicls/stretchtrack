/**
 * Partage de seances, pour qu'un ami les importe dans son StretchTrack.
 *
 * Le fichier embarque la description de chaque exercice (cf. lib/program) : il
 * marche meme si le destinataire n'a pas les memes exercices. Envoi par la
 * feuille de partage du telephone (Messages, WhatsApp, AirDrop…) quand le
 * navigateur sait partager un fichier, sinon telechargement.
 */

import { useEffect, useState } from 'react';
import { Check, Share } from 'lucide-react';
import { useStore } from '@/store/store';
import { buildProgram, normalizeRef } from '@/lib/program';
import { Button, Sheet, cx } from '@/ui/primitives';

function download(content: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Liberee apres coup : sur certains navigateurs, le clic part apres ce tour.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ShareSheet({
  open,
  initialIds,
  onClose,
}: {
  open: boolean;
  /** Seances cochees a l'ouverture. Vide : toutes. */
  initialIds: string[];
  onClose: () => void;
}) {
  const routines = useStore((s) => s.routines).filter((r) => r.items.length > 0);
  const exercises = useStore((s) => s.exercises);
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [shared, setShared] = useState(false);

  const key = initialIds.join(',');
  useEffect(() => {
    if (!open) return;
    const ids = key ? key.split(',') : useStore.getState().routines.filter((r) => r.items.length > 0).map((r) => r.id);
    setSelected(ids);
    const only = ids.length === 1 ? useStore.getState().routines.find((r) => r.id === ids[0]) : undefined;
    setName(only?.name ?? '');
    setNote('');
    setShared(false);
  }, [open, key]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const chosen = routines.filter((r) => selected.includes(r.id));

  const share = async (): Promise<void> => {
    const program = buildProgram({
      name: name.trim() || (chosen.length === 1 ? chosen[0]!.name : '') || 'Séances',
      note: note.trim(),
      routines: chosen,
      exercises,
    });
    const content = JSON.stringify(program, null, 2);
    const filename = `${normalizeRef(program.name) || 'seances'}.stretchtrack.json`;
    const file = new File([content], filename, { type: 'application/json' });

    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: program.name });
      } catch (error) {
        // Feuille de partage refermee sans envoyer : rien a faire.
        if (error instanceof DOMException && error.name === 'AbortError') return;
        download(content, filename);
      }
    } else {
      download(content, filename);
    }
    setShared(true);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Partager des séances">
      <div className="space-y-4 pb-2">
        <p className="text-[15px] leading-relaxed text-ink-2">
          Un fichier à envoyer. La personne l’ouvre avec « Importer », en bas de son onglet Séances.
        </p>

        {routines.length > 1 && (
          <ul className="card divide-y divide-line overflow-hidden">
            {routines.map((r) => {
              const on = selected.includes(r.id);
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => toggle(r.id)}
                    aria-pressed={on}
                    className={cx(
                      'flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left transition-colors',
                      on ? 'bg-accent-soft' : 'active:bg-alt',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-snug">{r.name || 'Séance sans nom'}</span>
                      <span className="num block text-[13px] text-ink-2">
                        {r.items.length} exercice{r.items.length > 1 ? 's' : ''}
                      </span>
                    </span>
                    <span
                      className={cx(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                        on ? 'border-accent bg-accent text-white' : 'border-black/15',
                      )}
                    >
                      {on && <Check size={14} strokeWidth={3.2} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div>
          <input
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            placeholder="Nom : Routine du soir, Mobilité…"
            aria-label="Nom du fichier"
            className="w-full rounded-xl bg-alt px-4 py-3 text-[16px] placeholder:text-ink-3 focus:bg-accent-soft focus:outline-none"
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.currentTarget.value)}
            rows={2}
            placeholder="Un mot pour accompagner les séances (facultatif). Il s’affiche à l’import."
            aria-label="Note jointe"
            className="mt-2 w-full resize-none rounded-xl bg-alt px-4 py-3 text-[16px] placeholder:text-ink-3 focus:bg-accent-soft focus:outline-none"
          />
        </div>

        <p className="text-[13px] leading-relaxed text-ink-3">
          Le fichier contient les séances choisies et leurs exercices, rien d’autre. Les exercices qui manquent chez
          la personne seront créés à l’import.
        </p>

        {shared ? (
          <Button full variant="success" onClick={onClose}>
            <Check size={17} strokeWidth={2.6} />
            Terminé
          </Button>
        ) : (
          <Button full disabled={chosen.length === 0} onClick={() => void share()} className="min-h-[52px]">
            <Share size={17} strokeWidth={2.2} />
            {chosen.length > 1 ? `Envoyer ${chosen.length} séances` : 'Envoyer'}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
