"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { PillMotion } from "./pill-motion";
import { reducedMotion } from "./sheet-motion";
import { useHold } from "./use-hold";

const now = () => performance.now();

/**
 * A hold pill on its own, for a commit that sends money from anywhere but a card's sheet (Try
 * again on a receipt, Withdraw): hollow, "Hold to retry", a 500ms fill under the finger and a
 * release that sends, exactly as a card's sheet allows (useHold, PillMotion). Shown, and again
 * each time what it sent comes back refused, it waits 500ms before a press counts, as a sheet
 * does when it arrives. While `busy` it is the solid pill, saying `doing`, and takes no press;
 * while `disabled` it stays hollow and takes none either.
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
  const fill = useRef<HTMLSpanElement>(null);
  const fillLabel = useRef<HTMLSpanElement>(null);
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
    if (!hold.current || !fill.current || !fillLabel.current || !dark.current) return;
    motion.current = new PillMotion(
      hold.current,
      fill.current,
      fillLabel.current,
      dark.current,
      reducedMotion,
    );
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
    <div ref={hold} className={cn("relative h-10 min-w-44", className)}>
      <button
        type="button"
        data-pill=""
        aria-describedby={busy ? undefined : howId}
        aria-disabled={!live || undefined}
        {...handlers}
        className={cn(
          "relative isolate block size-full touch-pan-y rounded-full text-ui font-semibold select-none [-webkit-touch-callout:none] focus-ring",
          disabled && "opacity-60",
          busy
            ? "bg-primary text-primary-foreground"
            : "text-link before:absolute before:inset-0 before:rounded-[inherit] before:shadow-[inset_0_0_0_1.5px_var(--primary)] hover:before:bg-primary/6 data-pressed:before:bg-primary/12",
        )}
      >
        <span className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap">
          {busy ? (
            <>
              <LoaderCircle
                aria-hidden
                className="size-4 animate-spin motion-reduce:animate-none"
              />
              {doing}
            </>
          ) : (
            words
          )}
        </span>
        <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[inherit]">
          {/* Where the fill and its label start is PillMotion's alone: a translate class here
              would add to the transform it writes, and hide the fill for good. */}
          <span
            ref={fill}
            data-part="fill"
            className={cn("absolute inset-0 overflow-hidden bg-primary", busy && "hidden")}
          >
            <span
              ref={fillLabel}
              data-part="fill-label"
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap text-primary-foreground"
            >
              {words}
            </span>
          </span>
        </span>
        <i
          ref={dark}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] bg-shade/14 opacity-0"
        />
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
