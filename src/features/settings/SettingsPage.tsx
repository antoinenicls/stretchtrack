import { useState, type ReactNode } from 'react';
import { Info, Moon, Smartphone, Sun } from 'lucide-react';
import { useStore } from '@/store/store';
import { CHIMES } from '@/lib/restChime';
import { preview } from '@/lib/feedback';
import { canVibrate, isIOS, platform } from '@/lib/platform';
import { Button, Card, PageTitle, Sheet, Stepper, Toggle, cx, formatSec } from '@/ui/primitives';
import FeedbackLink from '@/features/feedback/FeedbackLink';
import { WhatsNewLink } from '@/features/whatsnew/WhatsNew';
import { InstallLink } from '@/features/install/IOSInstallPrompt';
import BackupSection from '@/features/backup/BackupSection';

const DEVICE = platform === 'ipad' ? 'iPad' : 'iPhone';

const THEMES = [
  ['system', 'Auto', Smartphone],
  ['light', 'Clair', Sun],
  ['dark', 'Sombre', Moon],
] as const;

/** Pourquoi la vibration marche ou non, selon l'appareil qui affiche la page. */
function vibrationInfo(): { hint?: string; title: string; body: ReactNode } {
  if (isIOS) {
    return {
      hint: `Non disponible sur ${DEVICE}`,
      title: `Pas de vibration sur ${DEVICE}`,
      body: (
        <>
          <p>
            Apple ne laisse pas les sites et les apps web faire vibrer l’{DEVICE}. Ce n’est pas un réglage de ton
            téléphone ni un bug de StretchTrack : la fonction n’existe tout simplement pas dans Safari, ni dans les
            autres navigateurs sur iOS.
          </p>
          <p>
            Pour être prévenu à la fin d’un maintien, garde le <strong>son</strong> activé. Avec « Même en mode
            silencieux », tu l’entends aussi quand le bouton silence de l’{DEVICE} est enclenché.
          </p>
        </>
      ),
    };
  }
  if (canVibrate) {
    return {
      title: 'Vibration',
      body: (
        <>
          <p>Ton téléphone vibre à la fin de chaque maintien (deux pulsations) et de chaque pause (une pulsation).</p>
          {platform === 'android' && (
            <p>
              Si rien ne vibre, vérifie que les vibrations sont activées dans les réglages Android (Sons et vibrations)
              et que le mode économie d’énergie ne les coupe pas.
            </p>
          )}
        </>
      ),
    };
  }
  return {
    hint: 'Non disponible sur ce navigateur',
    title: 'Pas de vibration ici',
    body: (
      <>
        <p>
          Ce navigateur ne permet pas aux sites de faire vibrer l’appareil. C’est le cas des ordinateurs et de certains
          navigateurs.
        </p>
        <p>Sur un téléphone Android, avec Chrome, la vibration fonctionne. En attendant, garde le son activé.</p>
      </>
    ),
  };
}

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const [infoOpen, setInfoOpen] = useState(false);
  const vibration = vibrationInfo();
  const ignoreSilent = isIOS && settings.ignoreSilentSwitch;

  return (
    <div className="pb-8">
      <PageTitle>Réglages</PageTitle>

      <div className="space-y-6 px-4 pt-3">
        {/* En tete, comme GymTrack : n'existe que dans Safari, et qui la cherche vient pour elle. */}
        <InstallLink />

        <section>
          <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Signal</p>
          <Card className="divide-y divide-line">
            <Toggle label="Son" checked={settings.sound} onChange={(sound) => update({ sound })} />
            {settings.sound && (
              <div className="px-4 py-3">
                <div className="grid grid-cols-2 gap-2">
                  {CHIMES.map((chime) => (
                    <button
                      key={chime.id}
                      type="button"
                      onClick={() => {
                        update({ chimeId: chime.id });
                        preview(chime.id, ignoreSilent);
                      }}
                      aria-pressed={settings.chimeId === chime.id}
                      className={cx(
                        'pressable min-h-[44px] rounded-xl px-3 font-display text-[15px] font-bold transition-colors',
                        settings.chimeId === chime.id ? 'bg-accent text-white' : 'bg-alt text-ink-2',
                      )}
                    >
                      {chime.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {settings.sound && isIOS && (
              <Toggle
                label="Même en mode silencieux"
                hint={`Le son passe même bouton silence de l’${DEVICE} enclenché. La musique d’une autre app se met en pause pendant la séance.`}
                checked={settings.ignoreSilentSwitch}
                onChange={(ignoreSilentSwitch) => update({ ignoreSilentSwitch })}
              />
            )}
            {settings.sound && (
              <Toggle
                label="Bips de décompte"
                hint="3 dernières secondes"
                checked={settings.countdownBeeps}
                onChange={(countdownBeeps) => update({ countdownBeeps })}
              />
            )}
            <Toggle
              label="Vibration"
              hint={vibration.hint}
              checked={canVibrate && settings.vibration}
              disabled={!canVibrate}
              onChange={(v) => update({ vibration: v })}
            >
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                aria-label="Pourquoi ?"
                className="pressable -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-accent"
              >
                <Info size={22} strokeWidth={2.2} />
              </button>
            </Toggle>
          </Card>
        </section>

        <section>
          <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Chrono</p>
          <Card className="divide-y divide-line">
            <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Mise en place</span>
                <span className="block text-[13px] text-ink-2">Le temps de prendre la position</span>
              </span>
              <Stepper
                label="Mise en place"
                value={settings.setupSec}
                step={5}
                min={0}
                max={60}
                format={(v) => (v === 0 ? 'Aucune' : formatSec(v))}
                unit="s"
                onChange={(setupSec) => update({ setupSec })}
              />
            </div>
            {settings.setupSec > 0 && (
              <div className="px-4 pb-3 pt-1">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-alt p-1" role="radiogroup" aria-label="Quand">
                  {(
                    [
                      ['first', 'Au début'],
                      ['each', 'Avant chaque exercice'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={settings.setupMode === mode}
                      onClick={() => update({ setupMode: mode })}
                      className={cx(
                        'pressable min-h-[40px] rounded-lg px-2 text-[13px] font-bold leading-tight transition-colors',
                        settings.setupMode === mode ? 'bg-raised text-ink shadow-sm' : 'text-ink-2',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[12px] leading-snug text-ink-2">
                  {settings.setupMode === 'first'
                    ? 'Seulement au lancement de la séance. Ensuite, tu te replaces pendant la pause entre deux exercices.'
                    : 'Avant chaque exercice, le premier compris.'}
                </p>
              </div>
            )}
            <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Pause</span>
                <span className="block text-[13px] text-ink-2">
                  {settings.setupMode === 'first' || settings.setupSec === 0
                    ? 'Entre répétitions, côtés et exercices'
                    : 'Entre répétitions et côtés'}
                </span>
              </span>
              <Stepper
                label="Pause"
                value={settings.transitionSec}
                min={0}
                max={60}
                format={(v) => (v === 0 ? 'Aucune' : formatSec(v))}
                unit="s"
                onChange={(transitionSec) => update({ transitionSec })}
              />
            </div>
            <Toggle
              label="Enchaîner les exercices"
              hint={
                settings.setupMode === 'each' && settings.setupSec > 0
                  ? 'La mise en place du suivant démarre seule'
                  : 'Le suivant démarre seul après la pause'
              }
              checked={settings.autoNext}
              onChange={(autoNext) => update({ autoNext })}
            />
            <Toggle
              label="Écran allumé"
              hint="Pendant une séance"
              checked={settings.keepAwake}
              onChange={(keepAwake) => update({ keepAwake })}
            />
          </Card>
        </section>

        <section>
          <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Apparence</p>
          <Card className="px-4 py-3">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-alt p-1" role="radiogroup" aria-label="Thème">
              {THEMES.map(([theme, label, Icon]) => (
                <button
                  key={theme}
                  type="button"
                  role="radio"
                  aria-checked={settings.theme === theme}
                  onClick={() => update({ theme })}
                  className={cx(
                    'pressable flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-bold transition-colors',
                    settings.theme === theme ? 'bg-raised text-ink shadow-sm' : 'text-ink-2',
                  )}
                >
                  <Icon size={16} strokeWidth={2.4} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">
              {settings.theme === 'system'
                ? 'Suit le mode clair ou sombre de ton téléphone.'
                : settings.theme === 'dark'
                  ? 'Toujours sombre, quel que soit le réglage du téléphone.'
                  : 'Toujours clair, quel que soit le réglage du téléphone.'}
            </p>
          </Card>
        </section>

        <BackupSection />

        <section>
          <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Nouveautés</p>
          <WhatsNewLink />
        </section>

        <section>
          <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Ton avis</p>
          <FeedbackLink />
        </section>
      </div>

      <Sheet open={infoOpen} onClose={() => setInfoOpen(false)} title={vibration.title}>
        <div className="space-y-3 pb-2 text-[15px] leading-relaxed text-ink-2 [&_strong]:text-ink">
          {vibration.body}
          <Button variant="secondary" full className="mt-2" onClick={() => setInfoOpen(false)}>
            Compris
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
