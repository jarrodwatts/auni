"use client";

import { Brain, ChevronDown } from "lucide-react";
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
 * the marks of the services it went to, side by side, and a chevron. A tap opens the work under
 * it, where the marks become its rows: opened, the toggle is the chevron alone, which folds it
 * again. A turn that only thought shows a thought's mark. A screen reader hears how long it
 * worked.
 *
 *   Chips are the surest part of the buildout...
 *   [P] [W] v
 */
export function WorkToggle({
  marks,
  open,
  onOpenChange,
  said,
}: {
  readonly marks: readonly TrailMark[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Its name, for a screen reader: "Worked for 41s". */
  readonly said: string;
}) {
  const shown = marks.slice(0, MOST_MARKS);
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            aria-expanded={open}
            aria-label={said}
            className="auni-touch-target relative -ms-1.5 flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-full ps-1.5 pe-1 text-ink-3 transition-colors select-none hover:bg-hover hover:text-ink-2 focus-ring aria-expanded:hover:bg-transparent"
            data-slot="turn-fold"
            onClick={() => onOpenChange(!open)}
            type="button"
          >
            <span aria-hidden className={cn("flex items-center gap-1", open && "hidden")}>
              {shown.length > 0 ? (
                shown.map(({ key, icon }) => (
                  <span key={key} className="flex size-4 items-center justify-center">
                    {icon}
                  </span>
                ))
              ) : (
                <Brain className="size-4 stroke-2 text-ink-3" />
              )}
            </span>
            <ChevronDown
              aria-hidden
              className={cn(
                "size-3.5 transition-transform duration-200 ease-standard motion-reduce:transition-none",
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
