import type { AppWire } from "@auni/shared";

/** What pressing an app's switch off does, and what the sheet shows before anything changes. */
export type TurningOff =
  /** Nothing of the owner's sits there: the switch flips at once. */
  | { readonly kind: "free" }
  /** Money sits there, so the sheet first asks, with what off does to it under its amount. */
  | { readonly kind: "question"; readonly outcome: string }
  /**
   * It can't be turned off now: `why` is core's own words, and `fix` the message that starts a
   * chat to change that.
   */
  | { readonly kind: "refused"; readonly why: string; readonly fix: string };

/** What turning `app` off takes, as it stands now. */
export function turningOff(app: AppWire, name: string): TurningOff {
  if (app.stays)
    return {
      kind: "refused",
      why: app.stays,
      fix: `Close every position I have open on ${name}, so I can turn it off.`,
    };
  const usd = app.account?.usd;
  if (!usd || Number(usd) < 0.01) return { kind: "free" };
  // The sheet's big number is the money there, so the line never says it again, and its answer
  // says "Turn off", so it never asks: the line is what off does to that money, set under the
  // amount as its caption, "$4,000 / Stays put". The sheet's title names the app, so the line
  // doesn't again ("Stays in <app>" under the app's own name; 2026-12-02, Halo council round 4).
  return { kind: "question", outcome: "Stays put" };
}
