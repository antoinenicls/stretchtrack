/**
 * Pieces communes aux deux listes qu'on reordonne (seances, exercices d'une
 * seance) : le bouton « Déplacer », la barre du mode deplacement, et le
 * decalage qui fait fremir chaque carte a son propre rythme.
 */

import type { CSSProperties } from 'react';
import { ArrowUpDown, Check } from 'lucide-react';
import { Button } from './primitives';

/** Decalage et duree propres a chaque carte : pas deux cartes en rythme. */
export function jiggleStyle(index: number): CSSProperties {
  return {
    animationDelay: `-${((index * 0.37) % 1) * 0.28}s`,
    animationDuration: index % 2 === 0 ? '0.28s' : '0.31s',
  };
}

export function MoveButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="tinted" className="h-9 min-h-0 shrink-0 gap-1 px-3.5 text-[14px]" onClick={onClick}>
      <ArrowUpDown size={15} strokeWidth={2.6} />
      Déplacer
    </Button>
  );
}

/** Remplace l'en-tete de la liste tant qu'on deplace : la consigne, et OK pour finir. */
export function MoveBar({ hint, onDone }: { hint: string; onDone: () => void }) {
  return (
    <div className="mb-3 flex items-center gap-3 rounded-2xl bg-accent-soft px-3.5 py-2.5 animate-fade-in">
      <ArrowUpDown size={18} strokeWidth={2.4} className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-accent">{hint}</p>
      <Button className="h-9 min-h-0 shrink-0 gap-1 px-4 text-[14px]" onClick={onDone}>
        <Check size={16} strokeWidth={3} />
        OK
      </Button>
    </div>
  );
}
