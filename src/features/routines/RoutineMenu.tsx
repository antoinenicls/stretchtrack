/**
 * Les trois points d'une seance, dans la liste : ce qu'on fait d'une seance
 * sans l'ouvrir. La suppression demande un second appui, dans la feuille meme.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Copy, Pencil, Share, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store/store';
import { Button, Sheet, cx } from '@/ui/primitives';
import type { Routine } from '@/types';

/** Ligne d'un menu : une icone, ce que fait l'action, et pourquoi (repris de GymTrack). */
function MenuRow({
  icon,
  label,
  hint,
  onClick,
  danger = false,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable pressable-wide flex w-full items-center gap-3 rounded-xl border border-line px-3 py-3 text-left active:bg-alt"
    >
      <span
        className={cx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
          danger ? 'bg-red-50 text-red-600' : 'bg-accent-soft text-accent',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-[15px] font-semibold', danger && 'text-red-600')}>{label}</span>
        <span className="block text-[12px] leading-snug text-ink-2">{hint}</span>
      </span>
      {!danger && <ChevronRight size={17} className="shrink-0 text-ink-3" />}
    </button>
  );
}

export default function RoutineMenu({
  routine,
  onClose,
  onShare,
}: {
  /** Null : feuille fermee. */
  routine: Routine | null;
  onClose: () => void;
  onShare: (routine: Routine) => void;
}) {
  const navigate = useNavigate();
  const { duplicateRoutine, moveRoutine, deleteRoutine } = useStore.getState();
  const index = useStore((s) => (routine ? s.routines.findIndex((r) => r.id === routine.id) : -1));
  const count = useStore((s) => s.routines.length);
  const [confirming, setConfirming] = useState(false);

  // La feuille garde son dernier contenu pendant l'animation de fermeture.
  const [shown, setShown] = useState<Routine | null>(routine);
  useEffect(() => {
    if (routine) setShown(routine);
    setConfirming(false);
  }, [routine]);

  const r = routine ?? shown;
  if (!r) return null;
  const name = r.name || 'Séance sans nom';

  return (
    <Sheet open={routine !== null} onClose={onClose} title={name}>
      <ul className="space-y-2 pb-2">
        <li>
          <MenuRow
            icon={<Pencil size={19} strokeWidth={2.3} />}
            label="Modifier"
            hint="Nom, exercices, durées et répétitions."
            onClick={() => {
              onClose();
              navigate(`/seances/${r.id}`);
            }}
          />
        </li>
        <li>
          <MenuRow
            icon={<Copy size={19} strokeWidth={2.3} />}
            label="Dupliquer"
            hint="Une copie à adapter, sans toucher à l’originale."
            onClick={() => {
              const id = duplicateRoutine(r.id);
              onClose();
              if (id) navigate(`/seances/${id}`);
            }}
          />
        </li>
        {r.items.length > 0 && (
          <li>
            <MenuRow
              icon={<Share size={19} strokeWidth={2.3} />}
              label="Partager"
              hint="Envoie-la à un ami : il l’importe dans son StretchTrack."
              onClick={() => {
                onClose();
                onShare(r);
              }}
            />
          </li>
        )}
        {count > 1 && (
          <li className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Place dans la liste</span>
              <span className="num block text-[12px] text-ink-2">
                {index + 1} sur {count}
              </span>
            </span>
            <button
              type="button"
              aria-label="Monter"
              disabled={index <= 0}
              onClick={() => moveRoutine(r.id, -1)}
              className="pressable flex h-11 w-11 items-center justify-center rounded-xl bg-alt text-ink-2 active:bg-line-2 disabled:opacity-30"
            >
              <ArrowUp size={19} strokeWidth={2.4} />
            </button>
            <button
              type="button"
              aria-label="Descendre"
              disabled={index >= count - 1}
              onClick={() => moveRoutine(r.id, 1)}
              className="pressable flex h-11 w-11 items-center justify-center rounded-xl bg-alt text-ink-2 active:bg-line-2 disabled:opacity-30"
            >
              <ArrowDown size={19} strokeWidth={2.4} />
            </button>
          </li>
        )}
        <li className="pt-2">
          {confirming ? (
            <div className="space-y-2">
              <p className="px-1 text-[14px] text-ink-2">
                « {name} » sera supprimée. Ses exercices restent dans ta bibliothèque.
              </p>
              <Button
                variant="danger"
                full
                onClick={() => {
                  deleteRoutine(r.id);
                  onClose();
                }}
              >
                <Trash2 size={17} strokeWidth={2.3} />
                Oui, supprimer
              </Button>
              <Button variant="secondary" full onClick={() => setConfirming(false)}>
                Annuler
              </Button>
            </div>
          ) : (
            <MenuRow
              danger
              icon={<Trash2 size={19} strokeWidth={2.3} />}
              label="Supprimer"
              hint="Te demande de confirmer."
              onClick={() => setConfirming(true)}
            />
          )}
        </li>
      </ul>
    </Sheet>
  );
}
