import { describe, expect, it } from "vitest";

import { ARRIVE_DELAY_MS, armingTime, FILL_MS, HoldGate, MIN_LEFT_MS, SLIDE_OFF_PX } from "./hold";

/** A gate whose card arrived at 0 and has been ready since ARRIVE_DELAY_MS. */
function ready(): HoldGate {
  const gate = new HoldGate();
  gate.arrive(0);
  return gate;
}

const T = ARRIVE_DELAY_MS + 100;

describe("a hold arms only once the fill is full", () => {
  it("takes the whole fill from an empty pill", () => {
    expect(armingTime(0)).toBeCloseTo(FILL_MS, 0);
  });

  it("never takes less than MIN_LEFT_MS however full the fill still is", () => {
    for (const fill of [0.5, 0.9, 0.99, 1])
      expect(armingTime(fill)).toBeGreaterThanOrEqual(MIN_LEFT_MS);
  });

  it("sends once on a release at or after arming", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.up(1, T + FILL_MS)).toEqual({ kind: "send" });
  });
});

// direction.md 7.8: each of these sends nothing.
describe("no accidental allow", () => {
  it("a tap or click of any length under 500ms from an empty pill", () => {
    for (const held of [0, 16, 120, 300, 499]) {
      const gate = ready();
      gate.down("pointer", 1, T, 0);
      expect(gate.up(1, T + held).kind, `${held}ms`).toBe("drain");
    }
  });

  it("a press under 300ms after a near miss, which catches the fill where it was", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.up(1, T + 480).kind).toBe("drain");
    // The fill drained only a little: it is nearly full when pressed again.
    for (const held of [10, 100, 299]) {
      const again = ready();
      again.down("pointer", 2, T + 500, 0.97);
      expect(again.up(2, T + 500 + held).kind, `${held}ms`).toBe("drain");
    }
  });

  it("a double-click or double-tap", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.up(1, T + 90).kind).toBe("drain");
    // Each click the browser fires after is that press's own, not an assistive activation.
    expect(gate.click(T + 91).kind).toBe("ignored");
    gate.down("pointer", 1, T + 180, 0.2);
    expect(gate.up(1, T + 260).kind).toBe("drain");
    expect(gate.click(T + 261).kind).toBe("ignored");
  });

  it("a press that began before the sheet arrived, or within 500ms after", () => {
    const gate = new HoldGate();
    // Before it arrived, no press can start; its release is nobody's.
    expect(gate.down("pointer", 1, -50, 0)).toBeNull();
    gate.arrive(0);
    expect(gate.up(1, 700).kind).toBe("ignored");
    // Within 500ms of arriving, a press does nothing at all, however long it's held.
    for (const at of [0, 250, ARRIVE_DELAY_MS - 1]) {
      const early = new HoldGate();
      early.arrive(0);
      expect(early.down("pointer", 1, at, 0), `${at}ms`).toBeNull();
      expect(early.up(1, at + 2_000).kind).toBe("ignored");
      expect(early.click(at + 2_001).kind).toBe("ignored");
    }
  });

  it("a scroll flick that starts on the pill (the browser cancels the pointer)", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.cancel().kind).toBe("drain");
    expect(gate.up(1, T + 900).kind).toBe("ignored");
  });

  it("sliding more than 10px off before release", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.move(1, SLIDE_OFF_PX).kind).toBe("ignored");
    expect(gate.move(1, SLIDE_OFF_PX + 1).kind).toBe("drain");
    expect(gate.up(1, T + 900).kind).toBe("ignored");
  });

  it("a card replaced or withdrawn by core mid-press, and the new card waits afresh", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.close()).toBe(true);
    expect(gate.up(1, T + 900).kind).toBe("ignored");
    // The card that takes its place is a new sheet: its presses wait 500ms from when it came.
    const fresh = new HoldGate();
    fresh.arrive(T + 100);
    expect(fresh.down("pointer", 1, T + 300, 0)).toBeNull();
  });

  it("another pointer or key letting go of a press it doesn't hold", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.up(2, T + 900).kind).toBe("ignored");
    expect(gate.up("Enter", T + 900).kind).toBe("ignored");
    expect(gate.up(1, T + 900).kind).toBe("send");
  });

  it("pressing again while in flight", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.up(1, T + FILL_MS).kind).toBe("send");
    expect(gate.down("pointer", 1, T + 700, 1)).toBeNull();
    expect(gate.up(1, T + 1_400).kind).toBe("ignored");
    expect(gate.click(T + 3_000).kind).toBe("ignored");
  });

  it("an assistive first activation alone, or a second too late", () => {
    const gate = ready();
    expect(gate.click(T).kind).toBe("fill");
    expect(gate.click(T + 4_000).kind).toBe("fill");
    const undone = ready();
    expect(undone.click(T).kind).toBe("fill");
    expect(undone.disarm()).toBe(true);
    expect(undone.click(T + 1_000).kind).toBe("fill");
  });
});

describe("the ways it does send", () => {
  it("a key held on the focused pill and let go", () => {
    const gate = ready();
    gate.down("key", " ", T, 0);
    expect(gate.up(" ", T + 200).kind).toBe("drain");
    gate.down("key", " ", T + 300, 0);
    expect(gate.up(" ", T + 300 + FILL_MS).kind).toBe("send");
  });

  it("an assistive double activation within 4s", () => {
    const gate = ready();
    expect(gate.click(T).kind).toBe("fill");
    expect(gate.click(T + 3_999).kind).toBe("send");
  });

  it("a retry once reopened after a failure", () => {
    const gate = ready();
    gate.down("pointer", 1, T, 0);
    expect(gate.up(1, T + FILL_MS).kind).toBe("send");
    gate.reopen(T + 2_000);
    gate.down("pointer", 1, T + 2_000, 0);
    expect(gate.up(1, T + 2_000 + FILL_MS).kind).toBe("send");
  });
});
