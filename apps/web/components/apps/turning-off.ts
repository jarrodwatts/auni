import type { AppWire } from "@auni/shared";

/** What pressing an app's switch off does, and what the sheet shows before anything changes. */
export type TurningOff =
  /** Nothing of the owner's sits there: the switch flips at once. */
  | { readonly kind: "free" }
  /** Money sits there, so the sheet first asks, with what off does to it beside the answers. */
  | { readonly kind: "question"; readonly title: string; readonly outcome: string }
  /**
   * It can't be turned off now: `why` is core's own words, and `fix` the message that starts a
   * chat to change that.
   */
  | { readonly kind: "refused"; readonly why: string; readonly fix: string };

/** What turning `app` off takes, as it stands now. */
export function turningOff(app: AppWire, name: string): TurningOff {
  if (app.stays)
    return { kind: "refused", why: app.stays, fix: `Close every position I have open on ${name}.` };
  const usd = app.account?.usd;
  if (!usd || Number(usd) < 0.01) return { kind: "free" };
  // The sheet's title names the app and its big number is the money there, so the question
  // says neither again; what off does to that money sits beside the answers, never behind an
  // (i) (2026-12-02, Halo council).
  return { kind: "question", title: "Turn off?", outcome: "Your money stays where it is" };
}
