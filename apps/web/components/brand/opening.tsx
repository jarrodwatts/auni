"use client";

import { useEffect, useState } from "react";

import { Auni, type AuniSize } from "./auni";

/** Still asleep for this long, so the owner sees it wake for them (MOTION.md T18). */
const ASLEEP_MS = 800;
/**
 * The wake itself (T17): a slow stir, the lids flutter open, the body pops up with the curl a
 * beat behind, and it looks up at the owner and holds there a moment.
 */
const WAKE_MS = 1_500;

/**
 * Auni's opening, while the app waits for Auni (core) to answer: Auni asleep for a beat, then it
 * wakes for the owner (the engine's wake) and looks at them. While Auni is only saying whose
 * browser this is, it stays there, awake and with the owner; while Auni (core) is starting
 * (`starting`), it goes on to think, the real thinking pose (eyes up, the brow knit), until it
 * answers. One Auni throughout, so a wait that turns into a start is a transition, never a swap.
 * Reduced motion crossfades the same steps. `data-opened` marks the wake played, for a picture
 * of what follows.
 *
 *   (-_-)  ──800ms──▶  (o_o)  ──1.5s──▶  with the owner, or thinking while Auni starts
 */
export function Opening({
  size = 96,
  starting = false,
}: {
  readonly size?: AuniSize;
  readonly starting?: boolean;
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
  const awake = step === "awake";
  return (
    <span className="flex" data-opened={awake || undefined}>
      <Auni
        label="Auni"
        size={size}
        mood={step === "asleep" ? "asleep" : awake && starting ? "thinking" : "idle"}
      />
    </span>
  );
}
