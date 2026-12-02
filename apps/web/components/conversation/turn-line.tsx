"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** One mark in a turn's trail: the service (or tool) a step went to. */
export interface TrailMark {
  readonly key: string;
  readonly icon: ReactNode;
}

/** At most this many marks; a turn that went to more places than that shows the first ones. */
const MOST_MARKS = 4;

/**
 * What a turn that ran its course did, under its words, in Halo: no "Worked for 41s" line, but
 * the marks of the services it went to, side by side, every one a disc, how many steps that was,
 * and a caret. A tap opens the steps under it; opened, it is how many and the caret turned, as
 * the rows under it each wear their own mark. A turn that only thought says so. A screen reader
 * hears how long it worked.
 *
 *   Chips are the surest part of the buildout...
 *   [P] [W] 2 steps v                 shut
 *   2 steps ^                         open
 *   [P] SOL $184.87
 *   [W] Cash $9,839.15
 */
export function WorkToggle({
  marks,
  steps,
  open,
  onOpenChange,
  said,
}: {
  readonly marks: readonly TrailMark[];
  /** How many steps it took; none, and it only thought. */
  readonly steps: number;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Its name, for a screen reader: "Worked for 41s". */
  readonly said: string;
}) {
  // Open, each row under it wears its own mark: the toggle doesn't say them again.
  const shown = open ? [] : marks.slice(0, MOST_MARKS);
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            aria-expanded={open}
            aria-label={said}
            className="auni-touch-target relative -ms-1.5 flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-full ps-1.5 pe-1.5 text-ink-3 transition-colors select-none hover:bg-hover hover:text-ink-2 focus-ring"
            data-slot="turn-fold"
            onClick={() => onOpenChange(!open)}
            type="button"
          >
            {shown.length > 0 ? (
              <span aria-hidden className="flex items-center gap-1">
                {shown.map(({ key, icon }) => (
                  <span key={key} className="flex size-4 items-center justify-center">
                    {icon}
                  </span>
                ))}
              </span>
            ) : null}
            <span aria-hidden className="text-caption font-medium text-ink-2">
              {steps === 0 ? "Thoughts" : steps === 1 ? "1 step" : `${steps} steps`}
            </span>
            <ChevronDown
              aria-hidden
              className={cn(
                "-ms-0.5 size-3.5 transition-transform duration-200 ease-standard motion-reduce:transition-none",
                open && "rotate-180",
              )}
            />
          </button>
        </TooltipTrigger>
        <TooltipContent>{open ? "Hide the work" : "How Auni got here"}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
