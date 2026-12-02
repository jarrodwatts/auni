"use client";

import {
  Character,
  mountAuni,
  settledPose,
  STATE_MOODS,
  svgParts,
  type LegacyState,
  type Mood,
  type MountedAuni,
  type PaletteName,
  type Reaction,
} from "@auni/character";
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";

import { cn } from "@/lib/utils";

import type { AuniLookTarget } from "./auni";

/** What Auni is doing: today's `<Auni state>` names, or any of the engine's moods. */
export type AuniLiveState = LegacyState | Mood;

/** What a page can ask of a live Auni beyond its state. */
export interface AuniLiveHandle {
  /** Look toward a point on the screen (the caret as the owner types), or stop. */
  readonly lookAt: (target: AuniLookTarget) => void;
  /** A one-off reaction: a nod as a block of the answer lands, a perk for something new. */
  readonly react: (kind: Reaction, power?: number) => void;
  /** Where the hold pill is on the screen, so Auni leans toward it and watches it fill. */
  readonly pill: (box: DOMRectReadOnly | null) => void;
}

const moodOf = (state: AuniLiveState): Mood =>
  state in STATE_MOODS ? STATE_MOODS[state as LegacyState] : (state as Mood);

/** A seed from the instance's id, so two Aunis on a page never blink together. */
function seedOf(id: string): number {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/** The look the page wears: the app sets `color-scheme` on the document for its theme. */
const lookOf = (element: Element): PaletteName =>
  getComputedStyle(element).colorScheme.includes("dark") ? "dark" : "light";

/**
 * Auni, alive: the character engine (@auni/character) drawn in an `<svg>`, with the same API as
 * today's `<Auni>` (auni.tsx), which it is to replace. The server and the first paint draw the
 * mood settled and still; once mounted, the engine takes the element over on the page's one
 * shared clock (offscreen and in a hidden tab its time goes on unseen, and it comes back settled
 * in the mood it is in now), and every change of `state` is a transition, never a swap. `fill` is the owner's hold, 0 to 1: Auni leans in and its light rises
 * with it; when `fill` goes back to undefined the hold is let go (at full, the yes is in). It
 * never appears on a money sheet, an amount, a chart or the keys, and never reacts to a gain or a
 * loss. With `label` it is a picture a screen reader names; without, it is decoration.
 */
export function AuniLive({
  state = "idle",
  size = 48,
  intensity = 1,
  fill,
  label,
  follows = false,
  palette,
  ref,
  className,
}: {
  readonly state?: AuniLiveState;
  /** CSS px of its box: any size, each drawn at the detail that reads there. */
  readonly size?: number;
  /** How strongly the mood shows, 0 to 1. */
  readonly intensity?: number;
  readonly fill?: number;
  readonly label?: string;
  readonly follows?: boolean;
  /** Light or dark; by default the page's own look. */
  readonly palette?: PaletteName;
  readonly ref?: Ref<AuniLiveHandle>;
  readonly className?: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef<MountedAuni | null>(null);
  const pill = useRef<DOMRectReadOnly | null>(null);
  const held = useRef(false);
  const id = `auni${useId().replace(/[^\w]/g, "")}`;
  const mood = moodOf(state);
  // The first paint is the still pose, the same on the server as in the browser.
  const [first] = useState(() =>
    svgParts(settledPose(mood, intensity, size), { size, palette: palette ?? "light", id }),
  );

  useEffect(() => {
    const root = svg.current;
    if (!root) return undefined;
    const character = new Character({ seed: seedOf(id), mood, intensity, size });
    const mounted = mountAuni(root, character, {
      size,
      follows,
      id,
      palette: palette ?? lookOf(root),
    });
    live.current = mounted;
    // Follow the page's look as the owner changes it, unless one was asked for.
    const watcher = palette
      ? null
      : new MutationObserver(() => mounted.update({ palette: lookOf(root) }));
    watcher?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });
    return () => {
      watcher?.disconnect();
      mounted.destroy();
      live.current = null;
    };
    // Mounted once; the effects below pass every later change on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new state is a transition. The same one again is never sent: to the engine that means a
  // new step or a second card, which a page asks for through `react`.
  useEffect(() => {
    const character = live.current?.character;
    if (character && character.mood !== mood) character.setMood(mood);
    svg.current?.setAttribute("data-mood", mood);
  }, [mood]);

  useEffect(() => {
    live.current?.character.setIntensity(intensity);
  }, [intensity]);

  useEffect(() => {
    live.current?.update({ size, follows, ...(palette ? { palette } : {}) });
  }, [size, follows, palette]);

  useEffect(() => {
    const mounted = live.current;
    if (!mounted) return;
    if (fill === undefined) {
      if (held.current) mounted.character.release();
      held.current = false;
      return;
    }
    held.current = fill > 0;
    mounted.hold(Math.min(1, Math.max(0, fill)), pill.current ?? undefined);
  }, [fill]);

  useImperativeHandle(
    ref,
    () => ({
      lookAt(target) {
        live.current?.lookAt(target.active ? { x: target.x, y: target.y } : null);
      },
      react(kind, power) {
        live.current?.character.react(kind, power);
      },
      pill(box) {
        pill.current = box;
      },
    }),
    [],
  );

  return (
    <svg
      ref={svg}
      viewBox={first.viewBox}
      width={size}
      height={size}
      overflow="visible"
      data-state={state}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block flex-none", className)}
      dangerouslySetInnerHTML={{ __html: first.inner }}
    />
  );
}
