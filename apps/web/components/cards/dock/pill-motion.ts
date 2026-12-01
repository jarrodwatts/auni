import { springCurve, springRestsAt, springs } from "@/lib/motion";

import { FILL_MS, MIN_LEFT_MS } from "./hold";
import { animate, Channel, fade, FILL } from "./motion";

/**
 * The hold pill's own motion (direction.md 2, Commit), on the parts hold-pill.tsx draws: the
 * pill itself, its fill of Auni's light and the bloom under it, and the shade reduced motion
 * darkens with. A press shows in the frame the finger lands: down to 0.97, the light pouring in
 * from the leading edge with its bloom spreading under it, and at the arming instant a spring
 * back up to 1 under the finger (the detent), as its words turn to "Let go to buy" (`data-armed`
 * on the hold, which the pill's words read). Every money-out commit in Auni moves through this
 * one: a card's sheet, a receipt's Try again, and Withdraw.
 */
export class PillMotion {
  readonly press: Channel;
  readonly fill: Channel;

  constructor(
    readonly hold: HTMLElement,
    fill: HTMLElement,
    bloom: HTMLElement,
    readonly dark: HTMLElement,
    private readonly reduced: () => boolean,
  ) {
    this.press = new Channel(1, [{ el: hold, style: (s) => ({ transform: `scale(${s})` }) }]);
    // A full-width layer of light slid in from the left, behind the pill's words; under the
    // pill, the bloom grows from the left as wide as the light, let down 6px and soft, never
    // brighter than the board's 30%: the one glow in Auni, so it stays a bloom, never a halo.
    this.fill = new Channel(0, [
      { el: fill, style: (p) => ({ transform: `translateX(${(p - 1) * 100}%)` }) },
      {
        el: bloom,
        style: (p) => ({
          transform: `translateY(6px) scaleX(${Math.max(0, p)})`,
          opacity: String(Math.min(0.3, Math.max(0, p) * 0.6)),
        }),
      },
    ]);
  }

  /** How full the fill is now, 0 to 1: a press caught mid-drain starts from here. */
  filled(): number {
    return this.fill.state().value;
  }

  /**
   * The press, arming `armMs` after `startTime`, by a pointer or a key (`data-pressed` says which,
   * so the sheet can say how to let go unsent). Reduced motion darkens it instead, lifting at the
   * same instant.
   */
  pressDown(armMs: number, startTime: number, by: "pointer" | "key" = "pointer"): void {
    this.hold.dataset.pressed = by;
    delete this.hold.dataset.armed;
    // Full under a press still down is armed, the instant the hold arms (hold.ts): its words say
    // to let go. On the fill's own timeline, so the words never run ahead of the light.
    void this.fill
      .tween(0, 1, FILL_MS, FILL, { startTime, minLeftMs: MIN_LEFT_MS })
      .then((full) => {
        if (full && this.hold.dataset.pressed !== undefined) this.hold.dataset.armed = "";
      });
    if (this.reduced()) return this.darken(armMs);
    const now = this.press.halt();
    const arm = armMs / 1000;
    const down = springCurve(now.value - 0.97, now.velocity, springs.quick.duration / 1000, 0);
    const atArm = 0.97 + down.at(arm);
    const speedAtArm = down.speed(arm);
    const up = springCurve(atArm - 1, speedAtArm, springs.quick.duration / 1000, 0);
    const rest = springRestsAt(up, atArm - 1, speedAtArm, springs.quick.duration / 1000);
    this.press.path(
      (t) => (t < arm ? 0.97 + down.at(t) : 1 + up.at(t - arm)),
      (t) => (t < arm ? down.speed(t) : up.speed(t - arm)),
      arm + rest,
      1,
      { startTime, marks: [arm] },
    );
  }

  private darken(armMs: number): void {
    const length = armMs + 90;
    this.dark.style.opacity = "0";
    if (typeof this.dark.animate !== "function") return;
    animate(
      this.dark,
      [
        { opacity: 0, offset: 0 },
        { opacity: 1, offset: 60 / length },
        { opacity: 1, offset: armMs / length },
        { opacity: 0, offset: 1 },
      ],
      { duration: length },
    );
  }

  /** Let go before arming, slid off or cancelled: the press lifts and the fill drains back. */
  release(startTime?: number): void {
    delete this.hold.dataset.pressed;
    delete this.hold.dataset.armed;
    if (this.reduced()) void fade(this.dark, 0, 120);
    else this.press.spring(1, "quick", startTime === undefined ? {} : { startTime });
    this.fill.spring(0, "quick", {
      velocity: 0,
      ...(startTime === undefined ? {} : { startTime }),
    });
  }

  /** A screen reader's first activation: the pill fills in 200ms and waits for a second. */
  assistFill(): void {
    this.fill.tween(0, 1, 200, FILL);
  }
}
