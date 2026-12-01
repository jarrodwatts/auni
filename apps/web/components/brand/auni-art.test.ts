import { describe, expect, it } from "vitest";

import type { AuniState } from "./auni";
import { capOf, HEAD_R, POSES, STEM_L, STEM_W } from "./auni-art";

/** One px at 16px is this many of the art's units. */
const PX16 = 100 / 16;

/** The clear space between the head and the body: from the head's edge to the capsule's. */
function gap(state: AuniState): number {
  const pose = POSES[state];
  const rad = (pose.tilt * Math.PI) / 180;
  const base = [
    pose.foot[0] + Math.sin(rad) * (STEM_W / 2),
    pose.foot[1] - Math.cos(rad) * (STEM_W / 2),
  ];
  const top = capOf(pose);
  const [ax, ay] = [top[0] - base[0]!, top[1] - base[1]!];
  const [hx, hy] = [pose.head[0] - base[0]!, pose.head[1] - base[1]!];
  const t = Math.max(0, Math.min(1, (ax * hx + ay * hy) / (ax * ax + ay * ay)));
  return Math.hypot(hx - ax * t, hy - ay * t) - STEM_W / 2 - HEAD_R;
}

describe("Tittle's poses", () => {
  it("are the sheet's own: states.svg's head centres", () => {
    expect(POSES.idle.head).toEqual([56.58, 29.99]);
    expect(POSES.thinking.head).toEqual([29.75, 22.39]);
    expect(POSES.working.head).toEqual([70.5, 34.46]);
    expect(POSES["needs-you"]).toEqual({ foot: [50, 2], tilt: 180, head: [50, 78] });
    expect(POSES.done.head).toEqual([63.35, 20.64]);
    expect(POSES.oops.head).toEqual([75, 78]);
    expect(POSES.asleep).toEqual({ foot: [47, 87], tilt: -90, head: [79, 78] });
  });

  it("keep the 16px rules: a 6px head, a 3px body, and a 2px gap (3px at the hop's top)", () => {
    expect(HEAD_R * 2).toBeGreaterThanOrEqual(6 * PX16);
    expect(STEM_W).toBeGreaterThanOrEqual(3 * PX16);
    for (const state of Object.keys(POSES) as AuniState[])
      expect(gap(state), state).toBeGreaterThanOrEqual((state === "done" ? 3 : 2) * PX16 - 0.01);
  });

  it("stand on the floor and stay in the box", () => {
    for (const [state, { head }] of Object.entries(POSES)) {
      expect(head[0] - HEAD_R, state).toBeGreaterThanOrEqual(1);
      expect(head[0] + HEAD_R, state).toBeLessThanOrEqual(99);
      expect(head[1] - HEAD_R, state).toBeGreaterThanOrEqual(1);
      expect(head[1] + HEAD_R, state).toBeLessThanOrEqual(97);
    }
    expect(STEM_L).toBeGreaterThan(STEM_W);
  });
});
