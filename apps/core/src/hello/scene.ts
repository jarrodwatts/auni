import { SPRITE_COLUMNS, SPRITE_ROWS, SPRITE_SIZE, type Pixel } from "./sprite.ts";

// One frame of the terminal as `auni` starts (stage.ts plays it): Auni, and beside it the lines
// of its start: its name, the three things it really starts, in the order they come (its memory,
// the database; your AI; the web app), and once it is up, what to know. Pure, so a test can read
// any frame.
//
//      ▄▄▄▄██▀▀▀▀▄
//    ▄██▀▀▀▀▀███████▄
//   ██ ▄▀▀  ▄ ▄▀ ████     auni 0.3.0
//   ██  ▀   ▀    ███▀
//   ███▄▄       ▄██▀      ✓ Memory
//    ▀████████████▀       ✓ Claude Code
//      ▀▀▀▀▀▀▀▀▀▀         ▖ Web app  building
//
//                         Auni is open in your browser.
//                         http://localhost:3000
//                         Keep this terminal open. Ctrl-C stops Auni.
//
// Auni is the only colour: the words are the terminal's own, so they read on a light terminal
// and a dark one alike, quieter (faint) for what hasn't started, the version and an aside.

/** How a part of Auni stands: not started, coming up, up, or needing the owner (no AI yet). */
type PartState = "waiting" | "working" | "ready" | "missing";

export interface Part {
  readonly label: string;
  readonly state: PartState;
  readonly aside?: string | undefined;
}

export interface SceneState {
  /** Auni's pixels, top row first (sprite.ts). */
  readonly auni: readonly (readonly Pixel[])[];
  /** The version beside the name, if known. */
  readonly version: string | null;
  /**
   * Each part, and what it is doing that its name and mark don't say, quieter, after it: the web
   * app building (the first time takes a minute), an AI that needs the owner.
   */
  readonly parts: readonly Part[];
  /** What to know, under the parts, once Auni is up: where it is, how to stop it. */
  readonly notes: readonly string[];
  /** What only the owner can do, after what to know, in full ink: sign in an AI. */
  readonly asks?: readonly string[];
  /** The frame a working part's spinner is on. */
  readonly tick: number;
}

/** How the terminal draws colour: millions of them, or xterm's 256. */
export type ColorMode = "truecolor" | "256";

/** Columns before Auni. */
const LEFT = 2;
/** Columns between Auni and its lines. */
const GAP = 2;
/** The column the lines start at. */
const COLUMN = LEFT + SPRITE_COLUMNS + GAP;
/** The row of Auni's the first line sits on, so the parts sit beside its face. */
const FIRST_LINE = 2;
/** The narrowest terminal the scene is drawn in: room for the parts beside Auni. */
export const SCENE_WIDTH = COLUMN + 24;
/** Rows the scene takes with nothing to know yet: Auni, and a blank row under it. */
export const SCENE_ROWS = SPRITE_ROWS + 1;

/**
 * Where part `index`'s line starts, from the middle of Auni's box, in pixels (a character is one
 * across and two down): where Auni looks when that line needs the owner.
 */
export function partFromAuni(index: number): { readonly x: number; readonly y: number } {
  // The name and a blank line come before the parts.
  const row = FIRST_LINE + 2 + index;
  return {
    x: COLUMN + 2 - (LEFT + SPRITE_COLUMNS / 2),
    y: 2 * row + 1 - (2 * SPRITE_ROWS - SPRITE_SIZE / 2),
  };
}

/**
 * A link: Auni's cobalt, as the app draws one, lifted a little so it reads on a dark terminal as
 * well as a light one (about 4:1 on white and 5:1 on near-black).
 */
const LINK = "4a76ff";

// Quarter blocks, which every terminal font draws, turning like the pixels Auni is made of.
const SPINNER = "▖▘▝▗";

interface Cell {
  readonly ch: string;
  readonly fg?: string | undefined;
  readonly bg?: string | undefined;
  readonly weight?: "bold" | "faint" | undefined;
}

/**
 * The scene as lines to print, each ending in a reset where it has style. `columns` is how wide
 * the terminal is: what to know wraps to it.
 */
export function renderScene(state: SceneState, color: ColorMode, columns = SCENE_WIDTH): string[] {
  const width = Math.max(columns, SCENE_WIDTH);
  const lines = columnLines(state, width - COLUMN);
  const rows = Math.max(SPRITE_ROWS, FIRST_LINE + lines.length);
  const scene: Cell[][] = [];
  for (let row = 0; row < rows; row++) {
    const cells: Cell[] = Array.from({ length: LEFT }, () => BLANK);
    const upper = state.auni[row * 2];
    const lower = state.auni[row * 2 + 1];
    for (let x = 0; x < SPRITE_COLUMNS; x++)
      cells.push(halfBlock(upper?.[x] ?? null, lower?.[x] ?? null));
    const line = lines[row - FIRST_LINE];
    if (line && line.length > 0) cells.push(...Array.from({ length: GAP }, () => BLANK), ...line);
    scene.push(cells);
  }
  scene.push([]);
  return scene.map((cells) => serialize(cells, color));
}

const BLANK: Cell = { ch: " " };

const text = (words: string, weight?: Cell["weight"], fg?: string): Cell[] =>
  [...words].map((ch) => ({ ch, weight, fg }));

/** The lines beside Auni: its name, its parts, and what to know, each wrapped to `width`. */
function columnLines(state: SceneState, width: number): Cell[][] {
  const lines: Cell[][] = [
    [...text("auni", "bold"), ...(state.version ? text(` ${state.version}`, "faint") : [])],
    [],
  ];
  for (const { label, state: standing, aside } of state.parts) {
    const mark =
      standing === "ready"
        ? "✓"
        : standing === "working"
          ? SPINNER[state.tick % SPINNER.length]!
          : " ";
    lines.push([
      ...text(`${mark} `),
      ...text(label, standing === "waiting" ? "faint" : undefined),
      ...(aside ? text(`  ${aside}`, "faint") : []),
    ]);
  }
  if (state.notes.length > 0 || (state.asks ?? []).length > 0) lines.push([]);
  // Where Auni is comes first, and reads first; then its link, and what to do (keep it open).
  state.notes.forEach((note, index) => {
    const link = /^https?:\/\/\S+$/u.test(note);
    for (const part of wrap(note, width - 1))
      lines.push(link ? text(part, undefined, LINK) : text(part, index === 0 ? "bold" : undefined));
  });
  for (const ask of state.asks ?? [])
    for (const part of wrap(ask, width - 1)) lines.push(text(part));
  return lines;
}

/** `note` in lines no wider than `width`, cut at spaces, a `command` kept whole where it fits. */
function wrap(note: string, width: number): string[] {
  const lines: string[] = [];
  let rest = note;
  while (rest.length > width) {
    let space = rest.lastIndexOf(" ", width);
    const before = rest.slice(0, space);
    if (before.split("`").length % 2 === 0) {
      const opening = rest.lastIndexOf(" ", before.lastIndexOf("`"));
      if (opening > 0) space = opening;
    }
    const end = space > 0 ? space : width;
    lines.push(rest.slice(0, end));
    rest = rest.slice(end).trimStart();
  }
  lines.push(rest);
  return lines;
}

/** Two pixels in one character: the upper as the glyph's colour, the lower as its background. */
function halfBlock(top: Pixel, bottom: Pixel): Cell {
  // One colour fills the whole cell as its background alone.
  if (top && top === bottom) return { ch: " ", bg: top };
  if (top && bottom) return { ch: "▀", fg: top, bg: bottom };
  if (top) return { ch: "▀", fg: top };
  if (bottom) return { ch: "▄", fg: bottom };
  return BLANK;
}

const ESC = "\u001B[";

/**
 * The cells as one line, drawn over a row the caller has cleared: a style is set only where it
 * changes, a run of empty cells is skipped over rather than written, and it ends reset. Kept
 * small, so a frame fits in one write to the terminal.
 */
function serialize(cells: readonly Cell[], color: ColorMode): string {
  // Empty cells at the end of the line are the cleared row already.
  let end = cells.length;
  while (end > 0 && isEmpty(cells[end - 1]!)) end--;
  let out = "";
  let fg: string | undefined;
  let bg: string | undefined;
  let weight: Cell["weight"];
  for (let index = 0; index < end; index++) {
    let cell = cells[index]!;
    // Two colours in one cell can be drawn either way up: the way that keeps a colour already set.
    if (cell.ch === "▀" && cell.fg && cell.bg && (cell.bg === fg || cell.fg === bg))
      cell = { ch: "▄", fg: cell.bg, bg: cell.fg };
    if (isEmpty(cell)) {
      let run = 1;
      while (index + run < end && isEmpty(cells[index + run]!)) run++;
      // A background still set would paint what it skips; otherwise a long run is a jump.
      if (run >= 4 && bg === undefined) {
        out += `${ESC}${run}C`;
        index += run - 1;
        continue;
      }
    }
    const codes: string[] = [];
    // An empty cell shows no colour or weight of its own, so whatever is set may stay.
    const shows = !isEmpty(cell);
    if (shows && cell.weight !== weight) {
      // 22 ends both bold and faint, so a change from one to the other ends the first.
      if (weight) codes.push("22");
      weight = cell.weight;
      if (weight) codes.push(weight === "bold" ? "1" : "2");
    }
    if (shows && cell.fg !== fg) {
      fg = cell.fg;
      codes.push(fg ? `38;${colour(fg, color)}` : "39");
    }
    if (cell.bg !== bg) {
      bg = cell.bg;
      codes.push(bg ? `48;${colour(bg, color)}` : "49");
    }
    if (codes.length > 0) out += `${ESC}${codes.join(";")}m`;
    out += cell.ch;
  }
  return fg || bg || weight ? `${out}${ESC}0m` : out;
}

const isEmpty = (cell: Cell) => cell.ch === " " && !cell.bg;

const rgb = (hex: string): [number, number, number] =>
  [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];

/** A colour as the rest of an SGR code: true colour, or the nearest of xterm's 256. */
function colour(hex: string, color: ColorMode): string {
  return color === "truecolor" ? `2;${rgb(hex).join(";")}` : `5;${nearest256(hex)}`;
}

/**
 * Auni's own colours among xterm's 256: from its cube, the blues and lavenders that step red and
 * green together (never the cyans between them), the warm whites of its cheek, and dark blues and
 * greys for its eyes. Matched freely, the cube's coarse steps turned a band of Auni's side cyan
 * and its cheek grey; held to these it keeps its hue, in a few clean steps.
 */
const AUNI_256 = [
  16, 17, 18, 233, 234, 235, 27, 62, 63, 69, 104, 105, 110, 111, 146, 147, 153, 183, 189, 224, 225,
  231,
];
const XTERM = AUNI_256.map((code) => {
  const levels = [0, 95, 135, 175, 215, 255];
  const index = code - 16;
  const colour =
    code >= 232
      ? [8 + 10 * (code - 232), 8 + 10 * (code - 232), 8 + 10 * (code - 232)]
      : [levels[Math.floor(index / 36)]!, levels[Math.floor(index / 6) % 6]!, levels[index % 6]!];
  return { code, lab: oklab(colour) };
});
const NEAREST = new Map<string, number>();

/**
 * The nearest of Auni's colours among xterm's 256 as the eye sees it (in OKLab): never the first
 * 16, which a theme recolours. True colour is what Auni is drawn for; this is its fallback.
 */
function nearest256(hex: string): number {
  let code = NEAREST.get(hex);
  if (code === undefined) {
    const [l, a, b] = oklab(rgb(hex));
    let distance = Infinity;
    for (const entry of XTERM) {
      const d = (entry.lab[0]! - l!) ** 2 + (entry.lab[1]! - a!) ** 2 + (entry.lab[2]! - b!) ** 2;
      if (d < distance) [code, distance] = [entry.code, d];
    }
    NEAREST.set(hex, code!);
  }
  return code!;
}

/** sRGB (0..255) to OKLab. */
function oklab(colour: readonly number[]): number[] {
  const [r, g, b] = colour.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
