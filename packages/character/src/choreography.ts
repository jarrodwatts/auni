import type { Character } from "./character.ts";
import { curve, inOutSine, inQuad, outCubic, outQuad, type Key } from "./math.ts";
import type { Mood } from "./moods.ts";
import { act, anticipation } from "./reactions.ts";

/**
 * How Auni goes from one mood to another (the motion bible, section 6). A mood change never
 * swaps: each part moves to the new pose at its own time. In a mood change the body leads, the
 * curl lags and overshoots, and the eyes and brow come a beat later; when Auni is paying
 * attention (listening), the eyes lead instead.
 *
 * Times are ms from the change. `again` is the same mood asked for once more: a new step while
 * working, a second card while waiting.
 */
export function choreograph(auni: Character, from: Mood, to: Mood, again: boolean): void {
  if (again) return encore(auni, to);
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const brow = auni.browRDraw;
  const now = auni.now;

  // The marks of the mood being left, and its second brow, go first, whatever comes next.
  const leaving = auni.poseOf(from).marks;
  if (leaving && leaving !== auni.poseOf(to).marks) auni.marksOff(leaving, now);
  if (auni.poseOf(to).browRDraw === 0 && brow.goal > 0) brow.schedule(now, 0, 180, inQuad);

  const key = `${from}>${to}`;
  if (from === "asleep") return wake(auni, to);
  if (to === "asleep") return doze(auni);
  if (to === "glad") return glad(auni);
  if (to === "sorry") return sorry(auni);
  if (to === "waiting") return waiting(auni, from);
  if (to === "away") return away(auni);

  switch (key) {
    case "idle>listening":
    case "content>listening": {
      // T1: attention, so the eyes lead, then the brow, the face, and the body rises.
      auni.toLight(to);
      auni.toGaze(to, "jump");
      at(40, () => auni.toBrow(to));
      at(60, () => auni.toEyes(to));
      at(80, () => (auni.toBody(to), auni.toCurl(to)));
      at(600, () => auni.habits.start(to, auni.now));
      return;
    }
    case "listening>idle": {
      // T2: back to rest, the brow last.
      auni.toLight(to);
      auni.toGaze(to, "jump");
      at(60, () => auni.toEyes(to));
      at(100, () => (auni.toBody(to), auni.toCurl(to)));
      at(140, () => auni.toBrow(to));
      at(600, () => auni.habits.start(to, auni.now));
      return;
    }
    case "listening>thinking": {
      // T3: a nod (it heard you), then the eyes drift up to think.
      auni.react("nod", 0.6);
      auni.toLight(to);
      at(300, () => (auni.toEyes(to), auni.toGaze(to, "drift", 420)));
      at(360, () => auni.toBrow(to));
      at(380, () => (auni.toBody(to), auni.toCurl(to)));
      at(1100, () => auni.habits.start(to, auni.now));
      return;
    }
    case "idle>thinking":
    case "content>thinking": {
      // T4: a blink, and the eyes open already looking up and away.
      auni.habits.blink();
      auni.toLight(to);
      at(60, () => (auni.toGaze(to, "jump"), auni.toEyes(to)));
      at(90, () => (auni.toBody(to), auni.toCurl(to)));
      at(120, () => auni.toBrow(to));
      at(700, () => auni.habits.start(to, auni.now));
      return;
    }
    case "thinking>working": {
      // T5: "got it": a small squash, eyes down to the first line, the brow sets, the curl flicks.
      auni.toLight(to);
      auni.play(
        act(
          "gotIt",
          71,
          (t, o) =>
            (o.squash =
              0.01 *
              curve(
                [
                  [0, 0],
                  [70, 1, outQuad],
                ],
                t,
              )),
          {
            beats: [[70, (c, self) => c.letGo(self, ["squash"])]],
          },
        ),
      );
      at(60, () => auni.toGaze(to, "jump"));
      at(70, () => (auni.toBody(to), auni.toCurl(to), auni.kickCurl(-5)));
      at(120, () => auni.toBrow(to));
      at(150, () => auni.toEyes(to));
      at(400, () => auni.habits.start(to, auni.now));
      return;
    }
    case "working>thinking":
      // T7: the default, the eyes drifting up rather than jumping.
      return standard(auni, from, to, { gaze: "drift" });
    case "working>idle": {
      // T8: the answer: eyes to the owner, the brow eases, an exhale.
      auni.toLight(to);
      auni.toGaze(to, "jump");
      at(40, () => auni.toEyes(to));
      at(70, () => auni.toBrow(to));
      at(110, () => {
        auni.toBody(to);
        auni.toCurl(to);
        auni.play(
          act(
            "exhale",
            151,
            (t, o) =>
              (o.squash =
                0.01 *
                curve(
                  [
                    [0, 0],
                    [70, 1, outQuad],
                    [150, 1],
                  ],
                  t,
                )),
            {
              beats: [[150, (c, self) => c.letGo(self, ["squash"])]],
            },
          ),
        );
      });
      at(600, () => auni.habits.start(to, auni.now));
      return;
    }
    case "glad>idle":
    case "glad>content": {
      // T13: the happy arcs close, the face turns back, the brow grows back out of its point.
      auni.toLight(to);
      auni.routeTo(0, auni.now);
      at(60, () => {
        auni.groups.eyes = to;
        auni.toGaze(to);
      });
      at(80, () => (auni.toBody(to), auni.toCurl(to)));
      at(160, () => auni.toBrow(to, 220));
      at(700, () => auni.habits.start(to, auni.now));
      return;
    }
    case "sorry>idle":
    case "sorry>thinking":
    case "sorry>listening": {
      // T22: the second brow goes, eyes up to the owner, and the body recovers with a stretch.
      auni.toLight(to);
      auni.toGaze(to, "jump");
      at(60, () => (auni.toBrow(to), auni.toEyes(to)));
      at(100, () => {
        auni.toBody(to);
        auni.toCurl(to);
        auni.play(
          act(
            "recover",
            301,
            (t, o) =>
              (o.squash =
                -0.012 *
                curve(
                  [
                    [0, 0],
                    [100, 1, outQuad],
                    [300, 1],
                  ],
                  t,
                )),
            {
              beats: [[300, (c, self) => c.letGo(self, ["squash"])]],
            },
          ),
        );
      });
      at(600, () => auni.habits.start(to, auni.now));
      return;
    }
    case "away>listening":
    case "away>idle": {
      // T21: the face comes back first; the eyes open only once it has.
      auni.toLight(to);
      auni.groups.eyes = to;
      auni.drive(auni.s.open, [
        [0, 0],
        [250, 0],
        [430, auni.poseOf(to).open, outCubic],
      ]);
      const shut = auni.poseOf(from).sag;
      auni.drive(auni.s.sag, [
        [0, shut],
        [250, shut],
        [430, auni.poseOf(to).sag, outCubic],
      ]);
      at(60, () => (auni.toBody(to), auni.toCurl(to)));
      at(200, () => auni.toBrow(to));
      at(250, () => auni.toGaze(to, "jump"));
      at(700, () => auni.habits.start(to, auni.now));
      return;
    }
    case "idle>content":
      // T19: the default, with a slow blink.
      standard(auni, from, to, {});
      at(150, () => auni.habits.blink({ close: 110, closed: 90, open: 220 }));
      return;
    default:
      return standard(auni, from, to, {});
  }
}

/** The default transition (6.1): light, anticipation, body, eyes, brow, marks, loops. */
function standard(auni: Character, from: Mood, to: Mood, { gaze }: { gaze?: "drift" }): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const before = auni.poseOf(from);
  const after = auni.poseOf(to);
  const change = {
    squash: after.squash - before.squash,
    bodyY: after.bodyY - before.bodyY,
    lean: after.lean - before.lean,
  };
  const big =
    Math.abs(change.squash) >= 0.015 || Math.abs(change.bodyY) >= 4 || Math.abs(change.lean) >= 2.5;
  const lead = big ? 90 : 0;
  auni.toLight(to);
  if (big) auni.play(anticipation(lead, change));
  at(lead, () => (auni.toBody(to), auni.toCurl(to)));
  at(lead + 60, () => {
    auni.toEyes(to);
    if (gaze === "drift") auni.toGaze(to, "drift", 420);
    else auni.toGaze(to);
  });
  at(lead + 110, () => {
    auni.toBrow(to);
    if (after.browRDraw > 0) auni.browRDraw.schedule(auni.now, 1, 200, outCubic);
  });
  if (after.marks) at(lead + 150, () => auni.marksOn(after.marks!, auni.now));
  at(lead + 510, () => auni.habits.start(to, auni.now));
}

/** The same mood again: a new working step ticks; a second card perks and re-pings. */
function encore(auni: Character, mood: Mood): void {
  if (mood === "working") {
    // T6: a tick of the head, and reading starts again at the top.
    auni.react("nod", 0.35);
    auni.want("script", null);
    if (auni.rng.chance(0.5)) auni.habits.blinkSoon();
    auni.habits.start("working", auni.now);
  } else if (mood === "waiting") {
    auni.react("perk", 0.6);
    auni.reping("attention", auni.now);
  }
}

/** T9: a card docks. The perk is built in: a dip, then up with a kick, eyes wide, marks on. */
function waiting(auni: Character, from: Mood): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const to: Mood = "waiting";
  auni.toLight(to);
  const dip = (t: number) =>
    curve(
      [
        [0, 0],
        [100, 1, outQuad],
      ],
      t,
    );
  auni.play(
    act(
      "dock",
      101,
      (t, o) => {
        o.squash = 0.02 * dip(t) * auni.detail.squashKicks;
        o.bodyY = 3 * dip(t);
      },
      { beats: [[100, (c, self) => c.letGo(self, ["squash", "bodyY"])]] },
    ),
  );
  at(60, () => auni.toGaze(to, "jump"));
  at(100, () => {
    auni.toBody(to);
    auni.toCurl(to);
    auni.s.squash.velocity -= 0.6 * auni.detail.squashKicks;
    auni.s.bodyY.velocity -= 120 * auni.detail.hop;
  });
  at(140, () => {
    auni.toEyes(to);
    auni.s.sizeL.velocity += 2.2;
    auni.s.sizeR.velocity += 2.2;
  });
  at(160, () => auni.toBrow(to));
  at(220, () => auni.marksOn("attention", auni.now));
  at(from === "glad" ? 900 : 700, () => auni.habits.start(to, auni.now));
}

/** T12: the move really landed. The hop, eyes through shut into happy arcs, the brow leaves. */
function glad(auni: Character): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const to: Mood = "glad";
  auni.toLight(to);
  auni.react("hop", 1);
  // The eyes close into the arcs from t40, or at once if a blink already has them on the way.
  if (auni.poseOf(to).smile > 0) {
    if (auni.habits.blinkOpen(auni.now) < 1) auni.routeTo(1, auni.now);
    else at(40, () => auni.routeTo(1, auni.now));
  }
  at(80, () => auni.toBrow(to, 200));
  at(110, () => {
    auni.groups.eyes = to;
    auni.toBody(to);
    auni.toGaze(to);
  });
  // The curl keeps its perk up through the takeoff and lets it go past the top of the hop.
  at(300, () => auni.toCurl(to));
  at(260, () => auni.marksOn("joy", auni.now));
  at(1000, () => (auni.glowCap = 0.2));
  at(1400, () => auni.marksOff("joy", auni.now));
  at(1000, () => auni.habits.start(to, auni.now));
  // A moment, not a mood to stay in: after it settles, back to idle by itself.
  at(2600, () => auni.setMood("idle"));
}

/**
 * T15: the turn failed. A wince; the body catches itself, then gives way (the crown sinks 3% of
 * its height from 170 to about 400 ms, the foot planted); once it has, the curl's tip falls;
 * both brows, eyes down, one small shake. Three beats: the wince, the body, the curl.
 */
function sorry(auni: Character): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const to: Mood = "sorry";
  auni.toLight(to);
  auni.react("flinch", 1);
  at(170, () => auni.toBody(to));
  at(180, () => auni.toBrow(to));
  // The second brow draws on from its inner end over a tenth of a second and more, seen growing.
  at(200, () => auni.browRDraw.schedule(auni.now, 1, 240, outQuad));
  at(220, () => auni.toGaze(to, "drift", 380));
  at(250, () => auni.toEyes(to));
  // The curl goes limp a beat behind the crown: its tip falls, quickly at first under its own
  // weight, then hangs soft and hooked about the notch, landing after the crown has stopped.
  at(320, () => {
    auni.toCurl(to);
    auni.curlFall.snap(3);
    auni.curlFall.schedule(auni.now + 140, 1, 420, inOutSine);
  });
  at(620, () => auni.react("shake", 0.7));
  at(1300, () => auni.habits.start(to, auni.now));
}

/** T20: focus went into a private field. The eyes shut before the face turns away. */
function away(auni: Character): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const to: Mood = "away";
  auni.toLight(to);
  auni.drive(auni.s.open, [
    [0, NaN],
    [90, 0, inQuad],
  ]);
  auni.drive(auni.s.sag, [
    [0, NaN],
    [90, auni.poseOf(to).sag, inQuad],
  ]);
  at(40, () => (auni.toEyes(to), auni.toGaze(to)));
  at(60, () => (auni.toBody(to), auni.toCurl(to)));
  at(100, () => auni.toBrow(to));
  at(600, () => auni.habits.start(to, auni.now));
}

/**
 * T16: dozing off, about 5 s: drowsy; nodding off, with one try to stay awake (the lids come
 * back up, the brow with them, and lose) before the head dips and catches itself; then asleep.
 */
function doze(auni: Character): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const to: Mood = "asleep";
  const { s } = auni;
  auni.drive(s.open, [
    [0, NaN],
    [1200, 0.55, inOutSine],
    [1650, 0.55],
    [1900, 0.86, outQuad],
    [2050, 0.86],
    [2450, 0.5, inOutSine],
    [2600, 0.5],
    [2900, 0.38, inOutSine],
    [3150, 0.65, outQuad],
    [3600, 0.65],
    [4300, 0, inOutSine],
  ]);
  at(1650, () =>
    auni.play(
      act(
        "stayAwake",
        800,
        (t, o) =>
          (o.browY =
            -3 *
            curve(
              [
                [0, 0],
                [250, 1, outQuad],
                [400, 1],
                [800, 0, inOutSine],
              ],
              t,
            )),
      ),
    ),
  );
  auni.drive(s.sag, [
    [0, NaN],
    [3600, 4],
    [4300, 8, inOutSine],
  ]);
  at(300, () => auni.habits.blink({ close: 220, closed: 300, open: 400 }));
  at(400, () => auni.toBrow(to, 600));
  at(1200, () => {
    auni.toBody(to);
    auni.groups.eyes = to;
    auni.drive(s.squash, [
      [0, NaN],
      [1400, 0.03, inOutSine],
    ]);
  });
  at(2600, () =>
    auni.play(
      act(
        "dip",
        950,
        (t, o) =>
          (o.faceY = curve(
            [
              [0, 0],
              [300, 4, inOutSine],
              [550, 2, outQuad],
              [950, 2],
            ],
            t,
          )),
        {
          beats: [[949, (c, self) => c.letGo(self, ["faceY"])]],
        },
      ),
    ),
  );
  at(3600, () => {
    auni.toCurl(to);
    auni.toLight(to);
    auni.toGaze(to);
    auni.habits.start(to, auni.now);
  });
}

/**
 * T17: waking, about 1400 ms: a slow stir, the lids flutter open (the left a frame ahead of the
 * right) looking low, it pops up with the curl a beat behind springing past rest, then looks up
 * at the owner and holds there; a blink soon after, as eyes just open do.
 */
function wake(auni: Character, to: Mood): void {
  const at = (ms: number, run: () => void) => auni.cue(ms, run);
  const { s } = auni;
  const target = auni.poseOf(to);
  auni.habits.slump.schedule(auni.now, 0, 420, inOutSine);
  auni.kickCurl(-4);
  auni.play(
    act(
      "stir",
      481,
      (t, o) =>
        (o.squash =
          -0.02 *
          curve(
            [
              [0, 0],
              [380, 1, inOutSine],
              [480, 1],
            ],
            t,
          )),
    ),
  );
  const lids: Key[] = [
    [0, NaN],
    [420, 0],
    [550, 0.4 * target.open, outQuad],
    [640, 0.2 * target.open, inQuad],
    [800, target.open, outCubic],
  ];
  auni.drive(s.open, lids);
  // The right eye a frame behind the left: its lids where the left's were 20 ms ago.
  const left = (t: number) => curve([[420, 0], ...lids.slice(2)], t);
  auni.play(
    act("lidsLag", 841, (t, o) => {
      const now = left(t);
      o.closeR = now > 0.02 ? 1 - left(t - 20) / now : 0;
    }),
  );
  auni.drive(s.sag, [
    [0, NaN],
    [420, 8],
    [800, target.sag, outCubic],
  ]);
  // The eyes open looking low, where a head that was asleep has them.
  at(400, () => auni.want("rest", { to: [-0.1, 0.45], how: "jump" }));
  at(460, () => {
    auni.groups.eyes = to;
    auni.toLight(to);
  });
  at(560, () => {
    auni.toBody(to);
    auni.drive(s.squash, [
      [0, NaN],
      [160, -0.03, outCubic],
    ]);
  });
  // The curl a beat behind the body: it springs up from its sleepy hook, past rest, and back.
  at(660, () => {
    auni.toCurl(to);
    auni.kickCurl(-6);
  });
  at(820, () => {
    const pointer = auni.pointerAt;
    auni.want(
      "rest",
      pointer ? { to: pointer.gaze, how: "jump" } : { to: [0, -0.05], how: "jump" },
    );
    auni.toBrow(to);
    auni.play(
      act(
        "hello",
        700,
        (t, o) =>
          (o.browY =
            -4 *
            curve(
              [
                [0, 0],
                [120, 1, outQuad],
                [400, 1],
                [700, 0, inOutSine],
              ],
              t,
            )),
      ),
    );
  });
  at(950, () => auni.react("perk", 0.4));
  // Eyes just open blink: within half a second of opening, part of the wake, not a habit.
  at(1250, () => auni.habits.blink());
  at(1400, () => auni.habits.start(to, auni.now));
}
