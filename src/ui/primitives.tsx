/**
 * Primitives d'interface, calees sur les tokens de la marque (bleu #0A84FF).
 *
 * Repris de GymTrack. Toute cible interactive fait au moins 44 px de
 * cote : on vise souvent en pleine posture, le bras tendu.
 */

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useSheetDrag } from './useSheetDrag';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* -------------------------------------------------------------------------- */

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'accent'
  | 'tinted'
  | 'danger'
  | 'success';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  full?: boolean;
  children: ReactNode;
}

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white active:bg-accent-dark',
  secondary: 'border-[1.5px] border-ink/15 bg-surface text-ink active:bg-alt',
  ghost: 'bg-transparent text-ink-2 active:bg-alt',
  // Action secondaire mais bien vivante. Une VARIANTE et non un `text-accent`
  // ajoute a `ghost` : entre deux utilitaires de couleur, c'est l'ordre dans
  // la feuille de style generee qui tranche, pas l'ordre des classes, et la
  // couleur d'un variant ne se surcharge donc pas de facon fiable.
  accent: 'bg-transparent text-accent active:bg-line-2',
  // Boutons pleine largeur teintes de la capture Strong : fond doux, texte
  // colore, aucune bordure.
  tinted: 'bg-accent-soft text-accent active:bg-accent-border',
  danger: 'bg-red-50 text-red-600 active:bg-red-100 dark:bg-red-500/15 dark:text-red-400 dark:active:bg-red-500/25',
  success: 'bg-done text-white active:brightness-95',
};

export function Button({
  variant = 'primary',
  full = false,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        'pressable inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill px-5',
        'font-display text-[15px] font-bold',
        'disabled:opacity-40 disabled:active:scale-100',
        full && 'pressable-wide w-full',
        BUTTON_STYLES[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Bouton carre pour une icone seule, dimensionne pour le pouce. */
export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cx(
        'pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
        'bg-alt text-ink-2 active:bg-line-2',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <section className={cx('card', className)}>{children}</section>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="section-label">{children}</p>;
}

/**
 * Puce de filtre, dans une rangee qui defile horizontalement.
 *
 * Partagee entre les deux selecteurs d'exercice : dupliquee, elle finirait par
 * diverger sur un rayon ou une teinte, et deux listes qui se ressemblent sans
 * etre identiques se lisent moins bien que deux listes franchement differentes.
 */
export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'shrink-0 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors duration-200',
        active ? 'bg-accent text-white' : 'bg-alt text-ink-2',
      )}
    >
      {children}
    </button>
  );
}

/** Titre de section, dans la typographie de la landing. */
export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="px-4 pb-2 pt-1">
      <h1 className="font-display text-[32px] font-black leading-[1.04] tracking-[-1.5px]">
        {children}
      </h1>
      {sub && <p className="mt-1 text-[15px] text-ink-2">{sub}</p>}
    </header>
  );
}
/* -------------------------------------------------------------------------- */

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      {icon && <div className="mb-4 text-ink-3">{icon}</div>}
      <p className="font-display text-[19px] font-extrabold tracking-[-0.03em]">{title}</p>
      {children && <p className="mt-2 max-w-[34ch] text-[15px] leading-relaxed text-ink-2">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Feuille modale montant du bas, geste standard sur mobile. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  tall = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * Hauteur FIXE au lieu d'une hauteur qui suit le contenu.
   *
   * Pour les feuilles qui portent une recherche. La feuille est collee au bas
   * de l'ecran : sa hauteur etant celle de son contenu, filtrer la liste la
   * faisait retrecir, et le champ de recherche DESCENDAIT avec elle. Quand
   * plus rien ne correspondait, la feuille se reduisait a presque rien et
   * passait entierement sous le clavier : on ne voyait plus ni ce qu'on tapait,
   * ni la proposition de creer le mouvement manquant.
   *
   * A hauteur fixe, le champ reste ou il est, et ce qui s'affiche dessous
   * aussi, quel que soit le nombre de resultats.
   */
  tall?: boolean;
}) {
  /**
   * On garde la feuille montee le temps de son animation de sortie. Sans ca,
   * elle disparaissait d'un coup a la fermeture : l'ouverture etait animee,
   * la fermeture non, ce qui donnait cette impression de « saut ».
   */
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  // Glisser vers le bas pour fermer, sans rebond de la feuille (voir le hook).
  // `rendered` dans la condition : le panneau n'existe qu'au rendu suivant
  // l'ouverture, et le hook doit s'abonner a ce moment-la.
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useSheetDrag(panelRef, scrollRef, onClose, open && rendered);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;

    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  // Le fond de l'app ne doit pas defiler derriere une feuille ouverte.
  useEffect(() => {
    if (!rendered) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [rendered]);

  if (!rendered) return null;

  // Rendu dans un PORTAIL sur le body, hors de l'arborescence de l'app.
  //
  // Le z-index seul ne suffisait pas : sur Safari iOS, la barre d'onglets
  // continuait d'etre peinte par-dessus la feuille et masquait son bouton de
  // validation, quel que soit l'empilement declare. En sortant la feuille de
  // l'app, elle devient soeur du conteneur principal et rien ne peut plus
  // passer devant.
  //
  // La hauteur suit var(--vh) et non `inset-0` : un element fixe se cale sur
  // le viewport de MISE EN PAGE de Safari, qui inclut la zone de la barre
  // d'URL, alors que l'app occupe le viewport VISIBLE, plus court.
  return createPortal(
    <div
      className="fixed left-0 right-0 top-0 z-[100] flex flex-col justify-end"
      style={{ height: 'var(--vh)' }}
    >
      <button
        type="button"
        aria-label="Fermer"
        onClick={onClose}
        className={cx(
          'absolute inset-0 bg-black/25 dark:bg-black/60',
          closing ? 'animate-fade-out' : 'animate-fade-in',
        )}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'relative flex flex-col',
          tall ? 'h-[88%]' : 'max-h-[88%]',
          closing ? 'animate-slide-down' : 'animate-slide-up',
        )}
      >
      {/* Panneau visible, distinct du conteneur anime : le glissement le decale
          par un style inline, que l'animation d'entree / sortie du conteneur
          ecraserait sinon. */}
      <div
        ref={panelRef}
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[24px] bg-surface"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Poignee : la feuille se ferme en glissant vers le bas. */}
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-ink/15" />
        <div className="flex items-center justify-between border-b border-line px-4 pb-3 pt-1">
          <h2 className="font-display text-[17px] font-extrabold tracking-[-0.03em]">{title}</h2>
          <Button variant="ghost" onClick={onClose} className="px-3">
            Fermer
          </Button>
        </div>
        {/* min-h-0 est indispensable : un element flex refuse de retrecir sous
            la hauteur de son contenu tant qu'on ne l'a pas pose. Sans lui, une
            longue liste fait deborder le panneau de son max-h et pousse le
            pied de page HORS de l'ecran, sous la barre d'onglets. */}
        <div ref={scrollRef} className="scroll-area min-h-0 flex-1 px-4 py-3">{children}</div>
        {footer && <div className="shrink-0 border-t border-line px-4 py-3">{footer}</div>}
      </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Interrupteur, repris de GymTrack. Le libelle est relie a la case par `for` :
 * un bouton glisse dans la ligne ne doit jamais declencher l'interrupteur.
 */
export function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled = false,
  children,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-h-[56px] items-center gap-3 px-4 py-3">
      <label htmlFor={id} className={cx('min-w-0 flex-1', disabled ? 'cursor-default' : 'cursor-pointer')}>
        <span className="block text-[15px] font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{hint}</span>}
      </label>
      {children}
      <label htmlFor={id} className={cx(disabled ? 'cursor-default opacity-40' : 'cursor-pointer')}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.currentTarget.checked)}
          aria-label={label}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={cx(
            'relative block h-[31px] w-[51px] shrink-0 rounded-pill transition-colors duration-200',
            checked ? 'bg-done' : 'bg-ink/10 dark:bg-ink/20',
          )}
        >
          <span
            className={cx(
              'absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform duration-200',
              checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
            )}
          />
        </span>
      </label>
    </div>
  );
}

/**
 * Reglage d'un nombre au pouce : moins, valeur, plus. Un appui sur la valeur
 * ouvre le clavier numerique pour la taper directement, sans enchainer les
 * « + » (passer de 30 s a 2 min, c'etait dix-huit appuis).
 */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  format = (v: number) => String(v),
  unit,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  /** Unite affichee a cote du champ quand on tape la valeur (« s »). */
  unit?: string;
  label: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const n = parseInt(draft.replace(/\D/g, ''), 10);
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
    setDraft(null);
  };

  const btn =
    'pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-alt text-ink-2 active:bg-line-2 disabled:opacity-35';
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button
        type="button"
        className={btn}
        aria-label={`${label} : moins`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Minus size={18} strokeWidth={2.6} />
      </button>
      {draft === null ? (
        <button
          type="button"
          onClick={() => setDraft(String(value))}
          aria-label={`${label} : ${format(value)}, toucher pour saisir`}
          className="num min-h-[40px] min-w-[52px] rounded-lg px-1 text-center font-display text-[17px] font-extrabold underline decoration-ink/20 decoration-dotted underline-offset-4 active:bg-alt"
        >
          {format(value)}
        </button>
      ) : (
        <span className="flex min-w-[52px] items-baseline justify-center gap-0.5">
          {/* autoFocus : le focus doit tomber dans le meme geste que l'appui,
              sinon iOS n'ouvre pas le clavier. */}
          <input
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            value={draft}
            onChange={(e) => setDraft(e.currentTarget.value.replace(/\D/g, '').slice(0, 4))}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') setDraft(null);
            }}
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            aria-label={`${label}${unit ? ` en ${unit === 's' ? 'secondes' : unit}` : ''}`}
            className="num h-10 w-[56px] rounded-lg bg-accent-soft text-center font-display font-extrabold text-ink outline-none ring-2 ring-accent"
            // 17 px : sous 16, Safari zoome sur le champ a la saisie.
            style={{ fontSize: 17 }}
          />
          {unit && <span className="text-[13px] font-semibold text-ink-2">{unit}</span>}
        </span>
      )}
      <button
        type="button"
        className={btn}
        aria-label={`${label} : plus`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Plus size={18} strokeWidth={2.6} />
      </button>
    </div>
  );
}

/** « 45 s », « 1 min 30 ». */
export function formatSec(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m} min ${String(s).padStart(2, '0')}` : `${m} min`;
}
