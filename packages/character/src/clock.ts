/** What a clock calls on each Auni it drives. */
export interface Ticker {
  /** `ms` passed since the last frame. */
  frame(ms: number): void;
  /** The tab is visible again after `ms` hidden. */
  returned?(ms: number): void;
  /** The owner moved the pointer, typed, pressed, scrolled or came back to the window. */
  input?(): void;
  /** The pointer is here (client px), or has left the window (null). */
  pointer?(at: { readonly x: number; readonly y: number } | null): void;
}

export interface Clock {
  subscribe(ticker: Ticker): () => void;
}

/** A clock moved by hand: a recording at exactly 60 fps, a test, a server. */
export class ManualClock implements Clock {
  now = 0;
  readonly #tickers = new Set<Ticker>();

  subscribe(ticker: Ticker): () => void {
    this.#tickers.add(ticker);
    return () => this.#tickers.delete(ticker);
  }

  /** Lets `ms` pass for every Auni on this clock. */
  tick(ms: number): void {
    this.now += ms;
    for (const ticker of this.#tickers) ticker.frame(ms);
  }
}

let page: Clock | null = null;

/**
 * The page's one clock: a single requestAnimationFrame for every Auni on it, stopped while the
 * tab is hidden, and one set of listeners for the owner's input, shared by all.
 */
export function pageClock(): Clock {
  page ??= makePageClock();
  return page;
}

function makePageClock(): Clock {
  const tickers = new Set<Ticker>();
  let frame: number | null = null;
  let last = 0;
  let hiddenAt: number | null = null;
  let pointer: { x: number; y: number } | null = null;

  const loop = (time: number) => {
    // A long gap (a stalled tab) counts as one ordinary frame; the engine skips ahead itself.
    const ms = Math.min(100, Math.max(0, time - last));
    last = time;
    for (const ticker of tickers) ticker.frame(ms);
    frame = tickers.size > 0 && !document.hidden ? requestAnimationFrame(loop) : null;
  };
  const start = () => {
    if (frame !== null || tickers.size === 0 || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const input = () => {
    for (const ticker of tickers) ticker.input?.();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = performance.now();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      return;
    }
    const away = hiddenAt === null ? 0 : performance.now() - hiddenAt;
    hiddenAt = null;
    for (const ticker of tickers) ticker.returned?.(away);
    start();
  });
  const options = { passive: true, capture: true } as const;
  window.addEventListener(
    "pointermove",
    (event) => {
      // Only a real move counts as the owner being here: over 4 px.
      if (pointer && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 4) return;
      pointer = { x: event.clientX, y: event.clientY };
      for (const ticker of tickers) ticker.pointer?.(pointer);
      input();
    },
    options,
  );
  for (const type of ["keydown", "pointerdown", "wheel", "focus"] as const)
    window.addEventListener(type, input, options);
  document.documentElement.addEventListener("pointerleave", () => {
    pointer = null;
    for (const ticker of tickers) ticker.pointer?.(null);
  });

  return {
    subscribe(ticker) {
      tickers.add(ticker);
      start();
      return () => tickers.delete(ticker);
    },
  };
}
