// The look adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toggle-group.tsx and toggle.tsx, segmented), commit 50a1a636. MIT License, Copyright (c) 2026
// T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { cn } from "@/lib/utils";

/**
 * One choice of a few, as T3 Code's segmented control: a quiet track with the chosen segment
 * raised on it. A chart's period, the look Auni wears; the app's own control wherever a browser
 * would draw a dropdown.
 */
export function ChoicePills<Value extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className,
  pillClassName,
}: {
  /** What is being chosen, for a screen reader: "Period". */
  readonly label: string;
  readonly options: readonly { readonly value: Value; readonly name: string }[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly pillClassName?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-control bg-segment-track p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "auni-touch-target inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-compact px-2.5 text-ui whitespace-nowrap transition-[background-color,color] duration-150 ease-standard focus-ring-inset disabled:opacity-64 sm:h-6 sm:text-caption",
            option.value === value
              ? "bg-segment text-foreground shadow-control shadow-shade/10"
              : "text-muted-foreground hover:bg-background/55 hover:text-foreground",
            pillClassName,
          )}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
