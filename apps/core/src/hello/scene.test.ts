import { describe, expect, it } from "vitest";

import { partFromAuni, renderScene, SCENE_ROWS, SCENE_WIDTH, type SceneState } from "./scene.ts";
import { SPRITE_COLUMNS, SPRITE_ROWS } from "./sprite.ts";

const ESC = String.fromCharCode(27);

// A terminal's escapes, so a test reads what a person sees: colours dropped, a jump as the spaces it skips.
const plain = (line: string) =>
  line
    .replaceAll(new RegExp(`${ESC}\\[[\\d;]*m`, "gu"), "")
    .replaceAll(new RegExp(`${ESC}\\[(\\d+)C`, "gu"), (_, n: string) => " ".repeat(Number(n)));

/** A little Auni: an upper row of cobalt pixels over a lower row of ink, the rest empty. */
const auni = Array.from({ length: SPRITE_ROWS * 2 }, (_, y) =>
  Array.from({ length: SPRITE_COLUMNS }, (_, x) =>
    x >= 4 && x < 8 ? (y === 0 ? "2e60fe" : y === 1 ? "0a142d" : null) : null,
  ),
);

const at = (over: Partial<SceneState> = {}): SceneState => ({
  auni,
  version: "0.3.0",
  parts: [
    { label: "Memory", state: "ready" },
    { label: "Claude Code", state: "working" },
    { label: "Web app", state: "waiting" },
  ],
  notes: [],
  tick: 0,
  ...over,
});

const text = (state: SceneState, columns = 100) =>
  renderScene(state, "truecolor", columns).map(plain);

describe("the terminal's scene", () => {
  it("is Auni and a blank row under it, until there is something to know", () => {
    const lines = renderScene(at(), "truecolor");
    expect(lines).toHaveLength(SCENE_ROWS);
    expect(plain(lines.at(-1)!)).toBe("");
    for (const line of lines) expect([...plain(line)].length).toBeLessThanOrEqual(SCENE_WIDTH);
  });

  it("puts Auni's name and its parts beside it, each part's line a mark and its name", () => {
    const lines = text(at());
    const column = lines.find((line) => line.includes("auni 0.3.0"))!.indexOf("auni");
    expect(column).toBeGreaterThan(SPRITE_COLUMNS);
    const parts = lines.filter((line) => /Memory|Claude Code|Web app/u.test(line));
    expect(parts.map((line) => line.slice(column))).toEqual([
      "✓ Memory",
      "▖ Claude Code",
      "  Web app",
    ]);
  });

  it("puts each part where Auni looks for it", () => {
    const lines = text(at());
    const brain = lines.findIndex((line) => line.includes("Claude Code"));
    const { x, y } = partFromAuni(1);
    // From the middle of Auni's box (a pixel a column across, two a row down) to the line's name.
    const middle = { x: 2 + SPRITE_COLUMNS / 2, y: 2 * SPRITE_ROWS - 12 };
    expect(lines[brain]!.indexOf("Claude Code")).toBe(middle.x + x);
    expect(2 * brain + 1).toBe(middle.y + y);
  });

  it("turns a working part's mark as the scene plays", () => {
    const marks = [0, 1, 2, 3].map(
      (tick) =>
        text(at({ tick }))
          .find((line) => line.includes("Claude Code"))!
          .trim()[0],
    );
    expect(new Set(marks).size).toBe(4);
  });

  it("is quieter for a part not started, and says what a part is doing that its name doesn't", () => {
    const lines = renderScene(
      at({
        parts: [
          { label: "Memory", state: "ready" },
          { label: "Your AI", state: "missing", aside: "needs you" },
          { label: "Web app", state: "working", aside: "building" },
        ],
      }),
      "truecolor",
    );
    expect(plain(lines.find((line) => line.includes("Your AI"))!)).toMatch(
      /Your AI {2}needs you$/u,
    );
    expect(plain(lines.find((line) => line.includes("Web app"))!)).toMatch(/Web app {2}building$/u);
    // Faint (SGR 2) only for what is good to know, not the names.
    const waiting = renderScene(at(), "truecolor").find((line) => line.includes("Web app"))!;
    expect(waiting).toContain(`${ESC}[2mWeb app`);
  });

  it("says where Auni is first and boldly, then a link in Auni's cobalt, then what to do", () => {
    const lines = renderScene(
      at({
        notes: [
          "Auni is open in your browser.",
          "http://localhost:3000",
          "Keep this terminal open. Ctrl-C stops Auni.",
        ],
      }),
      "truecolor",
    );
    expect(lines.find((line) => line.includes("Auni is open"))).toContain(`${ESC}[1mAuni is open`);
    expect(lines.find((line) => line.includes("localhost"))).toContain("38;2;74;118;255");
    // What to do is said in full ink, never faint: the owner must read it.
    expect(lines.find((line) => line.includes("Keep this"))).not.toContain(`${ESC}[2m`);
  });

  it("wraps a long fix beside Auni without leaving the terminal or splitting its command", () => {
    const fix =
      "Claude Code: sign it in from Settings → AI Brains, on any of your devices (or run `claude auth login` where Auni runs)";
    const lines = text(at({ notes: ["Auni is at http://localhost:3000"], asks: [fix] }), 70);
    const column = lines.find((line) => line.includes("auni 0.3.0"))!.indexOf("auni");
    const asked = lines.filter((line) => line.length > column).slice(-4);
    expect(lines.every((line) => line.length <= 70)).toBe(true);
    expect(asked.join("\n")).toContain("`claude auth login`");
    expect(
      lines
        .slice(lines.findIndex((line) => line.includes("Claude Code: sign")))
        .map((line) => line.trim())
        .filter(Boolean)
        .join(" "),
    ).toBe(fix);
  });

  it("draws Auni's pixels two to a character: the upper over the lower", () => {
    const top = renderScene(at(), "truecolor")[0]!;
    // Four cells of cobalt over ink, as one run: the colour set once.
    expect(top).toContain(`${ESC}[38;2;46;96;254;48;2;10;20;45m▀▀▀▀`);
  });

  it("colours by xterm's 256 where the terminal has no true colour", () => {
    const lines = renderScene(at({ notes: ["http://localhost:3000"] }), "256").join("");
    expect(lines).toContain("38;5;");
    expect(lines).not.toContain("38;2;");
  });

  it("keeps to Auni's own colours in xterm's 256: a warm cheek stays warm, a blue never cyan", () => {
    // A row of the cheek's peach over a row of the side's blue.
    const pixels = auni.map((row, y) =>
      row.map((pixel, x) =>
        x >= 4 && x < 8 ? (y === 0 ? "fde7dd" : y === 1 ? "5a92f9" : null) : pixel,
      ),
    );
    const top = renderScene(at({ auni: pixels }), "256")[0]!;
    expect(top).toContain("38;5;224;48;5;69m▀▀▀▀");
  });

  it("leaves the words the terminal's own colour: Auni and links are the only colour", () => {
    const lines = renderScene(at({ notes: ["Auni is open in your browser."] }), "truecolor");
    for (const line of lines)
      for (const [, codes] of line.matchAll(new RegExp(`${ESC}\\[([\\d;]*)m([^${ESC}▀▄ ]+)`, "gu")))
        expect(codes ?? "").not.toMatch(/38;2/u);
  });
});
