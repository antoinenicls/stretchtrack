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
 */

import { chimeDurationSec, restChimeSample, type ChimeId } from './restChime';

let ctx: AudioContext | null = null;

/** Le contexte ne se cree que sur un geste : ne sur un autre chemin, iOS le laisse muet. */
function getCtx(create: boolean): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx || !create) return ctx;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

async function wake(create = false): Promise<AudioContext | null> {
  const c = getCtx(create);
  if (!c) return null;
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

function chimeBuffer(c: AudioContext, id: ChimeId): AudioBuffer {
  const key = `${id}@${c.sampleRate}`;
  const known = buffers.get(key);
  if (known) return known;
  const frames = Math.ceil(chimeDurationSec(id) * c.sampleRate);
  const buffer = c.createBuffer(1, frames, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = restChimeSample(i / c.sampleRate, id);
  buffers.set(key, buffer);
  return buffer;
}

function playChime(c: AudioContext, at: number, id: ChimeId): AudioScheduledSourceNode {
  const source = c.createBufferSource();
  source.buffer = chimeBuffer(c, id);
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

export type CueKind = 'hold' | 'prep';

interface CueOptions {
  sound: boolean;
  chimeId: ChimeId;
  countdownBeeps: boolean;
}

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
  // Fin d'un maintien : la sonnerie choisie. Fin d'une pause : un « top » aigu.
  return kind === 'hold' ? playChime(c, at, opts.chimeId) : playBlip(c, at, 1568, 0.35, 0.18);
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
      if (t > c.currentTime) pending.push({ node: playBlip(c, t, 880, 0.18), at: t });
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
  if (vibration) navigator.vibrate?.(kind === 'hold' ? [200, 100, 200] : 80);

  const c = ctx;
  if (c && mainCue && mainCueAt !== null && c.currentTime < mainCueAt - 0.05) {
    playEnd(c, c.currentTime, mainCue.kind, mainCue.opts);
  }
}

export function tap(): void {
  navigator.vibrate?.(12);
}

/** Ecoute d'une sonnerie depuis les reglages. */
export function preview(id: ChimeId): void {
  const c = getCtx(true);
  if (!c) return;
  if (c.state !== 'running') void c.resume().catch(() => undefined);
  playChime(c, c.currentTime, id);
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
