"use client";

import { useStoredFlag } from "@/components/places/stored-state";

/**
 * The money moment's one sound and its few taps (direction.md 2, Landed, and 7.11): two struck
 * notes a rising fourth apart through Web Audio set to ambient, so the silent switch silences it
 * and the owner's music keeps playing, and on Android a short vibration. Each has an off switch in
 * Settings, kept on this device. Played only on the device that committed, only while the page is
 * visible, and only within ten seconds of the release.
 */

const SOUND_KEY = "auni:money-sound";
const HAPTICS_KEY = "auni:money-haptics";

/** Whether money landing plays its sound on this device; on until the owner turns it off. */
export function useMoneySound() {
  return useStoredFlag(SOUND_KEY, true);
}

/** Whether a hold arming and money landing vibrate on this device (Android only). */
export function useMoneyHaptics() {
  return useStoredFlag(HAPTICS_KEY, true);
}

/**
 * Whether this device can vibrate at all: Settings shows the switch only where it does something.
 * A computer's Chrome has `navigator.vibrate` and no motor to run, so it counts only on a touch
 * screen.
 */
export function canVibrate(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function" &&
    typeof matchMedia === "function" &&
    matchMedia("(pointer: coarse)").matches
  );
}

function on(key: string): boolean {
  try {
    return localStorage.getItem(key) !== "0";
  } catch {
    return true;
  }
}

/** A short vibration, where the device has one and the owner hasn't turned it off. */
export function buzz(pattern: number | number[]): void {
  if (!canVibrate() || !on(HAPTICS_KEY)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // A device that refuses simply stays still.
  }
}

/** How late a sound may play after the release that earned it. */
const SOUND_WITHIN_MS = 10_000;

let context: AudioContext | null = null;
let unlocked = false;

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };
type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

/** Makes the audio context, once. Its first making blocks the page for tens of ms. */
function makeContext(): AudioContext | null {
  if (context) return context;
  try {
    const session = (navigator as AudioSessionNavigator).audioSession;
    if (session) session.type = "ambient";
  } catch {
    // Older browsers have no audio session; Web Audio is ambient there already on iPhone.
  }
  try {
    const Context = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (Context) context = new Context({ latencyHint: "interactive" });
  } catch {
    context = null;
  }
  return context;
}

/**
 * Makes the audio context while a sheet waits, when the page is idle: made inside a hold, it
 * blocked the page for 25 to 60ms (once over a second) and held the release back (2026-12-01
 * e2e). It is made quiet; the release that sends a move resumes it (unlockAudio).
 */
export function prepareAudio(): void {
  if (context || typeof window === "undefined" || !on(SOUND_KEY)) return;
  const idle = window.requestIdleCallback ?? ((then: () => void) => window.setTimeout(then, 200));
  idle(() => void makeContext(), { timeout: 2_000 });
}

/**
 * Resumes the audio inside a release or a key, which iPhone counts as a gesture where a press
 * down is not; the release that sends a move is the one that earns its sound.
 */
export function unlockAudio(): void {
  if (!on(SOUND_KEY)) return;
  const audio = makeContext();
  if (!audio) return;
  if (audio.state !== "running") audio.resume().catch(() => undefined);
  if (unlocked) return;
  try {
    const silence = audio.createBufferSource();
    silence.buffer = audio.createBuffer(1, 1, audio.sampleRate || 44_100);
    silence.connect(audio.destination);
    silence.start(0);
    unlocked = true;
  } catch {
    unlocked = false;
  }
}

/**
 * The landing sound, timed by the audio clock to land `inMs` from now (when the tick's stroke
 * ends), less the output's own latency. Says whether it played.
 */
export function chime(inMs: number, releasedAt: number, now: number): boolean {
  if (!on(SOUND_KEY) || document.visibilityState !== "visible") return false;
  if (now - releasedAt > SOUND_WITHIN_MS) return false;
  const audio = context;
  if (!audio || audio.state !== "running") return false;
  const lead = audio.outputLatency || audio.baseLatency || 0;
  const start = audio.currentTime + Math.max(0.005, inMs / 1000 - lead);
  const out = audio.createGain();
  const soften = audio.createBiquadFilter();
  soften.type = "lowpass";
  soften.frequency.value = 6_500;
  soften.Q.value = 0.5;
  out.connect(soften).connect(audio.destination);
  // One struck note: a warm fundamental, a soft octave, a faint twelfth, and an octave below
  // that dies in 50ms to give the strike weight without loudness. Peak about -16 dBFS.
  const note = (frequency: number, at: number, peak: number, length: number) => {
    for (const [multiple, gain, decay] of [
      [1, 1, length],
      [2, 0.2, length * 0.5],
      [3, 0.05, length * 0.3],
      [0.5, 0.22, 0.05],
    ] as const) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency * multiple;
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.setTargetAtTime(peak * gain, at, 0.0015);
      envelope.gain.setTargetAtTime(0, at + 0.006, decay / 4.5);
      oscillator.connect(envelope).connect(out);
      oscillator.start(at);
      oscillator.stop(at + decay + 0.1);
    }
  };
  note(987.77, start, 0.12, 0.3); // B5
  note(1318.51, start + 0.078, 0.1, 0.4); // E6: a rising fourth, in the haptic's own tempo
  return true;
}
