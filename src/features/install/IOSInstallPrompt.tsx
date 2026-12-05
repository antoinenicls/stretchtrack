/**
 * Invitation a installer l'app sur l'ecran d'accueil, sur iPhone et iPad.
 *
 * Reprise de GymTrack et MacroTrack. Safari iOS n'offre aucune invite
 * d'installation automatique, contrairement a Chrome sur Android : sans cette
 * feuille, l'utilisateur ne decouvre jamais que l'app s'installe. Or ouverte
 * dans Safari, elle perd le plein ecran, et la barre d'adresse vient manger la
 * place du chrono.
 *
 * Ecartee, l'invitation ne revient pas avant deux semaines. Jamais par-dessus
 * une seance en cours. Elle se rouvre a la demande depuis les Reglages
 * (`InstallLink`).
 */

import { useEffect, useState } from 'react';
import { ChevronRight, PlusSquare, Share, Smartphone } from 'lucide-react';
import { useStore } from '@/store/store';
import { installSnoozed, isIOSSafari } from '@/lib/install';
import { Button, Sheet } from '@/ui/primitives';

/** Laisse passer le premier affichage avant de recouvrir l'ecran. */
const DELAY_MS = 1500;

/** Demande d'ouverture, emise depuis n'importe quel ecran. */
const OPEN_EVENT = 'stretchtrack:install-prompt';

/** Deja ouverte depuis l'ecran d'accueil. */
function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // Propre a Safari iOS.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** L'invitation a-t-elle un sens ici : Safari iOS, app pas encore installee. */
export function canInstallFromSafari(): boolean {
  return isIOSSafari(navigator.userAgent, navigator.maxTouchPoints) && !isStandalone();
}

/**
 * L'invitation va-t-elle s'ouvrir d'elle-meme a l'ouverture de l'app ?
 * « Quoi de neuf » s'efface alors, pour ne pas empiler deux feuilles.
 */
export function installPromptDue(): boolean {
  const { installPromptDismissedAt, session } = useStore.getState();
  return canInstallFromSafari() && session === null && !installSnoozed(installPromptDismissedAt, Date.now());
}

/** Rouvre l'invitation, sans attendre ni tenir compte d'un refus passe. */
export function openInstallPrompt(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function IOSInstallPrompt() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = (): void => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    if (!installPromptDue()) return;
    const timer = window.setTimeout(() => setOpen(true), DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const dismiss = (): void => {
    setOpen(false);
    useStore.getState().dismissInstallPrompt();
  };

  return (
    <Sheet open={open} onClose={dismiss} title="Installer l’app">
      <div className="space-y-4 pb-2">
        <p className="text-[14px] leading-relaxed text-ink-2">
          Pour une expérience optimale, ajoute StretchTrack à ton écran d’accueil. Elle s’ouvrira en plein écran, comme
          une app native.
        </p>
        <ol className="space-y-3">
          <li className="flex items-start gap-3">
            <span className="shrink-0 rounded-lg bg-accent-soft p-2 text-accent">
              <Share size={18} />
            </span>
            <div>
              <p className="text-[15px] font-semibold">1. Appuie sur « Partager »</p>
              <p className="text-[13px] text-ink-2">L’icône carré et flèche, dans la barre de Safari.</p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="shrink-0 rounded-lg bg-accent-soft p-2 text-accent">
              <PlusSquare size={18} />
            </span>
            <div>
              <p className="text-[15px] font-semibold">2. « Sur l’écran d’accueil »</p>
              <p className="text-[13px] text-ink-2">Fais défiler le menu vers le bas si besoin.</p>
            </div>
          </li>
        </ol>
        <Button full variant="secondary" onClick={dismiss}>
          Plus tard
        </Button>
      </div>
    </Sheet>
  );
}

/**
 * Section des Reglages qui rouvre l'invitation.
 *
 * Absente partout ou elle ne servirait a rien : app deja installee, Android,
 * ordinateur, ou navigateur iOS dont le menu Partager n'est pas le meme.
 */
export function InstallLink() {
  if (!canInstallFromSafari()) return null;

  return (
    <section>
      <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Installation</p>
      <button
        type="button"
        onClick={openInstallPrompt}
        className="card pressable pressable-wide flex w-full items-center gap-3 p-3.5 text-left"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Smartphone size={19} strokeWidth={2.3} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Installer l’app sur l’écran d’accueil</span>
          <span className="block text-[12px] leading-snug text-ink-2">En plein écran, sans la barre de Safari.</span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-ink-3" />
      </button>
    </section>
  );
}
