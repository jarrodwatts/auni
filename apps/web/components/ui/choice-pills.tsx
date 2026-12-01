// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toggle-group.tsx and toggle.tsx, segmented). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import { cn } from "@/lib/utils";

/**
 * One choice of a few, as Halo's segmented control: a wash pill with the chosen segment raised
 * out of it. A chart's period, the look Auni wears; the app's own control wherever a browser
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
      className={cn("inline-flex items-center gap-0.5 rounded-full bg-wash p-[3px]", className)}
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
            "auni-touch-target inline-flex h-[34px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-ui font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 ease-standard focus-ring-inset disabled:opacity-40 sm:h-[30px] sm:px-3",
            option.value === value ? "bg-raised text-ink shadow-knob" : "text-ink-2 hover:text-ink",
            pillClassName,
          )}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
