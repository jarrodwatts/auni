import { FILL } from "./motion";

/**
 * When a hold on a money card's pill sends, and when it never can (direction.md 2 and 7.8).
 * Pure and told the time, so every rule is tested without a browser:
 *
 *   arrive ──500ms──▶ ready ── press ──fill 500ms──▶ armed ── release ──▶ SEND (once)
 *                        ▲          │                                │
 *                        └── drain ◀┴─ release early, slide off 10px, cancel, card replaced
 *
 * Arming is a time fixed when the press begins: the instant the fill is full. A release at or
 * after it sends; one before it drains, and nothing is sent. No timer sends: only the owner
 * letting go does.
 */

/** How long a full press takes, from an empty pill. */
export const FILL_MS = 500;
/** However full a drained fill still was, a press after a near miss takes at least this long. */
export const MIN_LEFT_MS = 300;
/** After a card arrives (or comes forward), presses do nothing at all for this long. */
export const ARRIVE_DELAY_MS = 500;
/** Sliding this far off the pill, in px, lets go of it. */
export const SLIDE_OFF_PX = 10;
/** A click no pointer or key started is a screen reader's or switch's: two within this send. */
const ASSIST_WINDOW_MS = 4_000;
/** A click this soon after a pointer or key on the pill is that press's own, not a second act. */
const OWN_CLICK_MS = 1_200;

export type PressSource = "pointer" | "key";

/** What a release, a cancel or an assistive click comes to. */
export type HoldOutcome =
  { readonly kind: "send" } | { readonly kind: "drain" } | { readonly kind: "ignored" };

export interface Press {
  readonly source: PressSource;
  /** The pointer or key that holds it, which alone can let go of it. */
  readonly holder: number | string;
  readonly startedAt: number;
  /** When the fill is full: a release at or after this sends. */
  readonly armAt: number;
}

/**
 * How long a press takes to arm with the fill already at `fill` (0 to 1): the rest of the fill's
 * curve, but never under MIN_LEFT_MS, so a short tap after a near miss can't send.
 */
export function armingTime(fill: number): number {
  const share = Math.max(0, Math.min(1, fill));
  return Math.max((1 - FILL.inv(share)) * FILL_MS, MIN_LEFT_MS);
}

export class HoldGate {
  /** Presses before this do nothing. Infinity while the card can't be allowed at all. */
  private readyAt = Number.POSITIVE_INFINITY;
  private pressing: Press | null = null;
  /** The last moment a pointer or key touched the pill, so its own click isn't read as a second act. */
  private lastDirect = Number.NEGATIVE_INFINITY;
  /** When an assistive first activation filled the pill, waiting on a second. */
  private assistArmedAt: number | null = null;
  /** Sent: nothing more is sent from this card until it's opened again for a retry. */
  private spent = false;

  get press(): Press | null {
    return this.pressing;
  }

  /** Whether a press now would be taken. */
  ready(now: number): boolean {
    return !this.spent && now >= this.readyAt;
  }

  /** The card is shown, or comes forward: presses wait ARRIVE_DELAY_MS, and any under way ends. */
  arrive(now: number): void {
    this.pressing = null;
    this.assistArmedAt = null;
    this.spent = false;
    this.readyAt = now + ARRIVE_DELAY_MS;
  }

  /** The card can't be allowed now (behind another, in flight, replaced): any press ends, unsent. */
  close(): boolean {
    const had = this.pressing !== null || this.assistArmedAt !== null;
    this.pressing = null;
    this.assistArmedAt = null;
    this.readyAt = Number.POSITIVE_INFINITY;
    return had;
  }

  /** Opened again after a failure or a refusal: it can be held again straight away. */
  reopen(now: number): void {
    this.spent = false;
    this.pressing = null;
    this.assistArmedAt = null;
    this.readyAt = now;
  }

  /**
   * A pointer or key goes down on the pill, with the fill at `fill`. Returns the press, or null
   * when it is ignored: too soon, already pressed, or sent.
   */
  down(source: PressSource, holder: number | string, now: number, fill: number): Press | null {
    this.lastDirect = now;
    if (this.pressing || !this.ready(now)) return null;
    this.assistArmedAt = null;
    this.pressing = { source, holder, startedAt: now, armAt: now + armingTime(fill) };
    return this.pressing;
  }

  /** The holder moved `off` px outside the pill: past SLIDE_OFF_PX, the press ends unsent. */
  move(holder: number | string, off: number): HoldOutcome {
    if (!this.pressing || this.pressing.holder !== holder || off <= SLIDE_OFF_PX)
      return { kind: "ignored" };
    this.pressing = null;
    return { kind: "drain" };
  }

  /** The holder lets go: at or after arming it sends, once; before, it drains. */
  up(holder: number | string, now: number): HoldOutcome {
    this.lastDirect = now;
    const press = this.pressing;
    if (!press || press.holder !== holder) return { kind: "ignored" };
    this.pressing = null;
    if (now < press.armAt) return { kind: "drain" };
    this.spent = true;
    this.readyAt = Number.POSITIVE_INFINITY;
    return { kind: "send" };
  }

  /** The press is lost (pointercancel, a scroll taking over, the page hidden, focus gone). */
  cancel(): HoldOutcome {
    if (!this.pressing) return { kind: "ignored" };
    this.pressing = null;
    return { kind: "drain" };
  }

  /**
   * A click on the pill. One a pointer or key just made is that press's own and does nothing.
   * Any other is an assistive activation: the first fills the pill and waits ("fill"), a second
   * within ASSIST_WINDOW_MS sends.
   */
  click(now: number): HoldOutcome | { readonly kind: "fill" } {
    if (now - this.lastDirect < OWN_CLICK_MS || this.pressing || !this.ready(now))
      return { kind: "ignored" };
    if (this.assistArmedAt !== null && now - this.assistArmedAt < ASSIST_WINDOW_MS) {
      this.assistArmedAt = null;
      this.spent = true;
      this.readyAt = Number.POSITIVE_INFINITY;
      return { kind: "send" };
    }
    this.assistArmedAt = now;
    return { kind: "fill" };
  }

  /** Anything else after an assistive first activation (focus leaving, time running out) undoes it. */
  disarm(): boolean {
    if (this.assistArmedAt === null) return false;
    this.assistArmedAt = null;
    return true;
  }
}
