import { describe, expect, it } from "vitest";

import type { AuniHoldSource } from "./auni";
import {
  blocksOf,
  direct,
  healthMood,
  needsYouMood,
  rowMood,
  sameDirection,
  tabMood,
  taskOf,
  type Report,
} from "./direction";

const hold: AuniHoldSource = { progress: () => 0.5, pill: () => null };
const caret = () => ({ x: 10, y: 20 });
const dock = {} as Element;

const turn = (phase: "thinking" | "working" | "answering", extra: Partial<Report> = {}): Report =>
  ({ kind: "turn", phase, ...extra }) as Report;

describe("the director's rules", () => {
  it("is idle with nothing to say", () => {
    expect(direct([])).toEqual({ mood: "idle" });
  });

  it("thinks as a turn starts, and works through each step, reading or doing", () => {
    expect(direct([turn("thinking")]).mood).toBe("thinking");
    expect(direct([turn("working", { task: "read", step: "s1" })])).toEqual({
      mood: "working",
      task: "read",
      beat: "s1",
    });
    // A step with no task said is doing.
    expect(direct([turn("working")]).task).toBe("do");
  });

  it("keeps working as the answer streams, nodding as each block lands", () => {
    expect(direct([turn("answering")])).toEqual({
      mood: "working",
      task: "do",
      beat: "answer",
      blocks: 0,
    });
    expect(direct([turn("answering", { blocks: 2 })]).blocks).toBe(2);
    // Done, it is here.
    expect(direct([]).mood).toBe("idle");
  });

  it("waits on the owner while a card waits, looking toward it", () => {
    expect(direct([{ kind: "card", at: dock }])).toEqual({ mood: "waiting", lookAt: dock });
    expect(direct([{ kind: "card" }])).toEqual({ mood: "waiting" });
    // A move held in the thread (no place to look) never takes it from the card docked.
    expect(direct([{ kind: "card" }, { kind: "card", at: dock }])).toEqual({
      mood: "waiting",
      lookAt: dock,
    });
  });

  it("listens while the owner types, its eyes on the caret, over a card waiting", () => {
    expect(direct([{ kind: "card" }, { kind: "typing", caret }])).toEqual({
      mood: "listening",
      lookAt: caret,
    });
  });

  // The hero looked past a sheet the owner had opened under it (2026-12-02 council): its eyes go
  // to the sheet, over the caret the box no longer has.
  it("listens while the owner chooses in a sheet the box opened, its eyes on the sheet", () => {
    const sheet = {} as Element;
    expect(
      direct([
        { kind: "typing", caret },
        { kind: "choosing", at: sheet },
      ]),
    ).toEqual({
      mood: "listening",
      lookAt: sheet,
    });
    expect(direct([{ kind: "choosing", at: sheet }, turn("working")]).mood).toBe("working");
  });

  it("keeps to the agent's real work while the owner types", () => {
    expect(direct([{ kind: "typing", caret }, turn("thinking")]).mood).toBe("thinking");
  });

  it("leans into the owner's hold above everything, the hold's own progress with it", () => {
    const reports: Report[] = [
      { kind: "card" },
      turn("working"),
      { kind: "failed" },
      { kind: "hold", hold },
    ];
    expect(direct(reports)).toEqual({ mood: "waiting", hold });
  });

  it("works while an allowed move is on its way, and is glad only once it really landed", () => {
    expect(direct([{ kind: "move", moment: "sending" }])).toEqual({ mood: "working", task: "do" });
    expect(direct([{ kind: "move", moment: "landed" }], { landed: true }).mood).toBe("glad");
    // Glad holds its moment after the sheet that said so has gone, over a turn starting.
    expect(direct([turn("thinking")], { landed: true }).mood).toBe("glad");
    // Its moment over, it rests content (done, nothing waits) while the sheet still says so.
    expect(direct([{ kind: "move", moment: "landed" }])).toEqual({ mood: "content" });
    // A turn running in the place still says what the agent is doing.
    expect(direct([{ kind: "move", moment: "landed" }, turn("thinking")]).mood).toBe("thinking");
  });

  it("lets its breath go when the owner lets go early, then waits on the card again", () => {
    expect(direct([{ kind: "card", at: dock }], { relief: true })).toEqual({ mood: "idle" });
    expect(direct([{ kind: "card", at: dock }]).mood).toBe("waiting");
    // Held again, it leans in at once.
    expect(direct([{ kind: "card" }, { kind: "hold", hold }], { relief: true }).mood).toBe(
      "waiting",
    );
  });

  it("is sorry when a move wasn't sent or a turn failed", () => {
    expect(direct([{ kind: "move", moment: "failed" }]).mood).toBe("sorry");
    expect(direct([{ kind: "failed" }, { kind: "card" }]).mood).toBe("sorry");
    // A move that failed outranks a landing still in its moment.
    expect(direct([{ kind: "move", moment: "failed" }], { landed: true }).mood).toBe("sorry");
  });

  it("turns its head away while a secret goes in, and is sorry if it was refused", () => {
    expect(direct([{ kind: "secret" }])).toEqual({ mood: "away" });
    // Never watching it, even with a card waiting or the turn at work.
    expect(direct([{ kind: "card", at: dock }, { kind: "secret" }]).mood).toBe("away");
    expect(direct([turn("working"), { kind: "secret" }]).mood).toBe("away");
    expect(direct([{ kind: "secret" }, { kind: "failed" }]).mood).toBe("sorry");
  });

  it("waits on the owner for their AI, works on it, thinks while they sign in, glad once it thinks", () => {
    expect(direct([{ kind: "ai", phase: "needed", at: dock }])).toEqual({
      mood: "waiting",
      lookAt: dock,
    });
    expect(direct([{ kind: "ai", phase: "yours" }])).toEqual({ mood: "waiting" });
    expect(direct([{ kind: "ai", phase: "working" }])).toEqual({ mood: "working", task: "do" });
    expect(direct([{ kind: "ai", phase: "waiting" }]).mood).toBe("thinking");
    expect(direct([{ kind: "ai", phase: "ready" }]).mood).toBe("glad");
    // A try that stopped, or a turn on the AI it now has, says what it is.
    expect(direct([{ kind: "ai", phase: "working" }, { kind: "failed" }]).mood).toBe("sorry");
    expect(direct([{ kind: "ai", phase: "ready" }, turn("thinking")]).mood).toBe("thinking");
  });

  it("never chooses asleep for a place: an idle Auni dozes by itself", () => {
    const every: Report[][] = [
      [],
      [turn("answering")],
      [{ kind: "card" }],
      [{ kind: "typing", caret }],
      [{ kind: "ai", phase: "needed" }],
    ];
    for (const reports of every) expect(direct(reports).mood).not.toBe("asleep");
  });

  it("knows two directions alike, sources by identity", () => {
    expect(sameDirection(direct([{ kind: "hold", hold }]), { mood: "waiting", hold })).toBe(true);
    expect(sameDirection({ mood: "waiting", hold }, { mood: "waiting", hold: { ...hold } })).toBe(
      false,
    );
  });
});

describe("the app-wide places", () => {
  it("draws a chat's row only while it works or waits on the owner", () => {
    expect(rowMood({ kind: "working", label: "Working" })).toBe("working");
    expect(rowMood({ kind: "waiting", label: "Needs you" })).toBe("waiting");
    expect(rowMood({ kind: "landed", label: "Went through" })).toBeNull();
    expect(rowMood(null)).toBeNull();
  });

  it("waits in the browser tab while a card waits, else is here", () => {
    expect(tabMood(2)).toBe("waiting");
    expect(tabMood(0)).toBe("idle");
  });

  it("sleeps on Needs you's tab while nothing waits", () => {
    expect(needsYouMood(1)).toBe("waiting");
    expect(needsYouMood(0)).toBe("asleep");
  });

  it("shows Health's checks: thinking, sorry, waiting on the owner, or glad they all pass, then content", () => {
    expect(healthMood({ read: false, failed: false, needs: 0 })).toBe("thinking");
    expect(healthMood({ read: false, failed: true, needs: 0 })).toBe("sorry");
    expect(healthMood({ read: true, failed: false, needs: 1 })).toBe("waiting");
    expect(healthMood({ read: true, failed: false, needs: 0 })).toBe("glad");
    expect(healthMood({ read: true, failed: false, needs: 0, settled: true })).toBe("content");
    expect(healthMood({ read: true, failed: false, needs: 1, settled: true })).toBe("waiting");
  });
});

describe("what a turn says", () => {
  it("reads while a page, a search or a filing is fetched, and does anything else", () => {
    expect(taskOf("fetch_url")).toBe("read");
    expect(taskOf("WebSearch")).toBe("read");
    expect(taskOf("get_portfolio")).toBe("do");
  });

  it("counts the blocks of an answer that have landed", () => {
    expect(blocksOf("")).toBe(0);
    expect(blocksOf("One line")).toBe(0);
    expect(blocksOf("First.\n\nSecond, still coming")).toBe(1);
    expect(blocksOf("First.\n\nSecond.\n\n")).toBe(1);
  });
});
