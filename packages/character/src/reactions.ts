import type { Act, Character, Offsets, OffsetKey, Playing } from "./character.ts";
import type { GazeWant } from "./gaze.ts";
import { curve, inOutSine, inQuad, outBack, outCubic, outQuad, type Key } from "./math.ts";

/** The one-off reactions a director can ask for (the motion bible, section 7). */
export type Reaction = "nod" | "hop" | "perk" | "flinch" | "shake" | "sigh" | "wink" | "lookAround";

type Beat = readonly [number, (auni: Character, self: Playing) => void];

/** An act: a name, how long it lasts, its offsets over time, and its beats. */
export function act(
  kind: string,
  length: number,
  pose: (t: number, into: Offsets) => void,
  more: {
    body?: boolean;
    eyes?: boolean;
    beats?: readonly Beat[];
    gaze?: (t: number) => GazeWant | null;
  } = {},
): Act {
  return {
    kind,
    length,
    body: more.body ?? false,
    eyes: more.eyes,
    pose,
    beats: more.beats,
    gaze: more.gaze,
  };
}

/** A beat that hands these offsets to their springs, which carry them home. */
const letGo =
  (...keys: OffsetKey[]): Beat[1] =>
  (auni, self) =>
    auni.letGo(self, keys);

const k = (keys: readonly Key[]) => (t: number) => curve(keys, t);

/** A reaction at power `p` (0..1): offsets scale with it, timings don't. */
export function reaction(kind: Reaction, p: number, auni: Character): Act | null {
  const detail = auni.detail;
  switch (kind) {
    case "nod": {
      // The head lifts first, dips, and is let go: the springs give the small rise past rest.
      const faceY = k([
        [0, 0],
        [60, -2, outQuad],
        [190, 8, inOutSine],
      ]);
      const dip = k([
        [90, 0],
        [190, 1, inOutSine],
      ]);
      const brows = k([
        [60, 0],
        [190, 2, inOutSine],
      ]);
      const lids = k([
        [60, 0],
        [190, 0.12, inOutSine],
        [330, 0, inOutSine],
      ]);
      return act(
        "nod",
        460,
        (t, o) => {
          // The face's travel grows at small sizes, as the gaze's does: "it heard you" shows at 24 px.
          o.faceY = p * faceY(t) * detail.gesture;
          o.bodyY = p * 2.5 * dip(t);
          o.squash = p * 0.012 * dip(t) * detail.squashKicks;
          o.browY = p * brows(t);
          o.close = p * lids(t);
        },
        { body: true, beats: [[190, letGo("faceY", "bodyY", "squash", "browY")]] },
      );
    }
    case "hop":
      return hop(p, auni);
    case "perk": {
      const squash = k([
        [0, 0],
        [80, 0.012, outQuad],
        [200, -0.035, outCubic],
        [260, -0.035],
      ]);
      const rise = k([
        [80, 0],
        [200, 1, outCubic],
        [260, 1],
        [700, 0, inOutSine],
      ]);
      const brows = k([
        [120, 0],
        [240, 1, outCubic],
        [400, 1],
        [700, 0, inOutSine],
      ]);
      const glow = k([
        [80, 0],
        [200, 0.15, outQuad],
        [680, 0.15],
        [1000, 0, inOutSine],
      ]);
      return act(
        "perk",
        1000,
        (t, o) => {
          o.squash = p * squash(t) * detail.squashKicks;
          o.bodyY = -7 * p * rise(t) * detail.hop;
          o.size = 0.08 * p * rise(t);
          o.browY = -6 * p * brows(t);
          o.glow = p * glow(t);
        },
        // The squash is let go at the top, so it wobbles once as it comes home.
        { body: true, beats: [[260, letGo("squash")]] },
      );
    }
    case "flinch": {
      // A wince: the eyes squeezed shut in tight lines (never a lid half down, which read as a
      // smirk under a slanted brow), the brows' inner ends pulled up, the body cringing. Let go
      // at 110 ms so the body catches itself before it gives way (T15); the eyes open on `face`.
      const snap = k([
        [0, 0],
        [60, 1, outQuad],
        [110, 1],
      ]);
      const lids = k([
        [0, 0],
        [60, 1, outQuad],
        [150, 1],
        [370, 0, outCubic],
      ]);
      const squeeze = k([
        [0, 0],
        [60, 1, outQuad],
        [150, 1],
        [300, 0, inOutSine],
      ]);
      const thick = k([
        [0, 0],
        [60, 0.1, outQuad],
        [150, 0.1],
        [370, 0, inOutSine],
      ]);
      return act(
        "flinch",
        450,
        (t, o) => {
          const s = snap(t) * p;
          o.squash = 0.04 * s * detail.squashKicks;
          o.bodyY = 3 * s;
          o.bodyX = -4 * s;
          o.lean = -2 * s;
          o.browInner = -6 * s;
          o.close = p * lids(t);
          o.sag = -4.5 * p * squeeze(t);
          o.browThick = p * thick(t);
        },
        {
          body: true,
          eyes: true,
          beats: [
            [0, (a) => a.kickCurl(5 * p)],
            [110, letGo("squash", "bodyY", "bodyX", "lean", "browInner")],
          ],
        },
      );
    }
    case "shake": {
      const reach = 6 * p * detail.gesture;
      const wave = (t: number) =>
        t <= 0 || t >= 600 ? 0 : reach * Math.exp(-t / 220) * Math.sin((2 * Math.PI * t) / 300);
      return act(
        "shake",
        640,
        (t, o) => {
          o.faceX = wave(t);
          // The whole body takes its share: at 20 px a face's swing alone is under a pixel.
          o.bodyX = detail.shakeBody * wave(t - 30);
          o.lean = 0.2 * wave(t - 30);
        },
        { body: true },
      );
    }
    case "sigh": {
      const breath = k([
        [0, 0],
        [700, -1, inOutSine],
        [760, -1],
        [1500, 1, outQuad],
      ]);
      const lids = k([
        [0, 0],
        [700, -0.05, inOutSine],
        [760, -0.05],
        [1500, 0.15, outQuad],
        [2100, 0, inOutSine],
      ]);
      const inner = k([
        [0, 0],
        [700, -2, inOutSine],
        [760, -2],
        [1500, 0, outQuad],
      ]);
      const droop = k([
        [880, 0],
        [1620, 6, outQuad],
        [2220, 0, inOutSine],
      ]);
      const glow = k([
        [760, 0],
        [1500, -0.1, outQuad],
        [2100, 0, inOutSine],
      ]);
      return act(
        "sigh",
        2240,
        (t, o) => {
          const b = breath(t);
          // In: taller and lifted; out: down past the mood, let go at the bottom.
          o.squash = p * (b < 0 ? 0.025 * b : 0.03 * b);
          o.bodyY = p * 3 * b;
          o.close = p * lids(t);
          o.browInner = p * inner(t);
          o.curl = p * droop(t);
          o.glow = p * glow(t);
        },
        { body: true, beats: [[1500, letGo("squash", "bodyY")]] },
      );
    }
    case "wink": {
      const shut = k([
        [0, 0],
        [90, 1, inQuad],
        [660, 1],
        [800, 0, outCubic],
      ]);
      const smile = k([
        [90, 0],
        [150, 1, outBack(1.3)],
        [530, 1],
        [660, 0, inOutSine],
      ]);
      const bell = k([
        [0, 0],
        [150, 1, outQuad],
        [530, 1],
        [800, 0, inOutSine],
      ]);
      return act(
        "wink",
        820,
        (t, o) => {
          const b = bell(t) * p;
          o.closeR = shut(t);
          o.smileR = smile(t);
          o.squintL = 0.15 * b;
          o.smileL = 0;
          o.roll = 4 * b;
          o.lean = 1.5 * b;
          o.browY = -5 * b;
          o.blush = 0.2 * b;
        },
        { eyes: true, beats: [[0, (a) => a.kickCurl(-4 * p)]] },
      );
    }
    case "lookAround": {
      const head = k([
        [40, 0],
        [300, -14, outCubic],
        [560, -14],
        [820, 14, inOutSine],
        [1160, 14],
        [1420, 0, outCubic],
      ]);
      const lean = k([
        [40, 0],
        [300, -2, outCubic],
        [560, -2],
        [820, 2, inOutSine],
        [1160, 2],
        [1500, 3, inOutSine],
        [2100, 3],
        [2500, 0, inOutSine],
      ]);
      const brow = k([
        [1240, 0],
        [1400, -4, outQuad],
        [2100, -4],
        [2500, 0, inOutSine],
      ]);
      return act(
        "lookAround",
        2500,
        (t, o) => {
          o.faceX = head(t) * detail.gesture;
          o.lean = lean(t);
          o.browY = brow(t);
        },
        {
          body: true,
          beats: [[1120, (a) => a.habits.blink()]],
          gaze: (t) =>
            t < 520
              ? { to: [-0.85, 0], how: "jump" }
              : t < 1240
                ? { to: [0.85, 0], how: "jump" }
                : t < 2300
                  ? { to: [0, 0], how: "jump" }
                  : null,
        },
      );
    }
  }
}

/**
 * The hop: a crouch, a ballistic arc with a moment's hang at the top, and a landing that
 * wobbles. 45 units high at full power (9 px at 96, so it reads as a jump, not a stretch); its
 * height grows with power, its airtime with the root of it (the bible, 7.2).
 */
function hop(p: number, auni: Character): Act {
  const detail = auni.detail;
  const scale = p * detail.hop;
  const gravity = 3000;
  const height = 45 * scale;
  const v = Math.sqrt(2 * gravity * height);
  const rise = (v / gravity) * 1000;
  const hang = 36 * Math.sqrt(scale);
  const apex = 110 + rise;
  const land = apex + hang + rise;
  const kicks = detail.squashKicks;
  const squash = k([
    [0, 0],
    [110, 0.06 * p, outQuad],
    [160, -0.07 * p, outQuad],
    [apex, -0.02 * p, inOutSine],
    [apex + hang, -0.02 * p],
    [land, -0.03 * p],
    [land + 40, 0.07 * p, outQuad],
  ]);
  const crouch = k([
    [0, 0],
    [110, 3 * p, outQuad],
  ]);
  // The crouch squeezes the eyes from below, the cheeks coming up: joy about to happen. (An upper
  // lid coming down here read as suspicion just before it.)
  const smiling = auni.smile.goal > 0;
  const cheeks = k([
    [0, 0],
    [110, 0.6, outQuad],
    [260, 0, inOutSine],
  ]);
  /** Units above the crouch at `ms` into the flight. */
  const flight = (ms: number) => {
    const s = Math.min(ms, rise) / 1000;
    const up = v * s - (gravity / 2) * s * s;
    if (ms <= rise + hang) return up;
    const fall = (ms - rise - hang) / 1000;
    return height - (gravity / 2) * fall * fall;
  };
  return act(
    "hop",
    land + 700,
    (t, o) => {
      o.squash = squash(t) * kicks;
      o.bodyY = t < 110 ? crouch(t) : 3 * p - flight(Math.min(t, land) - 110);
      o.fall = t > 110 && t < land ? gravity : 0;
      if (!smiling) o.squint = p * cheeks(t);
    },
    {
      body: true,
      beats: [
        [land, letGo("bodyY")],
        [land + 40, letGo("squash")],
      ],
    },
  );
}

/** Released at full: a "yes" blink and a small nod, then back up (the bible, 7.9). */
export function commit(): Act {
  const nod = k([
    [0, 0],
    [80, 1, outQuad],
    [160, 1],
  ]);
  return act(
    "commit",
    180,
    (t, o) => {
      o.squash = 0.02 * nod(t);
      o.faceY = 3 * nod(t);
    },
    {
      body: true,
      eyes: true,
      beats: [
        [0, (a) => a.habits.blink({ close: 60, closed: 20, open: 80 })],
        [160, letGo("squash", "faceY")],
      ],
    },
  );
}

/** Let go early: a blink and an out-breath; the card still waits (the bible, 8.4). */
export function relief(): Act {
  const out = k([
    [120, 0],
    [270, 0.015, outQuad],
    [620, 0, inOutSine],
  ]);
  return act("relief", 640, (t, o) => (o.squash = out(t)), {
    body: true,
    beats: [[80, (a) => a.habits.blink()]],
  });
}

/** The pill is full: the light pulses once. */
export function glowPulse(): Act {
  const pulse = k([
    [0, 0],
    [110, 0.08, outQuad],
    [220, 0, inQuad],
  ]);
  return act("glowPulse", 220, (t, o) => (o.glow = pulse(t)));
}

/** A transition's lead-in: the body moves a fifth of its change the other way first. */
export function anticipation(
  length: number,
  change: { readonly squash: number; readonly bodyY: number; readonly lean: number },
): Act {
  const lead = k([
    [0, 0],
    [length, 1, outQuad],
  ]);
  return act(
    "anticipation",
    length + 1,
    (t, o) => {
      const a = lead(t);
      o.squash = -0.2 * change.squash * a;
      o.bodyY = -0.2 * change.bodyY * a;
      o.lean = -0.2 * change.lean * a;
    },
    { beats: [[length, letGo("squash", "bodyY", "lean")]] },
  );
}
