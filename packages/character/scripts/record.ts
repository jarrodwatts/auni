// Records Auni: every transition and idle loop as an MP4, the reference turn, labelled
// filmstrips, a still contact sheet of every mood at 96, 48, 24 and 16 px in light and dark, and
// 30 s of idle breathing for three seeds (breath.png). It drives the engine on a manual clock at
// exactly 60 fps (seed 7), so a recording is the same every time, and has headless Chrome
// (scripts/browser.ts) draw each frame. Then the pixel checks, in checks.txt: every frame of every
// clip at 24 and 16 px at 1x, for specks (pictured in specks/), and how many pixels the two
// closest moods' 1x cells differ in.
//
//   node packages/character/scripts/record.ts <out-folder> [clip-name-filter] [--no-video]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { launch, type Page } from "../../../scripts/browser.ts";
import { Character, type CharacterOptions } from "../src/character.ts";
import { MOODS, type Mood } from "../src/moods.ts";
import { PALETTES, type PaletteName } from "../src/palette.ts";
import { settledPose, type Pose } from "../src/pose.ts";
import { landmarks, scene } from "../src/scene.ts";
import { markup } from "../src/svg.ts";
import {
  freshUi,
  layout,
  pillWords,
  playTurn,
  TURN_LENGTH,
  type TurnUi,
  type Variant,
} from "../studio/turn.ts";

const FPS = 60;
const FRAME = 1000 / FPS;
const [outArg, filter, ...flags] = process.argv.slice(2);
if (!outArg) throw new Error("Usage: record.ts <out-folder> [clip-name-filter] [--no-video]");
const OUT = resolve(outArg);
const VIDEO = !flags.includes("--no-video") && filter !== "--no-video";
const FILTER = filter && !filter.startsWith("--") ? new RegExp(filter) : null;
mkdirSync(OUT, { recursive: true });

// ------------------------------------------------------------------------------- drawing frames

type Item =
  | { kind: "svg"; svg: string; x: number; y: number; w: number; h: number; pixels?: number }
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      font: string;
      color: string;
      align?: "left" | "center" | "right";
    }
  | { kind: "rect"; x: number; y: number; w: number; h: number; r: number; color: string };

interface Picture {
  readonly w: number;
  readonly h: number;
  readonly bg: string;
  readonly items: readonly Item[];
}

const PAINTER = `<!doctype html><meta charset="utf-8"><canvas id="c"></canvas><script>
window.paint = async (spec) => {
  const c = document.getElementById("c"); c.width = spec.w; c.height = spec.h;
  const g = c.getContext("2d");
  g.fillStyle = spec.bg; g.fillRect(0, 0, spec.w, spec.h);
  const images = await Promise.all(spec.items.map(async (item) => {
    if (item.kind !== "svg") return null;
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(item.svg);
    await img.decode();
    return img;
  }));
  spec.items.forEach((item, i) => {
    if (item.kind === "svg") {
      if (item.pixels) {
        // Drawn at its true size, then blown up pixel for pixel: what a 1x screen shows.
        const small = document.createElement("canvas"); small.width = item.w / item.pixels; small.height = item.h / item.pixels;
        small.getContext("2d").drawImage(images[i], 0, 0, small.width, small.height);
        g.imageSmoothingEnabled = false; g.drawImage(small, item.x, item.y, item.w, item.h); g.imageSmoothingEnabled = true;
      } else g.drawImage(images[i], item.x, item.y, item.w, item.h);
    } else if (item.kind === "text") {
      g.font = item.font; g.fillStyle = item.color; g.textAlign = item.align || "left"; g.fillText(item.text, item.x, item.y);
    } else { g.fillStyle = item.color; g.beginPath(); g.roundRect(item.x, item.y, item.w, item.h, item.r); g.fill(); }
  });
  return c.toDataURL("image/png").slice(22);
};
// Each drawing at 1x on white, as its ink: 1 where a pixel is as dark as the eyes, brows and
// marks, and never the body (whose darkest rim is far lighter).
window.ink = async (svgs, size) => {
  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true });
  const out = [];
  for (const svg of svgs) {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.drawImage(img, 0, 0, size, size);
    const data = g.getImageData(0, 0, size, size).data;
    let mask = "";
    // Ink: as dark as the eyes and brows, and not the blue of the marks.
    for (let i = 0; i < data.length; i += 4)
      mask += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2] < 100 && data[i + 2] - data[i] < 150 ? "1" : "0";
    out.push(mask);
  }
  return out;
};
// Each drawing at 1x on white, as its colours.
window.cells = async (svgs, size) => {
  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true });
  const out = [];
  for (const svg of svgs) {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.drawImage(img, 0, 0, size, size);
    out.push(Array.from(g.getImageData(0, 0, size, size).data));
  }
  return out;
};
</script>`;

/** The SVG a tiny Auni draws at 1x, its box `size` px with room around it for the marks. */
const at1x = (pose: Pose, size: number, pad = 0.25) => svgOf(pose, size, "light", "x", 1, pad).svg;

/** What the pixel checks found, written out with the recording. */
const findings: string[] = [];

/**
 * Specks: an ink dot of a pixel or two, alone, that is all that is left of something leaving
 * (it lingers two frames or more, then nothing is there) or that flashes for one frame. At 1x,
 * frame by frame, for one Auni's drawings.
 */
async function specks(
  page: Page,
  svgs: readonly string[],
  size: number,
): Promise<{ frame: number; text: string }[]> {
  const masks = await page.evaluate<string[]>(`window.ink(${JSON.stringify(svgs)}, ${size})`);
  const at = (frame: number, x: number, y: number) =>
    frame >= 0 && frame < masks.length && x >= 0 && y >= 0 && x < size && y < size
      ? masks[frame]![y * size + x] === "1"
      : false;
  /** Whether any ink is within `reach` pixels of these pixels in `frame`. */
  const near = (frame: number, pixels: readonly [number, number][], reach = 1) =>
    pixels.some(([x, y]) => {
      for (let dy = -reach; dy <= reach; dy++)
        for (let dx = -reach; dx <= reach; dx++) if (at(frame, x + dx, y + dy)) return true;
      return false;
    });
  const found: { frame: number; text: string }[] = [];
  masks.forEach((mask, frame) => {
    const seen = new Set<number>();
    for (let i = 0; i < mask.length; i++) {
      if (mask[i] !== "1" || seen.has(i)) continue;
      // One blob of ink, its pixels touching on any side or corner.
      const blob: [number, number][] = [];
      const stack = [i];
      seen.add(i);
      while (stack.length > 0) {
        const j = stack.pop()!;
        const x = j % size;
        const y = Math.floor(j / size);
        blob.push([x, y]);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const k = (y + dy) * size + x + dx;
            if (at(frame, x + dx, y + dy) && !seen.has(k)) {
              seen.add(k);
              stack.push(k);
            }
          }
      }
      if (blob.length > 2) continue;
      if (frame < 1 || frame + 3 >= masks.length) continue;
      const before = near(frame - 1, blob);
      const after = near(frame + 1, blob);
      const flash = !before && !after;
      // A dot that lingers, then nothing there (nor where it might have moved to).
      const tail = before && after && !near(frame + 2, blob, 2) && !near(frame + 3, blob, 2);
      if (flash || tail)
        found.push({
          frame,
          text: `${size / 1.5} px, frame ${frame}: a ${blob.length}-pixel dot at ${blob[0]!.join(",")}`,
        });
    }
  });
  return found;
}

async function paint(page: Page, picture: Picture): Promise<Buffer> {
  const data = await page.evaluate<string>(`window.paint(${JSON.stringify(picture)})`);
  return Buffer.from(data, "base64");
}

/** Auni's pose as an SVG with room around it for the glow, the hop and the marks. */
function svgOf(
  pose: Pose,
  size: number,
  palette: PaletteName,
  id: string,
  dpr = 2,
  pad = 0.25,
): { svg: string; scale: number } {
  const tree = scene(pose, { size, palette: PALETTES[palette], id, dpr });
  const [x, y, w, h] = tree.attrs.viewBox!.split(" ").map(Number) as [
    number,
    number,
    number,
    number,
  ];
  const view = `${x - w * pad} ${y - h * pad} ${w * (1 + 2 * pad)} ${h * (1 + 2 * pad)}`;
  const box = String(size * (1 + 2 * pad));
  return {
    svg: markup(tree, {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: view,
      width: box,
      height: box,
    }),
    scale: 1 + 2 * pad,
  };
}

/** An Auni drawn with its box (size × zoom) at (cx, cy), the centre of its box. */
function auniItem(
  pose: Pose,
  size: number,
  zoom: number,
  cx: number,
  cy: number,
  palette: PaletteName,
  id: string,
  pixels?: number,
): Item {
  // Drawn at 1x, it snaps to that grid; otherwise to a 2x screen's.
  const { svg, scale } = svgOf(pose, size, palette, id, pixels ? 1 : 2);
  const w = size * zoom * scale;
  return { kind: "svg", svg, x: cx - w / 2, y: cy - w / 2, w, h: w, pixels };
}

const INK = { light: "#0E1014", dark: "#F5F5F6" };
const INK2 = { light: "rgba(14,16,20,.55)", dark: "rgba(245,245,246,.6)" };
const PAPER = { light: "#FFFFFF", dark: "#0E1014" };
const WASH = { light: "#F5F5F6", dark: "#202228" };
const FONT = (px: number, weight = 500) =>
  `${weight} ${px}px "Geist", "Inter", "Helvetica Neue", Arial, sans-serif`;

function encode(frames: string, file: string): void {
  const result = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-framerate",
      String(FPS),
      "-i",
      join(frames, "f%05d.png"),
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "15",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      file,
    ],
    { stdio: "inherit" },
  );
  if (result.status !== 0) throw new Error(`ffmpeg failed for ${file}`);
}

// ------------------------------------------------------------------------------------- clips

/** One Auni in a clip, at a size, with the same seed and the same events as the others. */
interface Clip {
  readonly name: string;
  readonly label: string;
  /** Where the Aunis start, and how long they live in it before the recording starts. */
  readonly start: Mood;
  readonly warm: number;
  readonly length: number;
  readonly options?: CharacterOptions;
  /** ms into the recording, what happens. */
  readonly events: readonly (readonly [number, (auni: Character) => void])[];
  /** The hold's fill at ms into the recording, if the clip holds. */
  readonly fill?: (ms: number) => number;
  /** ms after the change to show in the filmstrip. */
  readonly strip?: readonly number[];
  readonly palette?: PaletteName;
}

const CHANGE = 300;
const CARET = { x: -60, y: 160 };
const DOCK = { x: 90, y: 150 };
const PILL = layout(240).pill;
const to = (mood: Mood, extra?: (auni: Character) => void) => (auni: Character) => {
  extra?.(auni);
  auni.setMood(mood);
};

const transition = (
  name: string,
  label: string,
  start: Mood,
  end: Mood,
  length = 2400,
  before?: (auni: Character) => void,
  warm = 2200,
): Clip => ({
  name,
  label,
  start,
  warm,
  length,
  events: [[CHANGE, to(end, before)]],
});

const CLIPS: Clip[] = [
  transition("t01-idle-listening", "T1 idle to listening", "idle", "listening", 2000, (a) =>
    a.lookAt(CARET),
  ),
  {
    ...transition("t02-listening-idle", "T2 listening to idle", "listening", "idle", 2000, (a) =>
      a.lookAt(null),
    ),
    events: [
      [0, (a) => a.lookAt(CARET)],
      [CHANGE, to("idle", (a) => a.lookAt(null))],
    ],
  },
  {
    ...transition(
      "t03-listening-thinking",
      "T3 listening to thinking (send)",
      "listening",
      "thinking",
      2400,
      (a) => a.lookAt(null),
    ),
    events: [
      [0, (a) => a.lookAt(CARET)],
      [CHANGE, to("thinking", (a) => a.lookAt(null))],
    ],
  },
  transition("t04-idle-thinking", "T4 idle to thinking", "idle", "thinking"),
  transition("t05-thinking-working", "T5 thinking to working (read)", "thinking", "working", 3000),
  {
    ...transition("t06-working-working", "T6 working: a new step", "working", "working", 2600),
    events: [[CHANGE, (a) => a.setMood("working", { task: "do" })]],
  },
  transition("t07-working-thinking", "T7 working to thinking", "working", "thinking"),
  {
    ...transition(
      "t08-working-idle",
      "T8 working to idle (the answer streams)",
      "working",
      "idle",
      3600,
    ),
    events: [
      [CHANGE, to("idle")],
      [CHANGE + 400, (a) => a.streamed()],
      [CHANGE + 1700, (a) => a.streamed()],
    ],
  },
  {
    ...transition(
      "t09-idle-waiting",
      "T9 a card docks: waiting on you",
      "idle",
      "waiting",
      3000,
      (a) => a.lookAt(DOCK),
    ),
  },
  {
    ...transition(
      "t12-waiting-glad",
      "T12 the move landed: glad, then T13 back to idle",
      "waiting",
      "glad",
      4400,
    ),
    events: [
      [0, (a) => a.lookAt(DOCK)],
      [CHANGE, to("glad", (a) => a.lookAt(null))],
    ],
    // The crouch, takeoff, the top of the hop and its hang, landing, the curl's swing after, back.
    strip: [0, 40, 110, 180, 283, 319, 420, 492, 640, 1100, 2700, 3200],
  },
  {
    ...transition("t14-waiting-idle", "T14 declined: waiting to idle", "waiting", "idle", 2200),
    events: [
      [0, (a) => a.lookAt(DOCK)],
      [CHANGE, to("idle", (a) => a.lookAt(null))],
    ],
  },
  {
    ...transition("t15-working-sorry", "T15 the turn failed: sorry", "working", "sorry", 4200),
    strip: [0, 60, 150, 250, 400, 620, 800, 1000, 1300, 2000, 3000, 3800],
  },
  {
    ...transition("t16-idle-asleep", "T16 dozing off", "idle", "asleep", 6000),
    // Drowsy, the try to stay awake (1650 to 2450), the dip and the catch, then asleep.
    strip: [0, 300, 700, 1200, 1650, 1950, 2450, 2900, 3150, 3600, 4300, 5600],
  },
  {
    ...transition("t17-asleep-idle", "T17 waking up", "asleep", "idle", 2400, undefined, 3000),
    strip: [0, 130, 260, 380, 460, 540, 640, 800, 1000, 1300, 1700, 2000],
  },
  {
    name: "t18-opening",
    label: "T18 the opening: asleep, wakes, thinks gently, then idle",
    start: "asleep",
    warm: 400,
    length: 5200,
    events: [
      [800, (a) => a.wake()],
      [2000, (a) => a.setMood("thinking", { intensity: 0.5 })],
      [4000, (a) => a.setMood("idle", { intensity: 1 })],
    ],
    strip: [-300, 300, 500, 640, 760, 900, 1100, 1500, 2100, 2900, 3800, 4700],
  },
  transition("t19-idle-content", "T19 idle to content (all caught up)", "idle", "content"),
  {
    ...transition(
      "t20-listening-away",
      "T20 a private field: listening to away",
      "listening",
      "away",
      2000,
      (a) => a.lookAt(null),
    ),
    events: [
      [0, (a) => a.lookAt(CARET)],
      [CHANGE, to("away", (a) => a.lookAt(null))],
    ],
  },
  {
    ...transition(
      "t21-away-listening",
      "T21 back from the private field",
      "away",
      "listening",
      2000,
      (a) => a.lookAt(CARET),
    ),
  },
  transition("t22-sorry-idle", "T22 a retry: sorry to idle", "sorry", "idle", 2400),
  {
    name: "hold-commit",
    label: "The hold: leans in, lights up, commit, then landed",
    start: "waiting",
    warm: 2500,
    length: 4800,
    events: [
      [0, (a) => a.lookAt(DOCK)],
      [1200, (a) => (a.release(), a.lookAt(null), a.setMood("working", { task: "do" }))],
      [2200, (a) => a.setMood("glad")],
    ],
    fill: (ms) => (ms < 200 ? 0 : Math.min(1, (ms - 200) / 500)),
    // Empty, a quarter, a half, full, held, let go (sending), landed.
    strip: [-300, 25, 150, 400, 700, 900, 1000, 1300, 2300],
  },
  {
    name: "hold-commit-dark",
    label: "The hold on dark: leans in, lights up, commit, then landed",
    start: "waiting",
    warm: 2500,
    length: 3200,
    events: [
      [0, (a) => a.lookAt(DOCK)],
      [1200, (a) => (a.release(), a.lookAt(null), a.setMood("working", { task: "do" }))],
      [2200, (a) => a.setMood("glad")],
    ],
    fill: (ms) => (ms < 200 ? 0 : Math.min(1, (ms - 200) / 500)),
    // Empty, a quarter, a half, full, held, let go (sending), landed.
    strip: [-300, 25, 150, 400, 700, 900, 1000, 1300, 2300],
    palette: "dark",
  },
  {
    name: "hold-relief",
    label: "The hold let go early: relief, still waiting",
    start: "waiting",
    warm: 2500,
    length: 3200,
    events: [
      [0, (a) => a.lookAt(DOCK)],
      [500, (a) => a.release()],
    ],
    fill: (ms) =>
      ms < 200 ? 0 : ms < 500 ? (ms - 200) / 500 : Math.max(0, 0.6 - (ms - 500) / 400),
  },
  ...(["nod", "hop", "perk", "flinch", "shake", "wink", "lookAround"] as const).map(
    (kind): Clip => ({
      name: `react-${kind}`,
      label: `Reaction: ${kind}`,
      start: "idle",
      warm: 1800,
      length: kind === "lookAround" ? 3000 : 2000,
      events: [[CHANGE, (a) => a.react(kind)]],
    }),
  ),
  {
    name: "react-sigh",
    label: "Reaction: sigh (in sorry)",
    start: "sorry",
    warm: 1500,
    length: 2800,
    events: [[CHANGE, (a) => a.react("sigh")]],
  },
  ...MOODS.map((mood): Clip => ({
    name: `loop-${mood}`,
    label: `Idle loop: ${mood}`,
    start: mood,
    warm: 2000,
    length: 9000,
    events:
      mood === "listening" ? caretWalk() : mood === "waiting" ? [[0, (a) => a.lookAt(DOCK)]] : [],
    strip: [0, 900, 1800, 2700, 3600, 4500, 5400, 6300, 7200, 8100],
  })),
  {
    name: "loop-idle-dark",
    label: "Idle loop, dark",
    start: "idle",
    warm: 2000,
    length: 6000,
    events: [],
    palette: "dark",
  },
];

/** Typing: the caret walks right in bursts, wraps once. */
function caretWalk(): [number, (auni: Character) => void][] {
  const events: [number, (auni: Character) => void][] = [];
  let at = 0;
  for (let n = 0; at < 9000; n++) {
    const line = Math.floor(at / 3000) % 2;
    const across = (at % 3000) / 3000;
    const point = { x: -110 + across * 220, y: 150 + line * 20 };
    events.push([at, (a) => (a.input(), a.lookAt(point))]);
    at += n % 9 === 8 ? 900 : 110 + ((n * 37) % 60);
  }
  return events;
}

// -------------------------------------------------------------------------------- rendering

/** The sizes every clip also shows, in CSS px. */
const SMALL = [48, 24, 16] as const;

interface Cast {
  readonly hero: Character;
  readonly small: Character[];
  readonly all: Character[];
}

function cast(clip: Clip, heroSize: number): Cast {
  const make = (size: number) =>
    new Character({ seed: 7, mood: clip.start, size, ...clip.options });
  const hero = make(heroSize);
  const small = SMALL.map(make);
  return { hero, small, all: [hero, ...small] };
}

function step(aunis: readonly Character[], ms: number): void {
  for (const auni of aunis) auni.advance(ms);
}

async function recordClip(page: Page, clip: Clip): Promise<void> {
  const palette = clip.palette ?? "light";
  const HERO = 240;
  const { hero, small, all } = cast(clip, HERO);
  // Warm up: the mood's loops are running before the recording starts.
  for (let t = 0; t < clip.warm; t += FRAME) step(all, FRAME);
  const frames = mkdtempSync(join(tmpdir(), `auni-${clip.name}-`));
  const W = 720;
  const H = 820;
  const strip = new Map<number, Pose[]>();
  const wanted = (clip.strip ?? [0, 50, 100, 150, 200, 300, 450, 600, 900, 1400]).map(
    (ms) => ms + CHANGE,
  );
  const count = Math.round(clip.length / FRAME);
  const events = [...clip.events].sort((a, b) => a[0] - b[0]);
  const tiny: [string[], string[]] = [[], []];
  let next = 0;
  for (let f = 0; f < count; f++) {
    const ms = f * FRAME;
    while (next < events.length && events[next]![0] <= ms) {
      const run = events[next++]![1];
      for (const auni of all) run(auni);
    }
    if (clip.fill) for (const auni of all) auni.hold(clip.fill(ms), PILL);
    if (f > 0) step(all, FRAME);
    tiny[0].push(at1x(small[1]!.pose(), 24));
    tiny[1].push(at1x(small[2]!.pose(), 16));
    for (const at of wanted)
      if (Math.abs(ms - at) < FRAME / 2 && !strip.has(at))
        strip.set(
          at,
          all.map((auni) => auni.pose()),
        );
    if (!VIDEO) continue;
    const items: Item[] = [
      { kind: "text", text: clip.label, x: 28, y: 44, font: FONT(21), color: INK[palette] },
      {
        kind: "text",
        text: `Auni is ${hero.mood}`,
        x: 28,
        y: 76,
        font: FONT(18, 400),
        color: INK2[palette],
      },
      {
        kind: "text",
        text: `${ms - CHANGE >= 0 ? "+" : ""}${((ms - CHANGE) / 1000).toFixed(3)} s`,
        x: W - 28,
        y: 76,
        font: FONT(18, 400),
        color: INK2[palette],
        align: "right",
      },
    ];
    if (clip.fill) {
      const fill = clip.fill(ms);
      const x = W / 2 + PILL.left * 2;
      const y = 60 + 240 + PILL.top * 2;
      items.push({
        kind: "rect",
        x,
        y,
        w: PILL.width * 2,
        h: PILL.height * 2,
        r: PILL.height,
        color: INK[palette],
      });
      if (fill > 0)
        items.push({
          kind: "rect",
          x,
          y,
          w: Math.max(PILL.height * 2, PILL.width * 2 * fill),
          h: PILL.height * 2,
          r: PILL.height,
          color: "#2E60FE",
        });
    }
    items.push(auniItem(hero.pose(), HERO, 2, W / 2, 60 + 240, palette, "h"));
    items.push({ kind: "rect", x: 20, y: 600, w: W - 40, h: 200, r: 28, color: WASH[palette] });
    const xs = [110, 260, 380];
    small.forEach((auni, i) => {
      const size = SMALL[i]!;
      items.push(auniItem(auni.pose(), size, 2, xs[i]!, 690, palette, `s${i}`));
      items.push({
        kind: "text",
        text: `${size} px`,
        x: xs[i]!,
        y: 780,
        font: FONT(16, 400),
        color: INK2[palette],
        align: "center",
      });
    });
    // The two smallest again at 1x, blown up pixel for pixel.
    [1, 2].forEach((i, n) => {
      const size = SMALL[i]!;
      const x = 520 + n * 110;
      items.push(auniItem(small[i]!.pose(), size, 4, x, 690, palette, `p${i}`, 4));
      items.push({
        kind: "text",
        text: `${size} px at 1x`,
        x,
        y: 780,
        font: FONT(16, 400),
        color: INK2[palette],
        align: "center",
      });
    });
    writeFileSync(
      join(frames, `f${String(f).padStart(5, "0")}.png`),
      await paint(page, { w: W, h: H, bg: PAPER[palette], items }),
    );
  }
  if (VIDEO) encode(frames, join(OUT, `${clip.name}.mp4`));
  rmSync(frames, { recursive: true, force: true });
  for (const [index, size] of [24, 16].entries()) {
    const svgs = tiny[index as 0 | 1];
    for (const { frame, text } of await specks(page, svgs, size * 1.5)) {
      findings.push(`${clip.name}: ${text}`);
      // The frames around it, at 1x blown up, so it can be seen.
      const zoom = 8;
      const box = size * 1.5 * zoom;
      const around = [-3, -2, -1, 0, 1, 2, 3].filter((k) => svgs[frame + k]);
      mkdirSync(join(OUT, "specks"), { recursive: true });
      writeFileSync(
        join(OUT, "specks", `${clip.name}-${size}px-f${frame}.png`),
        await paint(page, {
          w: around.length * (box + 10),
          h: box + 30,
          bg: "#FFFFFF",
          items: around.flatMap((k, i): Item[] => [
            {
              kind: "svg",
              svg: svgs[frame + k]!,
              x: i * (box + 10),
              y: 0,
              w: box,
              h: box,
              pixels: zoom,
            },
            {
              kind: "text",
              text: `f${frame + k}`,
              x: i * (box + 10) + box / 2,
              y: box + 22,
              font: FONT(16, 400),
              color: INK.light,
              align: "center",
            },
          ]),
        }),
      );
    }
  }
  await filmstrip(
    page,
    clip,
    [...strip.entries()].sort((a, b) => a[0] - b[0]),
    palette,
  );
}

async function filmstrip(
  page: Page,
  clip: Clip,
  shots: [number, Pose[]][],
  palette: PaletteName,
): Promise<void> {
  const cell = 170;
  const W = 40 + shots.length * cell;
  const H = 400;
  const items: Item[] = [
    { kind: "text", text: clip.label, x: 24, y: 40, font: FONT(22), color: INK[palette] },
  ];
  shots.forEach(([at, poses], i) => {
    const cx = 20 + cell * i + cell / 2;
    items.push(auniItem(poses[0]!, 120, 1, cx, 160, palette, `f${i}`));
    items.push(auniItem(poses[2]!, 24, 2, cx - 30, 300, palette, `g${i}`));
    items.push(auniItem(poses[3]!, 16, 2, cx + 30, 300, palette, `k${i}`));
    const t = at - CHANGE;
    items.push({
      kind: "text",
      text: `${t >= 0 ? "+" : ""}${t} ms`,
      x: cx,
      y: 370,
      font: FONT(17, 400),
      color: INK2[palette],
      align: "center",
    });
  });
  writeFileSync(
    join(OUT, `${clip.name}.strip.png`),
    await paint(page, { w: W, h: H, bg: PAPER[palette], items }),
  );
}

async function recordTurn(page: Page, variant: Variant): Promise<void> {
  const HERO = 180;
  const palette: PaletteName = "light";
  const make = (size: number) => new Character({ seed: 7, mood: "idle", size });
  const hero = make(HERO);
  const mark = make(20);
  const small = SMALL.map(make);
  const all = [hero, mark, ...small];
  for (let t = 0; t < 2000; t += FRAME) step(all, FRAME);
  const ui: TurnUi = freshUi();
  const frames = mkdtempSync(join(tmpdir(), `auni-turn-${variant}-`));
  const W = 1280;
  const H = 720;
  const count = Math.round(TURN_LENGTH[variant] / FRAME);
  const { pill, composer } = layout(HERO);
  const cx = 340;
  const cy = 250;
  const strip: [number, Pose[]][] = [];
  const marks = [
    0, 1200, 2450, 3200, 4700, 6000, 7700, 9500, 11_700, 13_600, 14_000, 14_350, 15_300, 15_600,
    17_000, 18_200,
  ];
  for (let f = 0; f < count; f++) {
    const ms = f * FRAME;
    playTurn(variant, HERO, all, ui, f === 0 ? -1 : ms - FRAME, ms + 0.001);
    if (f > 0) step(all, FRAME);
    for (const at of marks)
      if (Math.abs(ms - at) < FRAME / 2 && at < TURN_LENGTH[variant])
        strip.push([at + CHANGE, all.map((a) => a.pose())]);
    if (!VIDEO) continue;
    const items: Item[] = [
      {
        kind: "text",
        text: `The reference turn (${variant})`,
        x: 32,
        y: 48,
        font: FONT(24),
        color: INK[palette],
      },
      {
        kind: "text",
        text: `${(ms / 1000).toFixed(2)} s`,
        x: W - 32,
        y: 48,
        font: FONT(24, 400),
        color: INK2[palette],
        align: "right",
      },
      {
        kind: "text",
        text: `Auni is ${hero.mood}`,
        x: 32,
        y: 84,
        font: FONT(20, 400),
        color: INK2[palette],
      },
      {
        kind: "rect",
        x: cx + composer.left * 2,
        y: cy + composer.top * 2,
        w: composer.width * 2,
        h: composer.height * 2,
        r: composer.height,
        color: WASH[palette],
      },
      {
        kind: "text",
        text: ui.typed || "What's your take?",
        x: cx + composer.left * 2 + 32,
        y: cy + composer.top * 2 + composer.height + 8,
        font: FONT(22, 400),
        color: ui.typed ? INK[palette] : INK2[palette],
      },
    ];
    if (ui.card || ui.fill > 0) {
      const x = cx + pill.left * 2;
      const y = cy + pill.top * 2;
      items.push({
        kind: "rect",
        x,
        y,
        w: pill.width * 2,
        h: pill.height * 2,
        r: pill.height,
        color: INK[palette],
      });
      if (ui.fill > 0)
        items.push({
          kind: "rect",
          x,
          y,
          w: Math.max(pill.height * 2, pill.width * 2 * ui.fill),
          h: pill.height * 2,
          r: pill.height,
          color: "#2E60FE",
        });
      items.push({
        kind: "text",
        text: pillWords(ui),
        x: x + pill.width,
        y: y + pill.height + 8,
        font: FONT(22),
        color: PAPER[palette],
        align: "center",
      });
    }
    items.push(auniItem(hero.pose(), HERO, 2, cx, cy, palette, "h"));
    // The chat: the owner's words, then the agent's line with Auni at 20 px beside it.
    const chatX = 800;
    items.push({
      kind: "rect",
      x: chatX - 20,
      y: 120,
      w: 480,
      h: 440,
      r: 32,
      color: WASH[palette],
    });
    if (ui.sent) {
      items.push({
        kind: "rect",
        x: chatX + 90,
        y: 150,
        w: 350,
        h: 80,
        r: 24,
        color: PAPER[palette],
      });
      items.push({
        kind: "text",
        text: "I think the AI buildout has",
        x: chatX + 110,
        y: 184,
        font: FONT(20, 400),
        color: INK[palette],
      });
      items.push({
        kind: "text",
        text: "years to run. Double down?",
        x: chatX + 110,
        y: 212,
        font: FONT(20, 400),
        color: INK[palette],
      });
      items.push(auniItem(mark.pose(), 20, 2, chatX + 30, 280, palette, "m"));
      const words =
        ui.line.length > 30
          ? [
              ui.line.slice(0, ui.line.lastIndexOf(" ", 30)),
              ui.line.slice(ui.line.lastIndexOf(" ", 30) + 1),
            ]
          : [ui.line];
      words.forEach((line, i) =>
        items.push({
          kind: "text",
          text: line,
          x: chatX + 64,
          y: 288 + i * 28,
          font: FONT(20, 400),
          color: INK2[palette],
        }),
      );
    }
    if (ui.done)
      items.push({
        kind: "text",
        text: ui.done,
        x: chatX + 20,
        y: 400,
        font: FONT(20),
        color: INK[palette],
      });
    const xs = [chatX + 40, chatX + 140, chatX + 220];
    small.forEach((auni, i) => {
      const size = SMALL[i]!;
      items.push(auniItem(auni.pose(), size, 2, xs[i]!, 480, palette, `s${i}`));
      items.push({
        kind: "text",
        text: `${size} px`,
        x: xs[i]!,
        y: 545,
        font: FONT(16, 400),
        color: INK2[palette],
        align: "center",
      });
    });
    items.push(auniItem(small[1]!.pose(), 24, 3, chatX + 320, 480, palette, "p24", 3));
    items.push(auniItem(small[2]!.pose(), 16, 3, chatX + 405, 480, palette, "p16", 3));
    items.push({
      kind: "text",
      text: "24 and 16 px at 1x",
      x: chatX + 362,
      y: 545,
      font: FONT(16, 400),
      color: INK2[palette],
      align: "center",
    });
    writeFileSync(
      join(frames, `f${String(f).padStart(5, "0")}.png`),
      await paint(page, { w: W, h: H, bg: PAPER[palette], items }),
    );
  }
  if (VIDEO) encode(frames, join(OUT, `turn-${variant}.mp4`));
  rmSync(frames, { recursive: true, force: true });
  // Its filmstrip: the hero, the 20 px turn mark, and 24 and 16 px.
  const cell = 150;
  const items: Item[] = [
    {
      kind: "text",
      text: `The reference turn (${variant})`,
      x: 24,
      y: 40,
      font: FONT(22),
      color: INK[palette],
    },
  ];
  strip.forEach(([at, poses], i) => {
    const x = 20 + cell * i + cell / 2;
    items.push(auniItem(poses[0]!, 110, 1, x, 150, palette, `f${i}`));
    items.push(auniItem(poses[1]!, 20, 2, x - 40, 280, palette, `m${i}`));
    items.push(auniItem(poses[3]!, 24, 2, x + 8, 280, palette, `g${i}`));
    items.push(auniItem(poses[4]!, 16, 2, x + 50, 280, palette, `k${i}`));
    items.push({
      kind: "text",
      text: `${((at - CHANGE) / 1000).toFixed(1)} s`,
      x,
      y: 350,
      font: FONT(16, 400),
      color: INK2[palette],
      align: "center",
    });
    items.push({
      kind: "text",
      text: moodAt(variant, at - CHANGE),
      x,
      y: 374,
      font: FONT(15, 400),
      color: INK2[palette],
      align: "center",
    });
  });
  writeFileSync(
    join(OUT, `turn-${variant}.strip.png`),
    await paint(page, { w: 40 + strip.length * cell, h: 400, bg: PAPER[palette], items }),
  );
}

/** What the turn is doing at `ms`, for the filmstrip's labels. */
function moodAt(variant: Variant, ms: number): string {
  const steps: [number, string][] =
    variant === "failed"
      ? [
          [0, "listening"],
          [2400, "thinking"],
          [4600, "reading"],
          [7600, "sorry"],
          [12_000, "retry"],
          [13_200, "thinking"],
        ]
      : [
          [0, "listening"],
          [2400, "thinking"],
          [4600, "reading"],
          [7600, "doing"],
          [9400, "answer"],
          [11_600, "waiting"],
          [13_400, "hold"],
          ...(variant === "landed"
            ? ([
                [14_300, "sending"],
                [15_200, "glad"],
                [17_800, "idle"],
              ] as [number, string][])
            : ([
                [13_700, "relief"],
                [15_000, "declined"],
              ] as [number, string][])),
        ];
  return steps.filter(([at]) => at <= ms).at(-1)?.[1] ?? "";
}

async function contactSheet(page: Page): Promise<void> {
  const sizes = [96, 48, 24, 16];
  const cell = 210;
  const W = 150 + MOODS.length * cell;
  const items: Item[] = [];
  const rows: { palette: PaletteName; y: number }[] = [
    { palette: "light", y: 0 },
    { palette: "dark", y: 700 },
  ];
  for (const { palette, y } of rows) {
    items.push({ kind: "rect", x: 0, y, w: W, h: 700, r: 0, color: PAPER[palette] });
    MOODS.forEach((mood, i) => {
      const cx = 150 + cell * i + cell / 2;
      items.push({
        kind: "text",
        text: mood,
        x: cx,
        y: y + 44,
        font: FONT(22),
        color: INK[palette],
        align: "center",
      });
      let top = y + 70;
      for (const size of sizes) {
        const box = size * 2;
        items.push(
          auniItem(
            settledPose(mood, 1, size),
            size,
            2,
            cx,
            top + box / 2,
            palette,
            `${palette}${mood}${size}`,
          ),
        );
        top += box + 26;
      }
      // 24 and 16 again at 1x, blown up 4 times, pixel for pixel.
      items.push(
        auniItem(
          settledPose(mood, 1, 24),
          24,
          4,
          cx - 45,
          top + 48,
          palette,
          `${palette}${mood}p24`,
          4,
        ),
      );
      items.push(
        auniItem(
          settledPose(mood, 1, 16),
          16,
          4,
          cx + 55,
          top + 48,
          palette,
          `${palette}${mood}p16`,
          4,
        ),
      );
    });
    let top = y + 70;
    for (const size of sizes) {
      items.push({
        kind: "text",
        text: `${size} px`,
        x: 24,
        y: top + size + 8,
        font: FONT(20, 400),
        color: INK2[palette],
      });
      top += size * 2 + 26;
    }
    items.push({
      kind: "text",
      text: "1x, x4",
      x: 24,
      y: top + 56,
      font: FONT(20, 400),
      color: INK2[palette],
    });
  }
  writeFileSync(
    join(OUT, "stills.png"),
    await paint(page, { w: W, h: 1400, bg: "#FFFFFF", items }),
  );
  // No two moods may share a cell at 1x: how many pixels the closest two differ in.
  for (const size of [24, 16]) {
    const cells = await page.evaluate<number[][]>(
      `window.cells(${JSON.stringify(MOODS.map((mood) => at1x(settledPose(mood, 1, size), size, 0)))}, ${size})`,
    );
    let closest = { a: "", b: "", pixels: Infinity };
    for (let i = 0; i < MOODS.length; i++)
      for (let j = i + 1; j < MOODS.length; j++) {
        let pixels = 0;
        for (let k = 0; k < cells[i]!.length; k += 4) {
          const delta =
            Math.abs(cells[i]![k]! - cells[j]![k]!) +
            Math.abs(cells[i]![k + 1]! - cells[j]![k + 1]!) +
            Math.abs(cells[i]![k + 2]! - cells[j]![k + 2]!);
          if (delta > 48) pixels += 1;
        }
        if (pixels < closest.pixels) closest = { a: MOODS[i]!, b: MOODS[j]!, pixels };
      }
    findings.push(
      `${size} px at 1x: the closest two moods, ${closest.a} and ${closest.b}, differ in ${closest.pixels} pixels`,
    );
  }
}

/**
 * Thirty seconds of idle breathing for three seeds: the crown's height over time, at 96 px. No
 * beat to count: breaths of different lengths and shapes, and a still moment now and then.
 */
async function breathChart(page: Page): Promise<void> {
  const W = 1400;
  const row = 150;
  const seconds = 30;
  const lines: string[] = [];
  [7, 8, 9].forEach((seed, index) => {
    const auni = new Character({ seed, mood: "idle", size: 96 });
    for (let t = 0; t < 2000; t += FRAME) auni.advance(FRAME);
    const ys: number[] = [];
    for (let t = 0; t < seconds * 1000; t += FRAME) {
      auni.advance(FRAME);
      ys.push(landmarks(auni.pose(), 96).top[1]);
    }
    const mid = ys.reduce((sum, y) => sum + y, 0) / ys.length;
    const top = 60 + index * row + row / 2;
    // Units to chart px: 1 px at 96 (5 units) is 20 px here.
    const points = ys
      .map(
        (y, i) =>
          `${((i / ys.length) * (W - 120) + 100).toFixed(1)},${(top + (y - mid) * 4).toFixed(1)}`,
      )
      .join(" ");
    lines.push(
      `<text x="20" y="${top + 5}" font-family="sans-serif" font-size="16" fill="#555">seed ${seed}</text>`,
      `<line x1="100" x2="${W - 20}" y1="${top}" y2="${top}" stroke="#ddd"/>`,
      `<polyline points="${points}" fill="none" stroke="#2E60FE" stroke-width="2"/>`,
    );
  });
  for (let s = 0; s <= seconds; s += 5) {
    const x = (s / seconds) * (W - 120) + 100;
    lines.push(
      `<text x="${x}" y="${60 + 3 * row + 10}" font-family="sans-serif" font-size="14" fill="#888" text-anchor="middle">${s} s</text>`,
    );
  }
  const H = 60 + 3 * row + 30;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${lines.join("")}</svg>`;
  writeFileSync(
    join(OUT, "breath.png"),
    await paint(page, {
      w: W,
      h: H,
      bg: "#FFFFFF",
      items: [
        {
          kind: "text",
          text: "Idle breathing, 30 s, three seeds: the crown's height at 96 px (20 chart px = 1 px)",
          x: 20,
          y: 34,
          font: FONT(20),
          color: INK.light,
        },
        { kind: "svg", svg, x: 0, y: 0, w: W, h: H },
      ],
    }),
  );
}

// ------------------------------------------------------------------------------------- run

const browser = await launch();
try {
  const painter = join(mkdtempSync(join(tmpdir(), "auni-painter-")), "painter.html");
  writeFileSync(painter, PAINTER);
  await browser.page.open(`file://${painter}`);
  const want = (name: string) => !FILTER || FILTER.test(name);
  if (want("stills")) {
    await contactSheet(browser.page);
    console.log("stills.png");
  }
  if (want("breath")) {
    await breathChart(browser.page);
    console.log("breath.png");
  }
  for (const clip of CLIPS) {
    if (!want(clip.name)) continue;
    const started = Date.now();
    await recordClip(browser.page, clip);
    console.log(`${clip.name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  }
  for (const variant of ["landed", "relief", "failed"] as const) {
    if (!want(`turn-${variant}`)) continue;
    await recordTurn(browser.page, variant);
    console.log(`turn-${variant}`);
  }
  const specked = findings.filter((line) => line.includes("dot at"));
  const report = [
    ...findings.filter((line) => !line.includes("dot at")),
    specked.length === 0
      ? "Specks at 24 and 16 px, every clip, frame by frame at 1x: none"
      : `Specks at 24 and 16 px (${specked.length}):`,
    ...specked,
  ];
  writeFileSync(join(OUT, "checks.txt"), `${report.join("\n")}\n`);
  console.log(report.join("\n"));
} finally {
  await browser.close();
}
