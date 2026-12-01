import { useId } from "react";

/**
 * Auni's art: the one file that draws the character. Today it is a placeholder, round 2's ball
 * in cobalt with two navy capsule eyes (~/scratch/auni-brand/round2/mascot); the final character
 * replaces this file alone. Everything else (`<Auni>` in auni.tsx, its motion in auni.css) knows
 * only the box below and the parts' class names, so a new drawing keeps those:
 *
 *   auni-hop      the whole body, for a state's loop (a breath, a hop, a shake)
 *   auni-pose     the whole body, for a state's pose (a lean, a slump)
 *   auni-look     the face, for a state's loop (a glance, reading across)
 *   auni-follow   the face, following a point (the pointer, the caret)
 *   auni-gaze     the face, for a state's pose (looking up, looking down)
 *   auni-eye      each eye (with auni-l or auni-r), for a state's size
 *   auni-lid      round an open eye, for the blink
 *   auni-open, auni-joy, auni-shut, auni-wince
 *                 each eye's four forms, one shown at a time: open; happy arches (done); lids
 *                 shut (asleep); squeezed shut, > < (oops)
 *
 * `lit` draws the body with its soft light (a radial step to cobalt's light), for a size where
 * it shows; small, it is flat cobalt.
 */

/** The box the art is drawn in, in its own units. */
export const AUNI_VIEW_BOX = "-3 8 100 100";

const COBALT = "#2E60FE";
const LIGHT = "#5E86FF";
const NAVY = "#0B1533";

const BODY =
  "M50.96 23.68C71.20 23.68 84.40 37.76 84.40 57.12C84.40 79.12 68.56 92.32 46.56 92.32C25.44 92.32 9.60 80.88 9.60 62.40C9.60 40.40 28.96 23.68 50.96 23.68Z";

/** `x` moved by `d`, as a path writes it. */
const at = (x: number, d: number) => (x + d).toFixed(2);

/** One eye's four forms, centred at `x`: open, joy, shut and wince (mirrored for the right). */
function Eye({ x, side }: { readonly x: number; readonly side: "l" | "r" }) {
  const out = side === "l" ? -3.24 : 3.24;
  const wince = `M${at(x, out)} 49.96L${at(x, -out)} 55L${at(x, out)} 60.04`;
  return (
    <g className={`auni-eye auni-${side}`}>
      <g className="auni-lid">
        <rect className="auni-open" x={x - 4.5} y="44" width="9" height="18" rx="4.5" fill={NAVY} />
      </g>
      <path
        className="auni-joy"
        d={`M${at(x, -4.94)} 56.11Q${x} 45.74 ${at(x, 4.94)} 56.11`}
        fill="none"
        stroke={NAVY}
        strokeLinecap="round"
        strokeWidth="7.02"
      />
      <path
        className="auni-shut"
        d={`M${at(x, -4.68)} 55.7Q${x} 61.82 ${at(x, 4.68)} 55.7`}
        fill="none"
        stroke={NAVY}
        strokeLinecap="round"
        strokeWidth="4.68"
      />
      <path
        className="auni-wince"
        d={wince}
        fill="none"
        stroke={NAVY}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5.94"
      />
    </g>
  );
}

export function AuniArt({ lit }: { readonly lit: boolean }) {
  const light = `auni-light-${useId().replaceAll(":", "")}`;
  return (
    <>
      {lit ? (
        <defs>
          <radialGradient id={light} cx="34" cy="38" r="62" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={LIGHT} />
            <stop offset="1" stopColor={COBALT} />
          </radialGradient>
        </defs>
      ) : null}
      <g className="auni-hop">
        <g className="auni-pose">
          <path d={BODY} fill={lit ? `url(#${light})` : COBALT} />
          <g className="auni-look">
            <g className="auni-follow">
              <g className="auni-gaze">
                <Eye x={40.75} side="l" />
                <Eye x={60.25} side="r" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </>
  );
}
