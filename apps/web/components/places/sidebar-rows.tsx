"use client";

import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { useStoredFlag } from "./stored-state";

/**
 * A quiet round icon button in the shell (the sidebar's hide, its search): a 16px glyph in ink-3
 * that turns ink on the hover fill.
 */
export const ICON_BUTTON_CLASS_NAME =
  "auni-touch-target inline-grid size-8 flex-none place-items-center rounded-full text-ink-3 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink focus-ring [&_svg]:size-4";

/**
 * One row of the sidebar, Halo's: 36px, its words 14/20 in ink-2 until it is pointed at or open,
 * when it sits on paper out of the wash, its words ink at 500. On a phone a row is 44px with
 * 16px words. A chat's title too long for one line wraps to a second (chat-row.tsx).
 */
export const SIDE_ROW_CLASS_NAME =
  "group/side flex min-h-9 w-full min-w-0 items-center gap-2 rounded-inner px-3 py-2 text-left text-ui text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink focus-ring-inset aria-[current=page]:bg-raised aria-[current=page]:font-medium aria-[current=page]:text-ink max-md:min-h-11 max-md:text-body";

/**
 * A title on one line that ends on a whole word when it can't all fit ("Every Friday, tell me
 * how the", never "how the we"): its words wrap onto a second line that is never shown. The
 * whole title is what a screen reader hears.
 */
export function WordLine({
  text,
  className,
}: {
  readonly text: string;
  readonly className?: string;
}) {
  return (
    <>
      <span aria-hidden className={cn("auni-word-line", className)}>
        {text.split(/\s+/u).map((word, at) => (
          <span key={at}>{word}</span>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}

/** The shortcut's own words on this computer: "⌘K" on a Mac, "Ctrl+K" elsewhere. */
export function shortcut(keys: {
  readonly mod?: boolean;
  readonly shift?: boolean;
  readonly key: string;
}) {
  const mac = typeof navigator !== "undefined" && /Mac|iP(hone|ad)/u.test(navigator.platform);
  if (mac) return `${keys.shift ? "⇧" : ""}${keys.mod ? "⌘" : ""}${keys.key}`;
  return [keys.mod ? "Ctrl" : null, keys.shift ? "Shift" : null, keys.key]
    .filter(Boolean)
    .join("+");
}

/** A control's name, and its key, in Halo's ink tooltip after the pointer rests. */
export function Hint({
  label,
  keys,
  side = "bottom",
  children,
}: {
  readonly label: ReactNode;
  readonly keys?: string;
  readonly side?: "top" | "bottom" | "right" | "left";
  readonly children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>
        {label}
        {keys ? <span className="opacity-60">{keys}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * A place the sidebar leads to (Needs you, Apps, Settings, Money): a glyph or nothing, its name,
 * and what it ends with (Money's total). The open place is lifted. A glyph stands centred in a
 * mark's 20px square (`SIDE_MARK_CLASS_NAME`), so every name after a mark, a place's or a take's,
 * starts on one edge.
 */
export function NavRow({
  active,
  icon,
  title,
  end,
  className,
  ...link
}: Omit<ComponentProps<typeof PlaceLink>, "title"> & {
  readonly active: boolean;
  readonly icon?: ReactNode;
  readonly title: string;
  readonly end?: ReactNode;
}) {
  return (
    <PlaceLink
      {...link}
      aria-current={active ? "page" : undefined}
      className={cn(SIDE_ROW_CLASS_NAME, className)}
    >
      {icon ? <span className={SIDE_MARK_CLASS_NAME}>{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {end ? <span className="flex-none tabular-nums">{end}</span> : null}
    </PlaceLink>
  );
}

/**
 * A glyph's place in a sidebar row: a take's mark's 20px square, the glyph 16px in its middle, in
 * ink-3 until the row is pointed at.
 */
export const SIDE_MARK_CLASS_NAME =
  "flex w-5 flex-none justify-center text-ink-3 group-hover/side:text-ink [&_svg]:size-4";

/** Whether a section of the list is open, kept on this device; `fallback` until it's chosen. */
export function useSection(id: string, fallback = true) {
  return useStoredFlag(`auni:section:${id}`, fallback);
}

/**
 * A group's label, Halo's: 12px, 500, ink-2, standing over its rows' words, and nothing else. One
 * that folds says so with a chevron only while it is pointed at or shut. `page` is a phone's
 * list, where it stands on the rows' marks' edge.
 */
export function SectionHeader({
  label,
  open,
  onToggle,
  page = false,
}: {
  readonly label: string;
  /** Undefined when it doesn't fold. */
  readonly open?: boolean;
  readonly onToggle?: () => void;
  readonly page?: boolean;
}) {
  const look = cn(
    "group/head flex h-7 w-full min-w-0 items-center gap-1.5 rounded-inner text-left text-caption font-medium text-ink-2 transition-colors duration-150 ease-standard focus-ring-inset",
    page ? "px-2" : "px-3 max-md:h-9",
  );
  return (
    <li className="list-none">
      {onToggle ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className={cn(look, "hover:text-ink")}
        >
          <span className="truncate">{label}</span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-3 flex-none transition-[opacity,rotate] duration-150 ease-standard motion-reduce:transition-none",
              open
                ? "opacity-0 group-hover/head:opacity-100 group-focus-visible/head:opacity-100"
                : "-rotate-90",
            )}
          />
        </button>
      ) : (
        <h2 className={look}>
          <span className="truncate">{label}</span>
        </h2>
      )}
    </li>
  );
}
