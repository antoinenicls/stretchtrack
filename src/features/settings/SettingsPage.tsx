import { useStore } from '@/store/store';
import { CHIMES } from '@/lib/restChime';
import { preview } from '@/lib/feedback';
import { Card, PageTitle, Stepper, Toggle, cx, formatSec } from '@/ui/primitives';

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);

  return (
    <div className="pb-8">
      <PageTitle>Réglages</PageTitle>

      <div className="space-y-6 px-4 pt-3">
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
                        preview(chime.id);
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
              hint={canVibrate ? undefined : 'Non disponible sur cet appareil'}
              checked={settings.vibration}
              onChange={(vibration) => update({ vibration })}
            />
          </Card>
        </section>

        <section>
          <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">Chrono</p>
          <Card className="divide-y divide-line">
            <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Pause</span>
                <span className="block text-[13px] text-ink-2">Entre répétitions et côtés</span>
              </span>
              <Stepper
                label="Pause"
                value={settings.transitionSec}
                min={0}
                max={60}
                format={(v) => (v === 0 ? 'Aucune' : formatSec(v))}
                onChange={(transitionSec) => update({ transitionSec })}
              />
            </div>
            <Toggle
              label="Enchaîner les exercices"
              hint="Le suivant démarre seul"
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
      </div>
    </div>
  );
}
