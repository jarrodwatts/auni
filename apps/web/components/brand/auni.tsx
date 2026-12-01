"use client";

import "./auni.css";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

import { gaze } from "@/components/brand/gaze";
import { cn } from "@/lib/utils";

import { AUNI_VIEW_BOX, AuniArt } from "./auni-art";

/**
 * What Auni is doing, shown by how it stands and looks (auni.css):
 *
 *   idle        at rest: breathing, blinking, a glance now and then
 *   thinking    leaning back, looking up and away
 *   working     leaning in, reading along
 *   needs-you   tall, eyes wide, one small hop to ask
 *   done        happy arches for eyes, a squash-hop
 *   oops        eyes squeezed shut, a shake of the head
 *   asleep      lids down, slow deep breaths
 */
export type AuniState = "idle" | "thinking" | "working" | "needs-you" | "done" | "oops" | "asleep";

/** Halo's mascot sizes, in px: a working mark in a line at 16 to 24, a moment at 48 to 96. */
export type AuniSize = 16 | 20 | 24 | 32 | 40 | 48 | 56 | 64 | 72 | 96;

/** Where Auni should look: a point on the screen, or nowhere in particular. */
export type AuniLookTarget =
  { readonly active: false } | { readonly active: true; readonly x: number; readonly y: number };

/** What a page can ask of Auni beyond its state: to look at a point (the caret as it moves). */
export interface AuniHandle {
  readonly lookAt: (target: AuniLookTarget) => void;
}

/** How far its eyes reach toward a point, in the art's units, across and down. */
const REACH = [6, 5] as const;

/**
 * Auni, the one mascot: every place it appears draws it here, in one of its states, at one of
 * Halo's sizes. It never appears on a money sheet, an amount, a chart or the keys, and never
 * reacts to a gain or a loss. Its art is auni-art.tsx's alone, which the final character
 * replaces.
 *
 * With `label` it is a picture a screen reader names; without, it is decoration. `follows` turns
 * its eyes toward the pointer (a fine one, unless motion is reduced), and a page holding its
 * `ref` can turn them toward the caret it's typed at (`lookAt`), which wins while it's active.
 */
export function Auni({
  state = "idle",
  size = 48,
  label,
  follows = false,
  ref,
  className,
}: {
  readonly state?: AuniState;
  readonly size?: AuniSize;
  readonly label?: string;
  readonly follows?: boolean;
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
      data-small={size <= 20 || undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("auni-mascot block flex-none", className)}
    >
      <AuniArt lit={size >= 48} />
    </svg>
  );
}

/** Turns the eyes of the Auni drawn in `root` toward a point, or back to rest. */
function look(root: SVGSVGElement | null, target: AuniLookTarget): void {
  if (!root) return;
  if (!target.active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.style.removeProperty("--auni-eye-x");
    root.style.removeProperty("--auni-eye-y");
    return;
  }
  const box = root.getBoundingClientRect();
  const toward = gaze(
    target.x - (box.left + box.width / 2),
    target.y - (box.top + box.height / 2),
    240,
  );
  root.style.setProperty("--auni-eye-x", `${(toward.x * REACH[0]).toFixed(2)}px`);
  root.style.setProperty("--auni-eye-y", `${(toward.y * REACH[1]).toFixed(2)}px`);
}
