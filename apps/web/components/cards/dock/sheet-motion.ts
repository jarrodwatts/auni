import { animate, Channel, CLOSE, fade, LOOKS_DONE, opaque, TICK, timeTo } from "./motion";
import { PillMotion } from "./pill-motion";
import { RING_MS, TICK_MS } from "./settle";

/**
 * One sheet's motion, on the elements its React component draws (each marked `data-part`): the
 * press and its detent, the fill, details opening, the pill growing into the status bar, the done
 * mark, and the bar shrinking back after a failure. Only transform and opacity move, through Web
 * Animations; the done mark's strokes draw by stroke-dashoffset and its word swaps by visibility
 * steps on the same timeline (direction.md 7.4).
 */

/** How far a sheet tucks under the composer's top edge, in px. */
const TUCK_PX = 18;

/** Whether the owner asked for less motion: nothing travels or scales, things fade instead. */
export function reducedMotion(): boolean {
  return typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const part = <T extends Element = HTMLElement>(root: Element, name: string) => {
  const found = root.querySelector<T & HTMLElement>(`[data-part="${name}"]`);
  if (!found) throw new Error(`a sheet has no ${name}`);
  return found;
};

/** A point on the mark's ring, `deg` clockwise from the top. */
const onRing = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(10 + 8 * Math.sin(a)).toFixed(3)} ${(10 - 8 * Math.cos(a)).toFixed(3)}`;
};
/** The ring as one stroke from where the spinner's arc ends, round to the same point. */
export const ringFrom = (deg: number) =>
  `M${onRing(deg)}` + [90, 180, 270, 360].map((q) => `A8 8 0 0 1 ${onRing(deg + q)}`).join("");

/** The spin's length, in ms: one turn. */
const SPIN_MS = 800;

export type StatusWord =
  "doing" | "done" | "later" | "failed" | "partly" | "checking" | "unconfirmed";

/** What the dock moves a docked sheet by, whatever the sheet holds. */
export interface DockedSheet {
  /** Its words, which fade as it shrinks to one line or folds. */
  readonly top: HTMLElement;
  /** What lifts out of it onto its receipt row as it folds. */
  readonly hero: HTMLElement;
  /** How tall it shows above the composer's top edge, as it is now. */
  visibleHeight(): number;
  /** How tall it shows at rest, details shut. */
  restHeight(): number;
  setReview(open: boolean): void;
  fadeWords(ms?: number): void;
}

/**
 * A docked sheet with no hold of its own (a secret's field, allowed by what is typed into it): it
 * rises, sinks and grows as its contents do, and nothing in it moves by itself.
 */
export class PlainSheet implements DockedSheet {
  constructor(
    private readonly root: HTMLElement,
    readonly top: HTMLElement,
  ) {}

  get hero(): HTMLElement {
    return this.top;
  }

  visibleHeight(): number {
    return this.root.offsetHeight - TUCK_PX;
  }

  restHeight(): number {
    return this.visibleHeight();
  }

  /** Its one detail opens in place, as its contents grow; the dock follows its height. */
  setReview(): void {}

  fadeWords(ms = 120): void {
    void fade(this.top, 0, ms);
  }
}

export class SheetMotion implements DockedSheet {
  readonly root: HTMLElement;
  readonly hero: HTMLElement;
  readonly top: HTMLElement;
  private readonly bg: HTMLElement;
  private readonly details: HTMLElement;
  private readonly detailsIn: HTMLElement;
  private readonly chevron: HTMLElement;
  /** The sub line, which folds away as the details open when it says `data-folds`. */
  private readonly sub: HTMLElement;
  private readonly acts: HTMLElement;
  private readonly decline: HTMLElement;
  private readonly hold: HTMLElement;
  private readonly dark: HTMLElement;
  private readonly declineDark: HTMLElement;
  private readonly bar: HTMLElement;
  /** The ink the bar settles back to once the move is sent. */
  private readonly settled: HTMLElement;
  private readonly status: HTMLElement;
  private readonly unit: HTMLElement;
  private readonly spin: SVGElement;

  /** The hold pill's press and fill. */
  readonly pill: PillMotion;
  private readonly press: Channel;
  private readonly declinePress: Channel;
  private readonly fill: Channel;
  private readonly review: Channel;
  private grow: Channel | null = null;
  private barPress: Channel | null = null;
  /** The details' height, by which the sheet grows upward when they open. */
  private detailsHeight = 0;
  private reviewOpen = false;
  private reviewStep = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.hero = part(root, "hero");
    this.top = part(root, "top");
    this.bg = part(root, "bg");
    this.details = part(root, "details");
    this.detailsIn = part(root, "details-in");
    this.chevron = part(root, "chevron");
    this.sub = part(root, "sub");
    this.acts = part(root, "acts");
    this.decline = part(root, "decline");
    this.hold = part(root, "hold");
    this.dark = part(root, "dark");
    this.declineDark = part(root, "decline-dark");
    this.bar = part(root, "bar");
    this.settled = part(root, "settled");
    this.status = part(root, "status");
    this.unit = part(root, "unit");
    this.spin = part<SVGElement>(root, "spin");
    this.pill = new PillMotion(
      this.hold,
      part(root, "fill"),
      part(root, "bloom"),
      this.dark,
      reducedMotion,
    );
    this.press = this.pill.press;
    this.fill = this.pill.fill;
    this.declinePress = new Channel(1, [
      { el: this.decline, style: (s) => ({ transform: `scale(${s})` }) },
    ]);
    this.review = this.reviewChannel(0);
  }

  get reduced(): boolean {
    return reducedMotion();
  }

  /** How tall the sheet shows above the composer's top edge, with its details as they are. */
  visibleHeight(): number {
    return this.restHeight() + (this.reviewOpen ? this.detailsHeight : 0);
  }

  /** How tall it shows at rest, details shut. */
  restHeight(): number {
    return this.root.offsetHeight - TUCK_PX;
  }

  // ------------------------------------------------------------------ press and fill

  /** The press, arming `armMs` after `startTime` (see PillMotion). */
  pressDown(armMs: number, startTime: number): void {
    this.pill.pressDown(armMs, startTime);
  }

  /** Let go before arming, slid off or cancelled: the press lifts and the fill drains back. */
  release(startTime?: number): void {
    this.pill.release(startTime);
  }

  /** A screen reader's first activation: the pill fills in 200ms and waits for a second. */
  assistFill(): void {
    this.pill.assistFill();
  }

  /** Decline's own press: down while held, up on release. */
  declineDown(down: boolean): void {
    if (down) this.decline.dataset.pressed = "";
    else delete this.decline.dataset.pressed;
    if (this.reduced) void fade(this.declineDark, down ? 1 : 0, down ? 60 : 120);
    else void this.declinePress.spring(down ? 0.97 : 1, "quick");
  }

  // ------------------------------------------------------------------ details

  private reviewChannel(value: number): Channel {
    const height = () => this.detailsHeight;
    return new Channel(value, [
      { el: this.bg, style: (r) => ({ transform: `translateY(${(1 - r) * height()}px)` }) },
      { el: this.top, style: (r) => ({ transform: `translateY(${-r * height()}px)` }) },
      { el: this.details, style: (r) => ({ transform: `translateY(${(1 - r) * height()}px)` }) },
      { el: this.detailsIn, style: (r) => ({ transform: `translateY(${-(1 - r) * height()}px)` }) },
      { el: this.chevron, style: (r) => ({ transform: `rotate(${180 * r}deg)` }) },
      // Gone by the time the sheet is half open, as the details rise into its place.
      {
        el: this.sub,
        style: (r) => ({ opacity: String(this.folds() ? Math.max(0, 1 - 2 * r) : 1) }),
      },
    ]);
  }

  /** Whether the sub line folds away as the details open (its figures are in them). */
  private folds(): boolean {
    return this.sub.dataset.folds !== undefined;
  }

  /**
   * Measures the details again (their words changed): the sheet's open height follows. A move
   * under way carries on from where it is, toward the same end, at the new height; it is never
   * thrown back to either end (direction.md 7.2).
   */
  measureDetails(): void {
    // Its rows 20px under the words (room for a reason line there) and 16px over the pill; where
    // the sub line folds away, they rise into its place, 20px under the figure.
    const fold = this.folds() ? this.sub.offsetHeight + 4 : 0;
    const height = Math.round(this.details.offsetHeight + 12 - fold);
    if (height === this.detailsHeight) return;
    const now = this.review.halt();
    this.detailsHeight = height;
    this.root.style.setProperty("--details", `${height}px`);
    const end = this.reviewOpen ? 1 : 0;
    if (now.value === end || this.reduced) this.review.set(now.value);
    else void this.review.spring(end, "settle", { velocity: now.velocity });
  }

  get open(): boolean {
    return this.reviewOpen;
  }

  /**
   * Opens or shuts the details: the sheet grows upward, its words riding the top edge, and the
   * items are uncovered by that edge from the bottom up, fading in once it's half open.
   */
  setReview(open: boolean): void {
    if (open === this.reviewOpen) return;
    this.reviewOpen = open;
    if (this.reduced) {
      const step = ++this.reviewStep;
      void fade(this.top, 0, 100).then(() => {
        if (step !== this.reviewStep) return;
        this.review.set(open ? 1 : 0);
        this.details.style.visibility = open ? "visible" : "";
        void fade(this.top, 1, 100);
        void fade(this.detailsIn, open ? 1 : 0, 100);
      });
      return;
    }
    if (open) {
      const from = this.review.state().value;
      const wait = from >= 0.5 ? 0 : timeTo("settle", (0.5 - from) / (1 - from));
      this.details.style.visibility = "visible";
      void this.review.spring(1, "settle");
      void fade(this.detailsIn, 1, 150, wait);
    } else {
      void fade(this.detailsIn, 0, 100);
      void this.review.spring(0, "settle").then((rested) => {
        if (rested && !this.reviewOpen) this.details.style.visibility = "";
      });
    }
  }

  // ------------------------------------------------------------------ in flight and after

  /**
   * The release frame: the filled pill becomes the status bar, "Hold to buy" becomes the spinner
   * and "Buying" in the same frame, Decline fades, and the bar grows across the row with the
   * status riding its centre.
   */
  flight(): void {
    delete this.hold.dataset.pressed;
    delete this.hold.dataset.armed;
    const rowWidth = this.acts.offsetWidth;
    const pillWidth = this.hold.offsetWidth;
    const height = this.acts.offsetHeight;
    const start = (pillWidth - height) / Math.max(1, rowWidth - height);
    const offset = (rowWidth - pillWidth) / 2;
    const [left, middle] = [...this.bar.querySelectorAll<HTMLElement>("i")];
    this.grow = new Channel(0, [
      ...(left
        ? [
            {
              el: left,
              style: (k: number) => ({
                transform: `translateX(${(rowWidth - pillWidth) * (1 - k)}px)`,
              }),
            },
          ]
        : []),
      ...(middle
        ? [
            {
              el: middle,
              style: (k: number) => ({ transform: `scaleX(${start + (1 - start) * k})` }),
            },
          ]
        : []),
      { el: this.unit, style: (k) => ({ transform: `translateX(${offset * (1 - k)}px)` }) },
    ]);
    const origin = `${rowWidth - pillWidth / 2}px 50%`;
    this.bar.style.transformOrigin = origin;
    this.status.style.transformOrigin = origin;
    delete this.bar.dataset.off;
    delete this.unit.dataset.off;
    opaque(this.settled, 0);
    const pressed = this.press.state();
    this.barPress = new Channel(pressed.value, [
      { el: this.bar, style: (s) => ({ transform: `scale(${s})` }) },
      { el: this.status, style: (s) => ({ transform: `scale(${s})` }) },
    ]);
    this.resetMark();
    this.spin.dataset.spinning = "";
    if (this.reduced) {
      this.grow.set(1);
      opaque(this.bar, 0);
      opaque(this.unit, 0);
      void fade(this.bar, 1, 200);
      void fade(this.unit, 1, 200);
      void fade(this.hold, 0, 200);
      void fade(this.dark, 0, 120);
    } else {
      opaque(this.bar, 1);
      opaque(this.unit, 1);
      opaque(this.hold, 0);
      void this.barPress.spring(1, "quick", { velocity: pressed.velocity });
      this.press.set(1);
      void this.grow.spring(1, "settle");
    }
    void fade(this.decline, 0, 150);
  }

  private words(): HTMLElement[] {
    return [...this.unit.querySelectorAll<HTMLElement>("[data-word]")];
  }

  /** Shows one word of the status, in place: the box is as wide as the longest. */
  setWord(word: StatusWord): void {
    for (const each of this.words())
      each.style.visibility = each.dataset.word === word ? "visible" : "hidden";
  }

  private strokes(kind: "check" | "cross"): SVGElement[] {
    return [...this.unit.querySelectorAll<SVGElement>(`[data-stroke="${kind}"]`)];
  }

  private resetMark(): void {
    for (const stroke of this.unit.querySelectorAll<SVGElement>("[data-stroke]")) {
      for (const anim of stroke.getAnimations?.() ?? []) anim.cancel();
      stroke.style.strokeDashoffset = "";
    }
    this.spin.style.visibility = "";
    delete this.spin.dataset.spinning;
  }

  /**
   * The done mark: the spinner stops where it is, its arc runs on round until the ring closes,
   * and the stroke carries on into the tick (or the cross). The word changes on the frame the ring
   * closes. A tick also lets Auni's light go out: the bar fades back to ink as the ring closes, so
   * cobalt is only ever the hold and the move under way. Returns how long the mark takes.
   */
  drawMark(kind: "check" | "cross", word: StatusWord): number {
    const ring = this.unit.querySelector<SVGPathElement>('[data-stroke="ring"]');
    const strokes = this.strokes(kind);
    const spun = this.spin.getAnimations?.()[0]?.currentTime;
    const deg = typeof spun === "number" ? ((spun % SPIN_MS) / SPIN_MS) * 360 : 0;
    ring?.setAttribute("d", ringFrom(deg));
    delete this.spin.dataset.spinning;
    this.spin.style.visibility = "hidden";
    if (ring) ring.style.strokeDashoffset = "0";
    for (const stroke of strokes) stroke.style.strokeDashoffset = "0";
    const was = this.words().find((each) => each.style.visibility === "visible");
    const next = this.words().find((each) => each.dataset.word === word);
    this.setWord(word);
    if (kind === "check") void fade(this.settled, 1, this.reduced ? 0 : RING_MS);
    if (this.reduced || typeof ring?.animate !== "function") return 0;
    animate(ring, [{ strokeDashoffset: 75 }, { strokeDashoffset: 0 }], {
      duration: RING_MS,
      easing: CLOSE.css,
      fill: "backwards",
    });
    const each = TICK_MS / strokes.length;
    strokes.forEach((stroke, i) =>
      animate(stroke, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], {
        duration: each,
        delay: RING_MS + i * each,
        easing: TICK.css,
        fill: "backwards",
      }),
    );
    // The word is held by two steps on the mark's own timeline, so it can't drift from it.
    if (was && was !== next)
      animate(was, [{ visibility: "visible" }, { visibility: "visible" }], { duration: RING_MS });
    if (next)
      animate(next, [{ visibility: "hidden" }, { visibility: "hidden" }], { duration: RING_MS });
    return RING_MS + TICK_MS;
  }

  /** The bar turns quiet for a failure, and the mark red. */
  quietBar(): void {
    this.bar.dataset.off = "";
    this.unit.dataset.off = "";
  }

  /**
   * After a failure: the bar shrinks back to its half, and the pill returns empty in its place
   * ("Hold to retry"), with Decline's slot back as Close. With no retry, Close alone takes the
   * whole row, so the bar fades where it is rather than shrinking to a half nothing comes back to.
   */
  async shrinkBack(retry = true): Promise<void> {
    if (!retry) {
      void fade(this.unit, 0, 150);
      void fade(this.bar, 0, 150);
      void fade(this.decline, 1, 150);
      return;
    }
    if (this.reduced) this.grow?.set(0);
    else void this.grow?.spring(0, "settle");
    void fade(this.unit, 0, 150);
    if (!this.reduced) await wait(LOOKS_DONE.settle);
    this.fill.set(0);
    void fade(this.bar, 0, 150);
    void fade(this.hold, 1, 150);
    void fade(this.decline, 1, 150);
  }

  /**
   * Core refused the allow itself: the bar shrinks back, hands over to the full pill in one
   * frame, and the fill drains to rest.
   */
  async refused(): Promise<void> {
    if (this.reduced) this.grow?.set(0);
    else void this.grow?.spring(0, "settle");
    void fade(this.decline, 1, 150);
    if (!this.reduced) await wait(LOOKS_DONE.settle);
    this.fill.set(1);
    delete this.hold.dataset.armed;
    opaque(this.hold, 1);
    opaque(this.bar, 0);
    opaque(this.settled, 0);
    opaque(this.unit, 0);
    delete this.spin.dataset.spinning;
    this.fill.spring(0, "quick", { velocity: 0 });
  }

  /** Back to rest, as a card coming forward again shows: whole, unpressed, empty. */
  rest(): void {
    this.press.set(1);
    this.fill.set(0);
    opaque(this.hold, 1);
    opaque(this.decline, 1);
    opaque(this.bar, 0);
    opaque(this.settled, 0);
    opaque(this.unit, 0);
    opaque(this.dark, 0);
    delete this.hold.dataset.pressed;
    delete this.hold.dataset.armed;
    this.resetMark();
  }

  /**
   * The sheet's own words fade as it folds, and make way for the amount; its status bar
   * ("Bought") sinks with it, the surface it is part of (direction.md 2, Landed).
   */
  fadeWords(ms = 120): void {
    void fade(this.top, 0, ms);
    void fade(this.details, 0, ms);
  }
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
