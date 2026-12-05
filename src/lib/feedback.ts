/**
 * Son, vibration et ecran allume.
 *
 * Meme principe que le chrono de repos de GymTrack : les sons sont programmes
 * A L'AVANCE sur l'horloge audio, des que le chrono part. Un compteur
 * JavaScript ralentit en arriere-plan et gele ecran eteint ; l'horloge audio
 * tient l'heure dans le materiel. Aucun lecteur audio n'est ouvert : la
 * musique qui joue a cote n'est jamais coupee.
 *
 * Limites connues : `navigator.vibrate` n'existe pas sur iPhone, et iOS
 * suspend l'audio quand on quitte l'app.
 *
 * BOUTON SILENCE DE L'IPHONE. Par defaut, Safari range le Web Audio dans la
 * categorie « ambiante » d'iOS, celle que le bouton silence coupe. Pour passer
 * outre, il faut se declarer comme un lecteur (« playback ») : c'est ce que
 * fait une app de musique. Contrepartie imposee par iOS : un lecteur ne se
 * melange pas aux autres, la musique d'une autre app se met donc en pause.
 * C'est pour ca qu'on ne le demande que pendant une seance, et que c'est un
 * reglage.
 */

import { FINALE, chimeDurationSec, chimeSample, getChime, type Chime, type ChimeId } from './restChime';
import { isIOS } from './platform';

/* -------------------------------------------------------------------------- */
/* Bouton silence (iPhone)                                                     */
/* -------------------------------------------------------------------------- */

type AudioSessionType = 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';

/** API Audio Session de Safari (iOS 16.4+). Pas encore dans les types du DOM. */
function audioSession(): { type: AudioSessionType } | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as unknown as { audioSession?: { type: AudioSessionType } }).audioSession;
}

/** Reglage actif et seance en cours. */
let silentWanted = false;
/** Ecoute d'une sonnerie dans les reglages : elle doit sonner comme en seance. */
let previewing: number | null = null;
let silentEl: HTMLAudioElement | null = null;

function bypassSilent(): boolean {
  return silentWanted || previewing !== null;
}

/** Un WAV muet d'une demi-seconde, fabrique sur place (aucun fichier a charger). */
function silentWavUrl(): string {
  const rate = 8000;
  const frames = rate / 2;
  const bytes = new Uint8Array(44 + frames);
  const view = new DataView(bytes.buffer);
  const ascii = (o: number, t: string) => [...t].forEach((ch, i) => view.setUint8(o + i, ch.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + frames, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true); // 8 bits : le silence vaut 128
  ascii(36, 'data');
  view.setUint32(40, frames, true);
  bytes.fill(128, 44);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `data:audio/wav;base64,${btoa(bin)}`;
}

/**
 * Applique la categorie voulue. Sur iOS recent, l'API Audio Session suffit.
 * Sur les iOS plus anciens (avant 16.4), le seul levier est de faire jouer un
 * element <audio> : Safari bascule alors toute la page en lecteur, Web Audio
 * compris. On lui fait jouer du silence en boucle. A appeler depuis un geste
 * quand on l'allume : iOS refuse une lecture qui n'en vient pas.
 */
function applySilentMode(): boolean {
  const want = bypassSilent();
  const session = audioSession();
  if (session) {
    const type: AudioSessionType = want ? 'playback' : 'auto';
    if (session.type === type) return false;
    try {
      session.type = type;
      return true;
    } catch {
      /* navigateur qui refuse : on garde le comportement par defaut */
      return false;
    }
  }
  if (!isIOS) return false;
  if (want) {
    silentEl ??= Object.assign(new Audio(silentWavUrl()), { loop: true });
    silentEl.setAttribute('playsinline', '');
    if (silentEl.paused) void silentEl.play().catch(() => undefined);
  } else {
    silentEl?.pause();
  }
  return false;
}

/** Branche ou debranche le passage outre le bouton silence. */
export function setSilentBypass(on: boolean): void {
  if (silentWanted === on) return;
  silentWanted = on;
  applySilentMode();
}

let ctx: AudioContext | null = null;

/** Le contexte ne se cree que sur un geste : ne sur un autre chemin, iOS le laisse muet. */
function getCtx(create: boolean): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx || !create) return ctx;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  // La categorie se pose AVANT de creer le contexte : c'est a sa creation
  // qu'iOS ouvre la session audio.
  applySilentMode();
  ctx = new Ctor();
  return ctx;
}

async function wake(create = false): Promise<AudioContext | null> {
  const c = getCtx(create);
  if (!c) return null;
  // Categorie changee sur un contexte deja lance : iOS ne l'applique qu'a la
  // prochaine ouverture de la session audio. Un arret-relance la provoque.
  if (applySilentMode() && c.state === 'running') {
    try {
      await c.suspend();
    } catch {
      /* rien */
    }
  }
  if (c.state !== 'running') {
    try {
      await c.resume();
    } catch {
      return null;
    }
  }
  return c.state === 'running' ? c : null;
}

/** A appeler une fois au demarrage : chaque geste et chaque retour reveillent l'audio. */
export function primeAudio(): void {
  document.addEventListener('pointerdown', () => void wake(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void wake(false);
  });
}

/* -------------------------------------------------------------------------- */

const buffers = new Map<string, AudioBuffer>();

function chimeBuffer(c: AudioContext, chime: Chime): AudioBuffer {
  const key = `${chime.id}@${c.sampleRate}`;
  const known = buffers.get(key);
  if (known) return known;
  const frames = Math.ceil(chime.durationSec * c.sampleRate);
  const buffer = c.createBuffer(1, frames, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = chimeSample(chime, i / c.sampleRate);
  buffers.set(key, buffer);
  return buffer;
}

function playChime(c: AudioContext, at: number, chime: Chime): AudioScheduledSourceNode {
  const source = c.createBufferSource();
  source.buffer = chimeBuffer(c, chime);
  source.connect(c.destination);
  source.start(at);
  return source;
}

/** Bip court et doux : decompte et depart. */
function playBlip(c: AudioContext, at: number, hz: number, gainPeak = 0.25, dur = 0.09): AudioScheduledSourceNode {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(gainPeak, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
  return osc;
}

/* -------------------------------------------------------------------------- */

/** `final` : le tout dernier maintien, dont la fin termine la seance. */
export type CueKind = 'hold' | 'prep' | 'final';

interface CueOptions {
  sound: boolean;
  chimeId: ChimeId;
  countdownBeeps: boolean;
}

/**
 * Volume des bips. Au plus haut sans saturer : le Web Audio ne peut pas monter
 * le volume du telephone, il ne peut que remplir au maximum ce qu'il laisse.
 */
const BLIP_GAIN = 0.5;
const TOP_GAIN = 0.7;

let pending: { node: AudioScheduledSourceNode; at: number }[] = [];
/** Heure audio du signal de fin de la phase en cours. */
let mainCueAt: number | null = null;
let mainCue: { kind: CueKind; opts: CueOptions } | null = null;
let generation = 0;
let keepAlive: OscillatorNode | null = null;

function startKeepAlive(c: AudioContext): void {
  if (keepAlive) return;
  // Volume quasi nul mais pas nul : une sortie muette laisse la session s'endormir.
  const osc = c.createOscillator();
  const gain = c.createGain();
  gain.gain.value = 0.0001;
  osc.frequency.value = 30;
  osc.connect(gain).connect(c.destination);
  osc.start();
  keepAlive = osc;
}

function stopKeepAlive(): void {
  try {
    keepAlive?.stop();
  } catch {
    /* deja arrete */
  }
  keepAlive?.disconnect();
  keepAlive = null;
}

function playEnd(c: AudioContext, at: number, kind: CueKind, opts: CueOptions): AudioScheduledSourceNode {
  // Fin d'un maintien : la sonnerie choisie. Fin d'une pause ou d'une mise en
  // place : un « top » aigu. Fin de la seance : la fanfare, qu'on n'entend
  // nulle part ailleurs.
  if (kind === 'final') return playChime(c, at, FINALE);
  return kind === 'hold' ? playChime(c, at, getChime(opts.chimeId)) : playBlip(c, at, 1568, TOP_GAIN, 0.18);
}

/**
 * Annule les sons a venir. Ceux qui sonnent deja vont au bout : couper la
 * cloche qui vient de partir parce que la phase suivante se programme serait
 * absurde.
 */
export function cancelCues(): void {
  generation += 1;
  const now = ctx?.currentTime ?? 0;
  for (const p of pending) {
    if (p.at > now + 0.01) {
      try {
        p.node.stop();
      } catch {
        /* rien */
      }
    }
  }
  pending = [];
  mainCueAt = null;
  mainCue = null;
  stopKeepAlive();
}

/** Programme les sons de la phase qui se termine a `endsAt` (heure murale, ms). */
export async function scheduleCues(endsAt: number, kind: CueKind, opts: CueOptions): Promise<void> {
  cancelCues();
  if (!opts.sound) return;
  const mine = generation;
  const c = await wake(true);
  if (!c || mine !== generation) return;

  startKeepAlive(c);
  const at = c.currentTime + Math.max(0, endsAt - Date.now()) / 1000;
  if (opts.countdownBeeps) {
    for (const k of [3, 2, 1]) {
      const t = at - k;
      if (t > c.currentTime) pending.push({ node: playBlip(c, t, 880, BLIP_GAIN), at: t });
    }
  }
  pending.push({ node: playEnd(c, at, kind, opts), at });
  mainCueAt = at;
  mainCue = { kind, opts };
}

/** Au-dela, un signal constate en retard (app en veille) ne s'annonce plus. */
export const LATE_MS = 10_000;

/**
 * Fin de phase constatee par la page. Vibre, et rejoue le son s'il n'a pas pu
 * sortir a l'heure (horloge audio endormie).
 */
export function phaseEnded(kind: CueKind, lateMs: number, vibration: boolean): void {
  if (lateMs > LATE_MS) return;
  if (vibration) navigator.vibrate?.(kind === 'final' ? [150, 80, 150, 80, 400] : kind === 'hold' ? [200, 100, 200] : 80);

  const c = ctx;
  if (c && mainCue && mainCueAt !== null && c.currentTime < mainCueAt - 0.05) {
    playEnd(c, c.currentTime, mainCue.kind, mainCue.opts);
  }
}

export function tap(): void {
  navigator.vibrate?.(12);
}

/**
 * Ecoute d'une sonnerie depuis les reglages. Avec `ignoreSilent`, elle passe
 * le bouton silence le temps de sonner, pour qu'on entende ce qu'on aura en
 * seance.
 */
export function preview(id: ChimeId, ignoreSilent = false): void {
  if (ignoreSilent) {
    if (previewing !== null) window.clearTimeout(previewing);
    previewing = window.setTimeout(() => {
      previewing = null;
      applySilentMode();
    }, (chimeDurationSec(id) + 0.5) * 1000);
  }
  void wake(true).then((c) => {
    if (c) playChime(c, c.currentTime, getChime(id));
  });
}

/**
 * Fanfare de fin, tout de suite : seance terminee a la main (derniere case
 * cochee). Quand c'est le chrono qui la termine, elle est deja programmee.
 */
export function playFinale(sound: boolean, vibration: boolean): void {
  if (vibration) navigator.vibrate?.([150, 80, 150, 80, 400]);
  if (!sound) return;
  void wake(true).then((c) => {
    if (c) playChime(c, c.currentTime, FINALE);
  });
}

/* -------------------------------------------------------------------------- */
/* Ecran allume                                                                */
/* -------------------------------------------------------------------------- */

let lock: WakeLockSentinel | null = null;
let wantLock = false;

async function acquire(): Promise<void> {
  if (!wantLock || lock || document.visibilityState !== 'visible') return;
  try {
    lock = (await navigator.wakeLock?.request('screen')) ?? null;
    lock?.addEventListener('release', () => {
      lock = null;
    });
  } catch {
    lock = null;
  }
}

if (typeof document !== 'undefined') {
  // Le systeme relache le verrou des qu'on quitte l'app : on le reprend au retour.
  document.addEventListener('visibilitychange', () => void acquire());
}

export function setKeepAwake(on: boolean): void {
  wantLock = on;
  if (on) void acquire();
  else {
    void lock?.release().catch(() => undefined);
    lock = null;
  }
}
