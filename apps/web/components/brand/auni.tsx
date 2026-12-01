"use client";

import "./auni.css";

import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from "react";

import { gaze } from "@/components/brand/gaze";
import { cn } from "@/lib/utils";

import { AUNI_VIEW_BOX, AuniArt } from "./auni-art";

/**
 * What Auni is doing, shown by how it stands and moves (auni-art.tsx draws each pose, auni.css
 * moves it):
 *
 *   idle        sits back, head craned forward toward the owner, breathing
 *   thinking    reclines further, head up and behind it, looking off
 *   working     tips forward into the work, its head tapping
 *   needs-you   turns over into a "!", which pulses; it fills as the owner holds (`fill`)
 *   done        the hop: the move the owner allowed has really finished
 *   oops        drops its head to the floor and bends toward it
 *   asleep      lies down, head resting at the end of its body, slow breaths
 */
export type AuniState = "idle" | "thinking" | "working" | "needs-you" | "done" | "oops" | "asleep";

/**
 * Halo's mascot sizes, in px: a working mark in a line at 16 to 24, a moment at 48 to 96. Every
 * size is the same drawing: at 16 the head is 6px across, the body 3px wide, and every gap
 * between them at least 2px (3px at the hop's top), so each state is two shapes even there.
 */
export type AuniSize = 16 | 20 | 24 | 32 | 40 | 48 | 56 | 64 | 72 | 96;

/** Where Auni should lean: toward a point on the screen, or nowhere in particular. */
export type AuniLookTarget =
  { readonly active: false } | { readonly active: true; readonly x: number; readonly y: number };

/** What a page can ask of Auni beyond its state: to lean toward a point (the caret as it moves). */
export interface AuniHandle {
  readonly lookAt: (target: AuniLookTarget) => void;
}

/** How far it leans toward a point at full strength: the figure's tilt, and the head's reach in the art's units. */
const LEAN_DEG = 7;
const CRANE = [3, 3] as const;

/**
 * Auni, the one mascot: every place it appears draws it here, in one of its states, at one of
 * Halo's sizes. It never appears on a money sheet, an amount, a chart or the keys, and never
 * reacts to a gain or a loss. Its art is auni-art.tsx's alone: Tittle, the dot of its name.
 *
 * With `label` it is a picture a screen reader names; without, it is decoration. `follows` leans
 * it toward the pointer (a fine one, unless motion is reduced): a few degrees of tilt, the head
 * reaching after. A page holding its `ref` can lean it toward the caret it's typed at
 * (`lookAt`), which wins while it's active. `fill` (0 to 1) is the hold: while the owner holds
 * Allow, cobalt rises through the "!" from its head end, as it rises through the pill.
 */
export function Auni({
  state = "idle",
  size = 48,
  label,
  follows = false,
  fill,
  ref,
  className,
}: {
  readonly state?: AuniState;
  readonly size?: AuniSize;
  readonly label?: string;
  readonly follows?: boolean;
  /** How much of the hold is done, 0 to 1: shown in `needs-you` only. */
  readonly fill?: number;
  readonly ref?: Ref<AuniHandle>;
  readonly className?: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  /** Looking at the caret: the pointer waits until it's done. */
  const reading = useRef(false);

  useImperativeHandle(
    ref,
    () => ({
      lookAt(target) {
        reading.current = target.active;
        look(svg.current, target);
      },
    }),
    [],
  );

  useEffect(() => {
    const root = svg.current;
    if (!follows || !root) return undefined;
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame: number | null = null;
    let to = { x: 0, y: 0 };
    const move = (event: PointerEvent) => {
      to = { x: event.clientX, y: event.clientY };
      frame ??= window.requestAnimationFrame(() => {
        frame = null;
        if (reading.current) return;
        look(root, fine.matches && !reduced.matches ? { active: true, ...to } : { active: false });
      });
    };
    const rest = () => {
      if (!reading.current) look(root, { active: false });
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", rest);
    window.addEventListener("blur", rest);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", rest);
      window.removeEventListener("blur", rest);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [follows]);

  return (
    <svg
      ref={svg}
      viewBox={AUNI_VIEW_BOX}
      width={size}
      height={size}
      data-state={state}
      data-holding={fill ? true : undefined}
      style={fill === undefined ? undefined : ({ "--auni-fill": clamp(fill) } as CSSProperties)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("auni-mascot block flex-none", className)}
    >
      <AuniArt state={state} fill={fill !== undefined} />
    </svg>
  );
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Leans the Auni drawn in `root` toward a point, or back upright in its pose. */
function look(root: SVGSVGElement | null, target: AuniLookTarget): void {
  if (!root) return;
  if (!target.active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const name of ["--auni-lean", "--auni-crane-x", "--auni-crane-y"])
      root.style.removeProperty(name);
    return;
  }
  const box = root.getBoundingClientRect();
  const toward = gaze(
    target.x - (box.left + box.width / 2),
    target.y - (box.top + box.height / 2),
    240,
  );
  root.style.setProperty("--auni-lean", `${(toward.x * LEAN_DEG).toFixed(2)}deg`);
  root.style.setProperty("--auni-crane-x", `${(toward.x * CRANE[0]).toFixed(2)}px`);
  root.style.setProperty("--auni-crane-y", `${(toward.y * CRANE[1]).toFixed(2)}px`);
}
