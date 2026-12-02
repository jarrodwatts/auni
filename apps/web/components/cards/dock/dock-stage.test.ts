// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { DockBoard } from "./dock-board";
import { DockStage } from "./dock-stage";
import type { SheetMotion } from "./sheet-motion";

/**
 * The fold and the sink, as the dock and the thread hand a card between them: the thread draws
 * nothing for a card the dock holds, its row comes in unseen as the card leaves, and the row is
 * the card once the amount has landed on it.
 */

const made: HTMLElement[] = [];
afterEach(() => {
  for (const el of made.splice(0)) el.remove();
});

function element(html = ""): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  document.body.append(el);
  made.push(el);
  return el;
}

/** A sheet's motion as the stage reads it: its height, its amount, its words fading. */
function sheet(height: number): SheetMotion {
  const hero = element("$1,500");
  let faded = false;
  return {
    hero,
    visibleHeight: () => height,
    restHeight: () => height,
    fadeWords: () => {
      faded = true;
    },
    get faded() {
      return faded;
    },
  } as unknown as SheetMotion;
}

function dock(rows: Record<string, string>) {
  const board = new DockBoard();
  const stage = new DockStage(board);
  const pane = element();
  const fly = element();
  const room = element();
  stage.attach({
    layer: element(),
    stack: element(),
    fly,
    pane,
    room,
    thread: () => ({ viewport: null, content: null }),
  });
  // The thread: a row mounts as its card starts to land, as React draws it.
  board.subscribe(() => {
    for (const [id, html] of Object.entries(rows))
      if (board.isLanding(id)) board.row(id, element(html));
  });
  return { board, stage, pane, fly, room };
}

describe("the fold", () => {
  it("hands a landed card to its row, which the amount lands on", async () => {
    const { board, stage, pane, fly, room } = dock({
      a: '<span data-part="amount">$1,500</span>',
    });
    board.hold(["a", "b"]);
    expect(board.holds("a")).toBe(true);
    stage.slot("a", element('<section data-sheet=""></section>'));
    stage.slot("b", element('<section data-sheet=""></section>'));
    const front = sheet(300);
    stage.motion("a", front);
    stage.motion("b", sheet(260));

    const steps: string[] = [];
    board.subscribe(() => steps.push(board.isLanding("a") ? "landing" : "landed"));
    const leaving = stage.leave("a", "fold", ["b"], {
      compact: false,
      flush: (change) => change(),
      at: performance.now(),
    });
    // The amount leaves the sheet for a layer of its own, and the sheet's words fade.
    expect(fly.childElementCount).toBe(1);
    expect((front as unknown as { faded: boolean }).faded).toBe(true);
    // The sheet moves before anything is drawn for it: its row is drawn from the next frame,
    // so that render never holds the sheet still (direction.md 7.5).
    expect(board.isLanding("a")).toBe(false);
    await new Promise((then) => requestAnimationFrame(then));
    // The dock's room is now the next card's: the thread rides down to it, and Auni's mark to the
    // room's top.
    expect(pane.style.getPropertyValue("--money-dock")).toBe("260px");
    expect(room.style.height).toBe("260px");
    expect(board.holds("a")).toBe(false);
    expect(board.isLanding("a")).toBe(true);
    await leaving;
    expect(steps.at(-1)).toBe("landed");
    expect(board.isLanding("a")).toBe(false);
    expect(fly.childElementCount).toBe(0);
  });

  it("sinks a declined card behind the composer, and its quiet row comes in", async () => {
    const { board, stage, pane } = dock({ a: "Buy Nvidia Declined" });
    board.hold(["a"]);
    stage.slot("a", element('<section data-sheet=""></section>'));
    stage.motion("a", sheet(300));
    await stage.leave("a", "sink", [], {
      compact: false,
      flush: (change) => change(),
      at: performance.now(),
    });
    expect(pane.style.getPropertyValue("--money-dock")).toBe("0px");
    expect(board.isLanding("a")).toBe(false);
    expect(board.holds("a")).toBe(false);
  });

  it("gives back a card it can't move, rather than leaving its row unseen", async () => {
    const { board, stage } = dock({});
    board.hold(["a"]);
    board.land("a");
    await stage.leave("a", "fold", [], {
      compact: false,
      flush: (change) => change(),
      at: performance.now(),
    });
    expect(board.isLanding("a")).toBe(false);
  });
});

describe("a card that comes back", () => {
  // A decline core never heard brings its card back to the dock, in the very slot it was sinking
  // from, which leaving had made inert: it couldn't be held or declined (2026-12-01 codex).
  it("is live again once it is back in the stack", async () => {
    const { board, stage } = dock({ a: "Buy Nvidia Declined" });
    board.hold(["a"]);
    const a = element('<section data-sheet=""></section>');
    stage.slot("a", a);
    stage.motion("a", sheet(300));
    void stage.leave("a", "sink", [], {
      compact: false,
      flush: (change) => change(),
      at: performance.now(),
    });
    expect(a.inert).toBe(true);
    stage.place(["a"], { animate: false, compact: false });
    expect(a.inert).toBe(false);
  });
});

describe("the stack under reduced motion", () => {
  // A card brought forward jumped to its place in one frame (2026-12-01 e2e).
  it("fades a card that moves out and back in its new place, rather than jumping", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    try {
      const { stage } = dock({});
      const a = element('<section data-sheet=""></section>');
      const b = element('<section data-sheet=""></section>');
      stage.slot("a", a);
      stage.slot("b", b);
      stage.motion("a", sheet(300));
      stage.motion("b", sheet(260));
      stage.place(["a", "b"], { animate: false, compact: false });
      const behind = b.style.transform;
      stage.place(["b", "a"], { animate: true, compact: false });
      // Out first, still where it was...
      expect(b.style.opacity).toBe("0");
      expect(b.style.transform).toBe(behind);
      await new Promise((then) => setTimeout(then, 250));
      // ...then in its new place, coming back in.
      expect(b.style.transform).not.toBe(behind);
      expect(b.style.opacity).toBe("1");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("the board between the dock and the thread", () => {
  it("finds a row whenever it mounts, and gives up when it never does", async () => {
    const board = new DockBoard();
    const later = board.whenRow("a", 50);
    const row = element();
    board.row("a", row);
    await expect(later).resolves.toBe(row);
    await expect(board.whenRow("a")).resolves.toBe(row);
    await expect(board.whenRow("z", 10)).resolves.toBeNull();
  });

  it("tells the thread only when what it holds changes", () => {
    const board = new DockBoard();
    let told = 0;
    board.subscribe(() => (told += 1));
    board.hold(["a"]);
    board.hold(["a"]);
    expect(told).toBe(1);
    board.hold([]);
    expect(told).toBe(2);
  });
});
