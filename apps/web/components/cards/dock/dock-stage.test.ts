// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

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
  stage.attach({
    layer: element(),
    stack: element(),
    fly,
    pane,
    thread: () => ({ viewport: null, content: null }),
  });
  // The thread: a row mounts as its card starts to land, as React draws it.
  board.subscribe(() => {
    for (const [id, html] of Object.entries(rows))
      if (board.isLanding(id)) board.row(id, element(html));
  });
  return { board, stage, pane, fly };
}

describe("the fold", () => {
  it("hands a landed card to its row, which the amount lands on", async () => {
    const { board, stage, pane, fly } = dock({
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
    });
    // The amount leaves the sheet for a layer of its own, and the sheet's words fade.
    expect(fly.childElementCount).toBe(1);
    expect((front as unknown as { faded: boolean }).faded).toBe(true);
    // The dock's room is now the next card's: the thread rides down to it.
    expect(pane.style.getPropertyValue("--money-dock")).toBe("260px");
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
    await stage.leave("a", "sink", [], { compact: false, flush: (change) => change() });
    expect(pane.style.getPropertyValue("--money-dock")).toBe("0px");
    expect(board.isLanding("a")).toBe(false);
    expect(board.holds("a")).toBe(false);
  });

  it("gives back a card it can't move, rather than leaving its row unseen", async () => {
    const { board, stage } = dock({});
    board.hold(["a"]);
    board.land("a");
    await stage.leave("a", "fold", [], { compact: false, flush: (change) => change() });
    expect(board.isLanding("a")).toBe(false);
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
