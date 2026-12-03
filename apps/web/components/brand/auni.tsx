"use client";

import {
  Character,
  mountAuni,
  pageClock,
  settledPose,
  svgParts,
  type Mood,
  type MountedAuni,
  type PaletteName,
  type Reaction,
  type Task,
} from "@auni/character";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Ref,
} from "react";

import { cn } from "@/lib/utils";

import { shareOfClock } from "./clock";

/**
 * What Auni is doing, in the engine's words (packages/character/src/moods.ts): idle, listening,
 * thinking, working, waiting (on the owner), glad, sorry, asleep, content (all caught up) and
 * away (a secret going in). There is no mood for a gain or a loss.
 */
export type AuniMood = Mood;

/** What working looks at: a page it reads (`read`), or anything else it does (`do`). */
export type AuniTask = Task;

/**
 * Halo's sizes for Auni, in px: a mark in a line at 16 to 24, a moment at 48 to 96. Each draws
 * at the detail that reads there (the engine's levels, MOTION.md 9).
 */
export type AuniSize = 16 | 20 | 24 | 32 | 40 | 48 | 56 | 64 | 72 | 96;

/** A point on the screen, in client px. */
export interface AuniPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Where Auni looks: a point, an element (its centre, read again every frame while it's asked,
 * so a scroll or a resize is followed), or a live source read every frame (the caret as the
 * owner types), which says null while there's nowhere to look.
 */
export type AuniLook = AuniPoint | Element | (() => AuniPoint | null);

/** The owner's hold, read every frame: how full the pill is (0 to 1) and where it is. */
export interface AuniHoldSource {
  readonly progress: () => number;
  readonly pill: () => DOMRectReadOnly | null;
}

/**
 * The owner's hold on Allow: a fill (0 to 1) a page renders, or a source read every frame. Set,
 * Auni leans in toward the pill and its light rises with the fill; unset again, the hold is let
 * go: at full the yes is in (a commit), before it a relieved settle.
 */
export type AuniHold = number | AuniHoldSource;

/** What a page can ask of Auni beyond its props: a one-off reaction. */
export interface AuniHandle {
  /** A nod as the owner is heard, a perk for something new. Calm caps may decline it. */
  readonly react: (kind: Reaction, power?: number) => void;
  /** A block of the answer landed while it streams: a small nod, at most one a beat. */
  readonly streamed: () => void;
  /**
   * A small letdown, kept (a spent link): a sigh, then a little of it held, lids a touch lower
   * and the curl settled, never sorry. Held still, the kept end crossfades in.
   */
  readonly letdown: (power?: number) => void;
}

export interface AuniProps {
  readonly mood?: AuniMood;
  readonly size?: AuniSize;
  /** How strongly the mood shows, 0 to 1. */
  readonly intensity?: number;
  /** While working: reading a page, or doing anything else. */
  readonly task?: AuniTask;
  /**
   * A new beat of the same mood: changed, a new step while working, or a second card while
   * waiting (a tick, a perk), never a new mood.
   */
  readonly beat?: string | number;
  /** How many blocks of an answer have landed as it streams: a small nod as each one does. */
  readonly blocks?: number;
  readonly hold?: AuniHold;
  readonly lookAt?: AuniLook | null;
  /** Names it for a screen reader; without, it is decoration. */
  readonly label?: string;
  /**
   * Where it starts, when it takes over a place's Auni this moment (a new answer's picks up from
   * the last answer's): it plays the change from there. Read once, as it appears.
   */
  readonly from?: AuniMood;
  /** Glances at the pointer as it passes (a fine one, motion allowed). */
  readonly follows?: boolean;
  /**
   * A picture of Auni, not Auni itself: the mood settled and drawn once, never moving (Auni as
   * a logo in a list, an answer long finished).
   */
  readonly still?: boolean;
  /** Light or dark; by default the page's own look. */
  readonly palette?: PaletteName;
  readonly ref?: Ref<AuniHandle>;
  readonly className?: string;
}

/**
 * Auni, the one mascot, alive: the character engine (@auni/character) in an `<svg>`. Every
 * place it appears draws it here. It never appears on a money sheet, an amount, a chart or the
 * keys, and never reacts to a gain or a loss. A live place takes its mood from the director
 * (`useAuni`, director.tsx); only a still moment (a gate, an empty page) names one itself.
 *
 * The server and the first paint draw the mood settled and still (`poseToSvg`'s drawing), so
 * Auni is there before the page hydrates. Once mounted, the engine takes the element over on
 * the page's one shared clock: every change of mood is a transition, never a swap; offscreen
 * and in a hidden tab its time goes on unseen and it comes back settled in the mood it is in
 * now; under reduced motion it holds still and crossfades. Each Auni has its own seed, so two
 * on a page never blink together.
 */
export function Auni({
  mood = "idle",
  size = 48,
  intensity = 1,
  task,
  beat,
  blocks,
  hold,
  lookAt,
  label,
  from,
  follows = false,
  still = false,
  palette: asked,
  ref,
  className,
}: AuniProps) {
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef<MountedAuni | null>(null);
  const id = `auni${useId().replace(/[^\w]/gu, "")}`;
  const look = usePageLook();
  const palette = asked ?? look;
  // A live Auni's first paint: its mood settled, the same on the server as in the browser,
  // before the engine takes the element over. A still one is that drawing all its life.
  const [first] = useState(() =>
    svgParts(settledPose(startOf(from ?? mood), intensity, size), { size, palette, id }),
  );
  const stillParts = useMemo(
    () => (still ? svgParts(settledPose(mood, intensity, size), { size, palette, id }) : null),
    [still, mood, intensity, size, palette, id],
  );
  const drawn = stillParts ?? first;

  // What the frame reads: the latest hold, look and size, without a render each frame.
  const wants = useRef({ hold, lookAt, size });
  useLayoutEffect(() => {
    wants.current = { hold, lookAt, size };
  });

  useEffect(() => {
    const root = svg.current;
    if (still || !root) return undefined;
    const character = new Character({
      seed: seedOf(id),
      mood: startOf(from ?? mood),
      intensity,
      size,
      ...(task ? { task } : {}),
    });
    const mounted = mountAuni(root, character, {
      size,
      follows,
      id,
      palette,
      // The page's one clock, a small Auni drawn on every other frame (clock.ts).
      clock: shareOfClock(() => wants.current.size),
    });
    live.current = mounted;
    // Glad is a moment: an Auni that first appears glad plays it (the hop), then is here; one
    // taking over a place plays the change it arrives in.
    if (character.mood !== mood) character.setMood(mood, task ? { task } : {});
    const driver = drive(mounted, () => wants.current);
    return () => {
      driver();
      mounted.destroy();
      live.current = null;
    };
    // Mounted once (or again from still); the effects below pass every later change on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // The hold first, so a let-go comes before any new mood: a commit plays into the move sending.
  const held = useRef<AuniHold | undefined>(undefined);
  useEffect(() => {
    const mounted = live.current;
    const was = held.current;
    held.current = hold;
    if (!mounted) return;
    if (hold === undefined) {
      if (was === undefined) return;
      // Let go where the finger left it: at full the yes is in, before it a relieved settle.
      if (typeof was !== "number") readHold(mounted, was);
      mounted.character.release();
      return;
    }
    // A hold starts from empty, however far the fill has got by the first frame it's seen.
    if (was === undefined) mounted.hold(0);
    readHold(mounted, hold);
  }, [hold]);

  // A new mood is a transition; the same mood again with a new task or beat is a new step (a
  // tick) or a second card (a perk). Nothing is sent as it mounts.
  const applied = useRef({ mood, task, beat });
  useEffect(() => {
    const was = applied.current;
    applied.current = { mood, task, beat };
    const character = live.current?.character;
    if (!character) return;
    const options = task ? { task } : {};
    if (mood !== was.mood) {
      if (character.mood !== mood) character.setMood(mood, options);
    } else if (task !== was.task || beat !== was.beat) {
      character.setMood(mood, options);
    }
  }, [mood, task, beat]);

  // A block of the answer landed: a small nod (the engine keeps them few).
  const landed = useRef(blocks ?? 0);
  useEffect(() => {
    const was = landed.current;
    landed.current = blocks ?? 0;
    if ((blocks ?? 0) > was) live.current?.character.streamed();
  }, [blocks]);

  useEffect(() => {
    live.current?.character.setIntensity(intensity);
  }, [intensity]);

  useEffect(() => {
    live.current?.update({ size, follows, palette });
  }, [size, follows, palette]);

  // A point asked for once; an element or a source is read every frame (drive).
  useEffect(() => {
    const mounted = live.current;
    if (!mounted) return;
    if (!lookAt) mounted.lookAt(null);
    else if (isPoint(lookAt)) mounted.lookAt(lookAt);
  }, [lookAt]);

  useImperativeHandle(
    ref,
    () => ({
      react(kind, power) {
        live.current?.character.react(kind, power);
      },
      streamed() {
        live.current?.character.streamed();
      },
      letdown(power) {
        live.current?.character.letdown(power);
      },
    }),
    [],
  );

  return (
    <svg
      // Live and still are two elements: the engine's drawing never stays behind as a still one.
      key={still ? "still" : "live"}
      ref={svg}
      viewBox={drawn.viewBox}
      width={size}
      height={size}
      overflow="visible"
      data-mood={mood}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("auni block flex-none", className)}
      dangerouslySetInnerHTML={{ __html: drawn.inner }}
    />
  );
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Where a live Auni starts: its mood, but for glad, which is a moment (the hop, then back to
 * idle by itself) and so plays from idle, once, never stands as a pose.
 */
const startOf = (mood: AuniMood): AuniMood => (mood === "glad" ? "idle" : mood);

/** The hold as it is now: how full, and where the pill is. */
function readHold(mounted: MountedAuni, hold: AuniHold): void {
  if (typeof hold === "number") mounted.hold(clamp(hold));
  else mounted.hold(clamp(hold.progress()), hold.pill() ?? undefined);
}

const isPoint = (look: AuniLook): look is AuniPoint =>
  typeof look !== "function" && !(typeof Element === "function" && look instanceof Element);

/** Where a look points now, in client px: an element's centre, or a source's reading. */
function pointOf(look: Exclude<AuniLook, AuniPoint>): AuniPoint | null {
  if (typeof look === "function") return look();
  if (!look.isConnected) return null;
  const box = look.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/**
 * Reads what moves under Auni every frame, on the page's clock just before Auni's own step: a
 * hold's fill and pill, and a look that follows something (an element, the caret). A look is
 * passed on only when it moves, by half a pixel or more.
 */
function drive(
  mounted: MountedAuni,
  wants: () => {
    readonly hold: AuniHold | undefined;
    readonly lookAt: AuniLook | null | undefined;
  },
): () => void {
  let looked: AuniPoint | null = null;
  let following = false;
  return pageClock().subscribe({
    frame() {
      const { hold, lookAt } = wants();
      if (hold !== undefined && typeof hold !== "number") readHold(mounted, hold);
      if (!lookAt || isPoint(lookAt)) {
        following = false;
        looked = null;
        return;
      }
      const at = pointOf(lookAt);
      const moved =
        !following ||
        (at === null) !== (looked === null) ||
        (at !== null &&
          looked !== null &&
          Math.abs(at.x - looked.x) + Math.abs(at.y - looked.y) >= 0.5);
      if (!moved) return;
      following = true;
      looked = at;
      mounted.lookAt(at);
    },
  });
}

/** A seed from the instance's id, so two Aunis on a page never blink together. */
function seedOf(id: string): number {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

// ------------------------------------------------------------------------------- the page's look

const lookListeners = new Set<() => void>();
let lookWatcher: MutationObserver | null = null;

/** The look the page wears now: the app sets `color-scheme` for its theme (app/tokens.css). */
const readLook = (): PaletteName =>
  getComputedStyle(document.documentElement).colorScheme.includes("dark") ? "dark" : "light";

/** One watcher of the document's look for every Auni on the page. */
function subscribeLook(listener: () => void): () => void {
  lookListeners.add(listener);
  lookWatcher ??= new MutationObserver(() => {
    for (const each of lookListeners) each();
  });
  if (lookListeners.size === 1)
    lookWatcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });
  return () => {
    lookListeners.delete(listener);
    if (lookListeners.size === 0) lookWatcher?.disconnect();
  };
}

/** The page's look: light on the server and the first paint, then what the page wears. */
function usePageLook(): PaletteName {
  return useSyncExternalStore(subscribeLook, readLook, () => "light");
}
