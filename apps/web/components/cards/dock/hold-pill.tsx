"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { PillMotion } from "./pill-motion";
import { reducedMotion } from "./sheet-motion";
import { useHold } from "./use-hold";

const now = () => performance.now();

/**
 * The hold's look, Halo's signature: an ink pill with paper words, 16/24 at every width as the one
 * strong act wherever it stands, which Auni's cobalt light fills from its leading edge as it's
 * held, in 500ms, with a soft cobalt bloom spreading under it. Its words stay paper on both. The parts, which PillMotion moves (pill-motion.ts):
 *
 *   wrapper (data-part="hold", scaled by the press)
 *     PillBloom      the blurred light under the pill
 *     button         HOLD_PILL_CLASS, data-pill
 *       the shade    reduced motion darkens the pill instead of scaling it: its ink, under the
 *                    light, so Auni's cobalt is always exact and the words always crisp
 *       PillLight    the fill, clipped to the pill, behind the words
 *       PillWords    "Hold to buy", and "Let go to buy" once it's armed
 *
 * A card's sheet (move-sheet.tsx) and `HoldPill` below draw the same parts.
 */
export const HOLD_PILL_CLASS =
  "relative isolate block size-full touch-pan-y rounded-full bg-ink text-body font-medium text-paper select-none [-webkit-touch-callout:none] focus-ring";

/**
 * The fill: Auni's light, slid in from the leading edge, clipped to the pill. Its leading edge is
 * lit, not a cut: over its last 6px the cobalt brightens a step (Auni's light cobalt) and then
 * fades into the ink ahead of it, as light falls off (the hold's light is the one place a
 * gradient belongs). It slides out past the pill's end once it's full.
 */
export function PillLight({ hidden = false }: { readonly hidden?: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[inherit]">
      {/* Where the fill starts is PillMotion's alone: a translate class here would add to the
          transform it writes, and hide the fill for good. It is 6px longer than the pill, its
          last 6px the lit edge: off the start when empty, off the end when full, so a full pill
          is all light and an empty one all ink. */}
      <span
        data-part="fill"
        className={cn("absolute inset-y-0 left-0 -right-1.5", hidden && "hidden")}
      >
        <span className="absolute inset-y-0 right-1.5 left-0 bg-auni" />
        <span className="absolute inset-y-0 right-0 w-1.5 bg-linear-to-r from-auni via-auni-light via-30% to-transparent" />
      </span>
    </span>
  );
}

/**
 * The pill's words, centred: "Hold to buy", and once it's held past the detent (`data-armed` on
 * the hold, PillMotion.arm) "Let go to buy", in the same place, as a release now sends.
 */
export function PillWords({
  words,
  armed,
}: {
  readonly words: string;
  /** What it says once armed; null for a tap, which never arms. */
  readonly armed: string | null;
}) {
  return (
    <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap">
      <span className="grid justify-items-center">
        <span className="col-start-1 row-start-1 [[data-armed]_&]:invisible">{words}</span>
        {armed ? (
          <span aria-hidden className="invisible col-start-1 row-start-1 [[data-armed]_&]:visible">
            {armed}
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** The bloom: the fill's light, blurred and let down under the pill, as wide as it's filled. */
export function PillBloom() {
  return (
    <span
      aria-hidden
      data-part="bloom"
      className="pointer-events-none absolute inset-x-2.5 top-2 bottom-1 origin-left rounded-full bg-auni opacity-0 blur-md"
    />
  );
}

/**
 * The shade reduced motion lays on the pill while it's pressed, in place of the press: on its
 * ink, under its light and its words.
 */
export const PILL_SHADE_CLASS =
  "pointer-events-none absolute inset-0 rounded-[inherit] bg-shade/14 opacity-0";

/**
 * A hold pill on its own, for a commit that sends money from anywhere but a card's sheet (Try
 * again on a receipt, Withdraw): "Hold to retry", a 500ms fill of Auni's light under the finger
 * and a release that sends, exactly as a card's sheet allows (useHold, PillMotion). Shown, and
 * again each time what it sent comes back refused, it waits 500ms before a press counts, as a
 * sheet does when it arrives. While `busy` it is full of the light, saying `doing`, and takes no
 * press; while `disabled` it is faint and takes none either. 52px tall unless `className` says.
 */
export function HoldPill({
  verb,
  doing,
  busy = false,
  disabled = false,
  onSend,
  className,
}: {
  /** "retry": the pill says "Hold to retry". */
  readonly verb: string;
  /** What it says while what it sent is on its way: "Trying again". */
  readonly doing: string;
  readonly busy?: boolean;
  /** Something else beside it is on its way: no press counts until it answers. */
  readonly disabled?: boolean;
  /** An armed release: send it, once. */
  readonly onSend: () => void;
  readonly className?: string;
}) {
  const hold = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const bloom = useRef<HTMLElement>(null);
  const dark = useRef<HTMLElement>(null);
  const motion = useRef<PillMotion | null>(null);
  const howId = useId();
  const [said, setSaid] = useState("");
  const words = `Hold to ${verb}`;
  const live = !busy && !disabled;
  const { gate, drain, handlers } = useHold({
    pill: () => motion.current,
    live,
    onSend,
    onAssist: () => setSaid(`Activate again to ${verb}`),
  });

  useLayoutEffect(() => {
    const root = hold.current;
    fill.current = root?.querySelector<HTMLElement>('[data-part="fill"]') ?? null;
    bloom.current = root?.querySelector<HTMLElement>('[data-part="bloom"]') ?? null;
    if (!root || !fill.current || !bloom.current || !dark.current) return;
    motion.current = new PillMotion(root, fill.current, bloom.current, dark.current, reducedMotion);
  }, []);

  // Free afresh, presses wait 500ms; busy or disabled, any press ends unsent and the fill drains.
  useLayoutEffect(() => {
    if (live) gate.arrive(now());
    else if (gate.close()) drain();
  }, [drain, gate, live]);

  // Sent, the fill stays full under the spinner; back from a refusal, it starts empty.
  useEffect(() => {
    if (!busy) motion.current?.fill.set(0);
  }, [busy]);

  return (
    <div ref={hold} data-part="hold" className={cn("relative h-13 min-w-44", className)}>
      <PillBloom />
      <button
        type="button"
        data-pill=""
        aria-describedby={busy ? undefined : howId}
        aria-disabled={!live || undefined}
        {...handlers}
        className={cn(HOLD_PILL_CLASS, disabled && "opacity-40", busy && "bg-auni")}
      >
        <i ref={dark} aria-hidden className={PILL_SHADE_CLASS} />
        <PillLight hidden={busy} />
        {busy ? (
          <span className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap">
            <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
            {doing}
          </span>
        ) : (
          <PillWords words={words} armed={`Let go to ${verb}`} />
        )}
      </button>
      <span hidden id={howId}>
        press and hold, then release
      </span>
      <span aria-live="polite" className="sr-only">
        {busy ? doing : said}
      </span>
    </div>
  );
}
