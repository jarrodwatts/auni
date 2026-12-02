"use client";

import { useEffect, useState } from "react";

import { Auni, type AuniSize } from "./auni";

/** Still asleep for this long, so the owner sees it wake for them (MOTION.md T18). */
const ASLEEP_MS = 800;
/** The wake itself (T17): a stir, the lids flutter open, the curl springs, it looks up. */
const WAKE_MS = 1_100;

/**
 * Auni's opening, as the app opens: Auni asleep for a beat, then it wakes for the owner, the
 * engine's wake (it stirs with a deeper breath, its lids flutter open, the body pops up, the
 * curl springs from its sleepy hook past rest and back, and it looks at the owner). Then it is
 * here (idle), or, while Auni itself is still `starting`, thinks gently until it's ready. One
 * Auni throughout, so opening into starting is a transition, never a swap. Reduced motion
 * crossfades the same steps. `data-opened` marks the wake played, for a picture of what follows.
 *
 *   (-_-)  ──800ms──▶  (o_o)  ──▶  here, or thinking gently while it starts
 */
export function Opening({
  starting = false,
  size = 96,
}: {
  /** Auni itself is starting: once awake, it thinks gently until it answers. */
  readonly starting?: boolean;
  readonly size?: AuniSize;
}) {
  const [step, setStep] = useState<"asleep" | "waking" | "awake">("asleep");
  useEffect(() => {
    const wake = setTimeout(() => setStep("waking"), ASLEEP_MS);
    const woken = setTimeout(() => setStep("awake"), ASLEEP_MS + WAKE_MS);
    return () => {
      clearTimeout(wake);
      clearTimeout(woken);
    };
  }, []);
  const thinking = starting && step === "awake";
  return (
    <span className="flex" data-opened={step === "awake" || undefined}>
      <Auni
        label="Auni"
        size={size}
        mood={step === "asleep" ? "asleep" : thinking ? "thinking" : "idle"}
        intensity={thinking ? 0.5 : 1}
      />
    </span>
  );
}
