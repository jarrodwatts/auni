import { describe, expect, it } from "vitest";

import { renderScene, SCENE_ROWS, SCENE_WIDTH, standingX, type SceneState } from "./scene.ts";
import { spritePixels, SPRITE_H, SPRITE_W, STEM, type Pose } from "./sprite.ts";

const stones = (brain: SceneState["stones"][number]["state"]): SceneState["stones"] => [
  { label: "memory", state: "ready" },
  { label: "your page", state: "ready" },
  { label: "brain", state: brain },
];

const at = (over: Partial<SceneState> = {}): SceneState => ({
  stones: stones("working"),
  auni: { x: standingX(1), lift: 0, pose: "idle", look: 0, squash: 0 },
  bubble: { text: "Looking for my brain", shown: 20 },
  notes: [],
  tick: 0,
  ...over,
});

const ESC = String.fromCharCode(27);

// A terminal's escapes, so a test reads what a person sees: colours dropped, a jump as the spaces it skips.
const plain = (line: string) =>
  line
    .replaceAll(new RegExp(`${ESC}\\[[\\d;]*m`, "gu"), "")
    .replaceAll(new RegExp(`${ESC}\\[(\\d+)C`, "gu"), (_, n: string) => " ".repeat(Number(n)));

describe("the terminal's scene", () => {
  it("is one block no wider than the scene every frame, notes under it", () => {
    const lines = renderScene(at({ notes: ["Auni is open in your browser"] }), "truecolor");
    expect(lines).toHaveLength(SCENE_ROWS + 1);
    for (const line of lines.slice(0, SCENE_ROWS))
      expect([...plain(line)].length).toBeLessThanOrEqual(SCENE_WIDTH);
    expect(plain(lines.at(-1)!)).toBe("  Auni is open in your browser");
  });

  it("wraps long fixes without leaving the frame or dropping the command", () => {
    const fix =
      "Claude Code: sign it in from Settings → AI Brains, on any of your devices (or run `claude auth login` where Auni runs)";
    const notes = renderScene(at({ notes: [fix] }), "none")
      .slice(SCENE_ROWS)
      .map(plain);
    expect(notes.length).toBeGreaterThan(1);
    expect(notes.every((line) => line.length <= SCENE_WIDTH)).toBe(true);
    expect(notes.join("\n")).toContain("`claude auth login`");
    expect(notes.map((line) => line.trim()).join(" ")).toBe(fix);
  });

  it("ticks each stone that's ready, and dashes the brain it couldn't find", () => {
    const found = renderScene(at({ stones: stones("ready") }), "none")
      .map(plain)
      .join("\n");
    expect(found).toContain("✓ memory");
    expect(found).toContain("✓ brain");
    const missing = renderScene(at({ stones: stones("missing") }), "none")
      .map(plain)
      .join("\n");
    expect(missing).toContain("? brain");
    expect(missing).toContain("┆");
  });

  it("says what Auni says as it types, in a box that keeps its width", () => {
    const typed = (shown: number) =>
      renderScene(at({ bubble: { text: "Looking for my brain", shown } }), "none").slice(0, 3);
    expect(plain(typed(7)[1]!)).toContain("Looking");
    expect(plain(typed(7)[1]!)).not.toContain("brain");
    expect(plain(typed(7)[0]!).trim()).toBe(plain(typed(20)[0]!).trim());
  });

  it("draws nothing but characters without colour, as NO_COLOR asks", () => {
    const lines = renderScene(at(), "none");
    expect(lines.join("")).not.toMatch(new RegExp(`${ESC}\\[[\\d;]*m`, "u"));
    // Auni is there, as its silhouette.
    expect(lines.join("")).toMatch(/[▀▄█]/u);
  });

  it("colours by xterm's palette where the terminal has no true colour", () => {
    const lines = renderScene(at(), "256").join("");
    expect(lines).toContain("38;5;");
    expect(lines).not.toContain("38;2;");
  });

  // A bubble that blanked its whole rows cut a bar across the scene as Auni rose past them.
  it("covers only its own box with what Auni says, never the rest of its rows", () => {
    const high = at({
      auni: { x: standingX(1), lift: 20, pose: "idle", look: 0, squash: 0 },
      bubble: { text: "Hi", shown: 2 },
    });
    const top = renderScene(high, "none").slice(0, 3).map(plain);
    // The box is twelve wide, centred over Auni; the rows either side of it are left as they were.
    for (const row of top) expect(row).toMatch(/^ +[╭│╰].{10}[╮│╯]$/u);
    // Auni's body, under the box, still shows.
    expect(renderScene(high, "none").slice(3, 8).map(plain).join("")).toMatch(/[▀▄█]/u);
  });

  it("leaves the sky empty once Auni has leapt into the browser", () => {
    const sky = renderScene(at({ auni: null }), "none").slice(0, 14);
    expect(sky.map(plain).join("").trim()).toBe("");
  });
});

describe("Auni's sprite", () => {
  it("is Tittle at 16px: a head and a body, two shapes in every pose", () => {
    for (const pose of ["idle", "bob", "done", "needs-you"] satisfies Pose[]) {
      const pixels = spritePixels({ pose });
      expect(pixels).toHaveLength(SPRITE_H);
      for (const row of pixels) expect(row).toHaveLength(SPRITE_W);
      expect(shapes(pixels), pose).toBe(2);
      // The body in the terminal's own colour, the head in Auni's.
      expect(new Set(pixels.flat().filter(Boolean)), pose).toEqual(new Set([STEM, "2e60fe"]));
    }
  });

  it("draws the body in the terminal's own text colour, so it shows on any terminal", () => {
    const sky = renderScene(at({ bubble: null }), "truecolor")
      .slice(0, 14)
      .join("");
    // The only colour Auni sets is its head's cobalt: the body's glyphs keep the terminal's own.
    const set = sky.match(/[34]8;2;\d+;\d+;\d+/gu) ?? [];
    expect(set.length).toBeGreaterThan(0);
    expect(new Set(set.map((code) => code.slice(2)))).toEqual(new Set([";2;46;96;254"]));
    expect(plain(sky)).toMatch(/█/u);
  });

  it("squashes shorter as it lands and stretches taller as it leaps", () => {
    expect(spritePixels({ pose: "idle", squash: 0.4 }).length).toBeLessThan(SPRITE_H);
    expect(spritePixels({ pose: "idle", squash: -0.3 }).length).toBeGreaterThan(SPRITE_H);
  });
});

/** How many separate shapes the pixels make, counting edge-touching pixels as one. */
function shapes(pixels: readonly (readonly (string | null)[])[]): number {
  const seen = new Set<string>();
  let count = 0;
  pixels.forEach((row, y) =>
    row.forEach((pixel, x) => {
      if (!pixel || seen.has(`${x},${y}`)) return;
      count++;
      const stack = [[x, y]];
      while (stack.length > 0) {
        const [cx, cy] = stack.pop()!;
        const key = `${cx},${cy}`;
        if (seen.has(key) || !pixels[cy!]?.[cx!]) continue;
        seen.add(key);
        stack.push([cx! + 1, cy!], [cx! - 1, cy!], [cx!, cy! + 1], [cx!, cy! - 1]);
      }
    }),
  );
  return count;
}
