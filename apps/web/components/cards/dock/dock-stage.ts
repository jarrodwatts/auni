import type { DockBoard } from "./dock-board";
import { Channel, fade, opaque } from "./motion";
import { reducedMotion, type DockedSheet } from "./sheet-motion";
import { dockHeight, placeOf } from "./stack";

/**
 * The dock's motion, kept out of React: where each sheet sits, the stack rising as a card
 * arrives, the thread riding every change of the dock's height, and a sheet leaving, folded
 * into its receipt row or sunk back behind the composer (direction.md 2 and 3). The dock's
 * component decides what is in it; this moves it there.
 */

/** The conversation's scroller and its content, which the dock moves the thread with. */
export interface DockThread {
  readonly viewport: HTMLElement | null;
  readonly content: HTMLElement | null;
}

/** The one line a sheet folds to on a phone, when the owner reads far back. */
const COMPACT_PX = 52;
/** How far below the composer's edge a sheet sinks to be gone. */
const SINK_PX = 40;

interface Slot {
  readonly el: HTMLElement;
  readonly py: Channel;
  readonly ps: Channel;
}

export class DockStage {
  private readonly slots = new Map<string, Slot>();
  private readonly placed = new WeakMap<HTMLElement, Slot>();
  private readonly motions = new Map<string, DockedSheet>();
  /** Under reduced motion, the latest fade each card is moving by, so a newer one wins. */
  private readonly fading = new WeakMap<Slot, number>();
  private content: { readonly el: HTMLElement; readonly channel: Channel } | null = null;
  private rise: Channel | null = null;
  /** The room the dock takes above the composer now, in px. */
  private room = 0;
  private pane: HTMLElement | null = null;
  private layer: HTMLElement | null = null;
  private stack: HTMLElement | null = null;
  private fly: HTMLElement | null = null;
  private thread: () => DockThread = () => ({ viewport: null, content: null });

  constructor(private readonly board: DockBoard | null) {}

  /** The elements it moves: its own layers, the pane its room is said on, and the thread. */
  attach(parts: {
    readonly layer: HTMLElement | null;
    readonly stack: HTMLElement | null;
    readonly fly: HTMLElement | null;
    readonly pane: HTMLElement | null;
    readonly thread: () => DockThread;
  }): void {
    ({
      layer: this.layer,
      stack: this.stack,
      fly: this.fly,
      pane: this.pane,
      thread: this.thread,
    } = parts);
  }

  /**
   * A card's place in the stack, as it mounts and unmounts. The same element mounted again (as
   * React's strict mode does) keeps the place it was given, rather than starting over at rest.
   */
  slot(id: string, el: HTMLElement | null): void {
    if (!el) {
      this.slots.delete(id);
      return;
    }
    let held = this.placed.get(el);
    if (!held) {
      const sheet = el.querySelector<HTMLElement>("[data-sheet]") ?? el;
      held = {
        el,
        py: new Channel(0, [{ el, style: (y) => ({ transform: `translateY(${y}px)` }) }]),
        ps: new Channel(1, [{ el: sheet, style: (s) => ({ transform: `scale(${s})` }) }]),
      };
      this.placed.set(el, held);
    }
    this.slots.set(id, held);
  }

  motion(id: string, motion: DockedSheet | null): void {
    if (motion) this.motions.set(id, motion);
    else this.motions.delete(id);
  }

  motionOf(id: string): DockedSheet | undefined {
    return this.motions.get(id);
  }

  /** How much room the front and its edges take, in order front first. */
  roomFor(order: readonly string[], compact: boolean): number {
    const front = order[0];
    if (!front) return 0;
    if (compact) return COMPACT_PX;
    return dockHeight(this.motions.get(front)?.visibleHeight() ?? 0, order.length - 1);
  }

  private contentChannel(content: HTMLElement): Channel {
    if (this.content?.el !== content)
      this.content = {
        el: content,
        channel: new Channel(0, [
          { el: content, style: (y) => ({ transform: y === 0 ? "none" : `translateY(${y}px)` }) },
        ]),
      };
    return this.content.channel;
  }

  /**
   * Gives the dock `height` of room (and does `change` in the thread) without the thread
   * jumping: its last turn is measured before and after, and the thread rides the difference
   * back on the same spring as the sheet, from `startTime` when it starts with one. With reduced
   * motion the thread dips out for 100ms and comes back in its new place. Returns how far the
   * thread starts off from where it will rest.
   */
  relayout(height: number, change?: () => void, startTime?: number): number {
    const { viewport, content } = this.thread();
    const apply = () => {
      this.room = height;
      this.pane?.style.setProperty("--money-dock", `${Math.max(0, Math.round(height))}px`);
      // Once a sheet docks, a chat shorter than its pane sits at its foot (dock.css): on the
      // sheet while it waits, its last words just above it rather than adrift at the top over an
      // empty gap, then riding it down as it folds or sinks, never leaping back to the top. The
      // pane is the chat's own, so this lasts as long as the chat is open.
      if (height > 0) this.pane?.setAttribute("data-chat-seated", "");
      change?.();
    };
    if (!viewport || !content) {
      apply();
      return 0;
    }
    const stuck = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop < 8;
    const channel = this.contentChannel(content);
    const moving = channel.halt();
    const turns = content.querySelectorAll<HTMLElement>('[data-slot="conversation-turn"]');
    const anchor = turns[turns.length - 1];
    const before = anchor?.getBoundingClientRect().top ?? 0;
    apply();
    if (stuck) viewport.scrollTop = viewport.scrollHeight;
    channel.set(0);
    const shift = before - (anchor?.getBoundingClientRect().top ?? 0);
    if (Math.abs(shift) < 0.5) return 0;
    if (reducedMotion()) {
      void fade(content, 0, 100).then(() => void fade(content, 1, 100));
      return 0;
    }
    channel.set(shift);
    void channel.spring(0, "settle", {
      velocity: moving.velocity,
      ...(startTime === undefined ? {} : { startTime }),
    });
    return shift;
  }

  /** Puts every waiting card in its place, front first: the front at rest, two behind as edges. */
  place(order: readonly string[], { animate, compact }: { animate: boolean; compact: boolean }) {
    const front = order[0];
    const frontHeight = front ? (this.motions.get(front)?.visibleHeight() ?? 0) : 0;
    order.forEach((id, index) => {
      const held = this.slots.get(id);
      const motion = this.motions.get(id);
      if (!held || !motion) return;
      held.el.style.zIndex = String(3 - index);
      // A card back in the stack (a decline core never heard) is whole and live again.
      held.el.inert = false;
      const at = placeOf(index, motion.restHeight(), frontHeight);
      const y = index === 0 && compact ? motion.restHeight() - COMPACT_PX : at.y;
      const there = () => {
        held.el.style.visibility = at.shown ? "" : "hidden";
        held.py.set(y);
        held.ps.set(at.scale);
      };
      if (!animate) there();
      else if (reducedMotion()) {
        // Nothing travels or scales: a card that moves fades out, takes its place, and fades back
        // in, 200ms in all (direction.md 7.10).
        if (Math.abs(held.py.value - y) < 0.5 && Math.abs(held.ps.value - at.scale) < 1e-3) {
          there();
          return;
        }
        const step = (this.fading.get(held) ?? 0) + 1;
        this.fading.set(held, step);
        void fade(held.el, 0, 100).then(() => {
          if (this.fading.get(held) !== step) return;
          there();
          void fade(held.el, 1, 100);
        });
      } else {
        held.el.style.visibility = at.shown ? "" : "hidden";
        void held.py.spring(y, "settle");
        void held.ps.spring(at.scale, "settle");
      }
    });
  }

  /**
   * The order changed: put the cards in their places and give the dock its room. A front coming
   * to an empty dock rises out from behind the composer, built and measured this frame and
   * moving from the next, unless it was there as the chat opened (`instant`).
   */
  settle(order: readonly string[], { compact, instant }: { compact: boolean; instant: boolean }) {
    const height = this.roomFor(order, compact);
    const stack = this.stack;
    if (!stack) return;
    this.rise ??= new Channel(0, [
      { el: stack, style: (y) => ({ transform: `translateY(${y}px)` }) },
    ]);
    const arriving = this.room === 0 && order.length > 0;
    if (!arriving) {
      this.place(order, { animate: true, compact });
      if (Math.abs(height - this.room) >= 0.5) this.relayout(height);
      return;
    }
    this.place(order, { animate: false, compact });
    if (instant) {
      this.relayout(height);
      return;
    }
    const rise = this.rise;
    rise.set(height + 26);
    requestAnimationFrame((time) => {
      this.relayout(height, undefined, time);
      if (reducedMotion()) {
        rise.set(0);
        opaque(stack, 0);
        void fade(stack, 1, 200);
      } else void rise.spring(0, "settle", { startTime: time });
    });
  }

  /** Folds or shrinks the front to one line on a phone, and back: only its top shows. */
  compact(order: readonly string[], on: boolean): void {
    const front = order[0];
    const motion = front ? this.motions.get(front) : undefined;
    if (!motion) return;
    if (on) motion.setReview(false);
    void fade(motion.top, on ? 0 : 1, 150);
    for (const id of order.slice(1)) {
      const held = this.slots.get(id);
      if (held) void fade(held.el, on ? 0 : 1, 150, on ? 0 : 120);
    }
    this.place(order, { animate: true, compact: on });
    this.relayout(this.roomFor(order, on));
  }

  /**
   * A card leaves the dock for the thread, the next already in its place. Sinking: back behind
   * the composer the way it came, its row coming in. Folding: the sheet sinks as a solid surface
   * still reading "Bought", its words fading, the chat riding its top edge, and only the amount
   * lifts out of it, on an arc, onto the receipt row's own amount. Resolves once it's gone.
   */
  async leave(
    id: string,
    mode: "fold" | "sink",
    next: readonly string[],
    {
      compact,
      flush,
      at,
    }: {
      compact: boolean;
      flush: (change: () => void) => void;
      /** When it was asked to leave (the owner's tap, its fold falling due). */
      at: number;
    },
  ): Promise<void> {
    const held = this.slots.get(id);
    const motion = this.motions.get(id);
    const board = this.board;
    if (!held || !motion || !board) {
      board?.landed(id);
      return;
    }
    held.el.style.zIndex = "5";
    held.el.inert = true;
    const sinkTo = motion.visibleHeight() + SINK_PX;
    const reduced = reducedMotion();
    // The sheet moves first, from the moment it was asked to, within the last two frames; the
    // thread and its row follow from the next frame. Drawing the row is a render, which must
    // never hold the sheet still (direction.md 7.5: fold and decline look done in 310ms).
    const startTime = Math.min(performance.now(), Math.max(at, performance.now() - 32));
    const nextFrame = () => new Promise<void>((then) => requestAnimationFrame(() => then()));
    if (mode === "sink" || reduced) {
      const gone = reduced
        ? fade(held.el, 0, 200)
        : held.py.spring(sinkTo, "settle", { startTime });
      await nextFrame();
      this.relayout(this.roomFor(next, compact), () => flush(() => board.land(id)));
      const row = await board.whenRow(id, 0);
      if (row) {
        row.style.opacity = "0";
        board.landed(id);
        void fade(row, 1, reduced ? 200 : 150, reduced ? 0 : 140);
      } else board.landed(id);
      await gone;
      return;
    }
    const first = motion.hero.getBoundingClientRect();
    const box = this.layer?.getBoundingClientRect();
    const carrier = document.createElement("span");
    const flyer = motion.hero.cloneNode(true) as HTMLElement;
    carrier.style.cssText = `position:absolute;display:block;left:${first.left - (box?.left ?? 0)}px;top:${first.top - (box?.top ?? 0)}px`;
    flyer.style.cssText = "display:block;transform-origin:0 0";
    carrier.append(flyer);
    this.fly?.append(carrier);
    motion.hero.style.visibility = "hidden";
    motion.fadeWords(120);
    const sunk = held.py.spring(sinkTo, "settle", { startTime });
    await nextFrame();
    const shift = this.relayout(this.roomFor(next, compact), () => flush(() => board.land(id)));
    const row = await board.whenRow(id, 0);
    const amount = row?.querySelector<HTMLElement>('[data-part="amount"]');
    if (row) row.style.opacity = "0";
    if (!row || !amount) {
      void fade(carrier, 0, 120).then(() => carrier.remove());
      board.landed(id);
      if (row) void fade(row, 1, 150, 90);
      await sunk;
      return;
    }
    // It lands on the row's own box once the thread has ridden back to rest.
    const last = amount.getBoundingClientRect();
    const dx = last.left - first.left;
    const dy = last.top - shift - first.top;
    const sx = last.width / Math.max(1, first.width);
    const sy = last.height / Math.max(1, first.height);
    // Sideways and shrinking on the quick spring, settling on the sheet's own: an arc.
    void new Channel(0, [
      {
        el: flyer,
        style: (h) => ({
          transform: `translateX(${dx * h}px) scale(${1 + (sx - 1) * h}, ${1 + (sy - 1) * h})`,
        }),
      },
    ]).spring(1, "quick");
    const landed = new Channel(0, [
      { el: carrier, style: (h) => ({ transform: `translateY(${dy * h}px)` }) },
    ]).spring(1, "settle");
    // The row's words settle in as the amount arrives.
    void fade(row, 1, 150, 90);
    await landed;
    board.landed(id);
    carrier.remove();
    await sunk;
  }
}
