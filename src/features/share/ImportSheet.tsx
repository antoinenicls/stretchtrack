/**
 * Import de seances recues. En deux temps : on analyse, on annonce exactement
 * ce qui va etre ajoute, et seulement ensuite on ecrit.
 */

import { useRef, useState } from 'react';
import { Check, Upload } from 'lucide-react';
import { uid, useStore } from '@/store/store';
import { materialize, parseProgram, planImport, type ImportPlan, type Program } from '@/lib/program';
import { Button, Sheet } from '@/ui/primitives';

const DATE_FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const reset = (): void => {
    setProgram(null);
    setPlan(null);
    setError(null);
    setDone(false);
  };

  const close = (): void => {
    reset();
    onClose();
  };

  const handleFile = async (file: File): Promise<void> => {
    reset();
    const result = parseProgram(await file.text());
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setProgram(result.program);
    setPlan(planImport(result.program, useStore.getState().exercises));
  };

  const confirm = (): void => {
    if (!program || !plan) return;
    const { exercises, routines } = materialize(program, plan, uid);
    useStore.getState().importProgram(exercises, routines);
    setDone(true);
  };

  return (
    <Sheet open={open} onClose={close} title="Importer des séances">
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

        {!program && !error && (
          <>
            <p className="text-[15px] leading-relaxed text-ink-2">
              On t’a envoyé un fichier de séances StretchTrack (il finit par <span className="font-semibold">.stretchtrack.json</span>).
              Sélectionne-le : tu verras ce qu’il contient avant de valider.
            </p>
            <Button full variant="tinted" onClick={() => inputRef.current?.click()}>
              <Upload size={17} strokeWidth={2.2} />
              Choisir le fichier
            </Button>
          </>
        )}

        {error && (
          <>
            <p className="rounded-xl border-l-[3px] border-pr bg-pr-soft px-3 py-2.5 text-[14px] leading-snug text-[#92400E]">
              {error}
            </p>
            <Button full variant="secondary" onClick={() => inputRef.current?.click()}>
              Choisir un autre fichier
            </Button>
          </>
        )}

        {program && plan && !done && (
          <>
            <div>
              <p className="font-display text-[19px] font-extrabold tracking-[-0.03em]">{program.name}</p>
              <p className="mt-0.5 text-[13px] text-ink-2">Créé le {DATE_FMT.format(new Date(program.createdAt))}</p>
            </div>

            {program.note && (
              <p className="rounded-xl border-l-[3px] border-pr bg-pr-soft px-3 py-2.5 text-[14px] leading-snug text-[#92400E]">
                {program.note}
              </p>
            )}

            <ul className="space-y-1.5 rounded-xl border border-line p-3 text-[14px]">
              <li className="flex justify-between gap-3">
                <span className="text-ink-2">Séances ajoutées</span>
                <span className="num font-bold">{plan.routineCount}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-ink-2">Exercices déjà chez toi</span>
                <span className="num font-bold">{plan.matched.length}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-ink-2">Exercices à créer</span>
                <span className="num font-bold">{plan.missing.length}</span>
              </li>
            </ul>

            <p className="text-[13px] leading-relaxed text-ink-3">
              {program.routines.map((r) => r.name || 'Séance sans nom').join(', ')}.
              {plan.missing.length > 0 && ` À créer : ${plan.missing.map((e) => e.name).join(', ')}.`}
            </p>

            <p className="text-[13px] leading-relaxed text-ink-3">
              Rien n’est remplacé : tes séances et tes exercices actuels ne bougent pas.
            </p>

            <Button full onClick={confirm}>
              Ajouter à mes séances
            </Button>
          </>
        )}

        {done && (
          <>
            <p className="rounded-xl bg-done-soft px-3 py-2.5 text-[14px] font-semibold text-done">
              C’est fait : {plan?.routineCount === 1 ? 'la séance est' : 'les séances sont'} dans ta liste.
            </p>
            <Button full variant="success" onClick={close}>
              <Check size={17} strokeWidth={2.6} />
              Terminé
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
