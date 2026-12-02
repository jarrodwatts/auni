"use client";

import { ChevronDown } from "lucide-react";
import { Fragment, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";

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
 * A title on its line (or lines: `--word-lines`, 1 unless a class says more) that, when it can't
 * all fit, ends on its last whole word and an ellipsis ("Stake 40 of my…", never "Stake 40 of my
 * MO…" nor a line that just stops). Its words flow as text, the lines balanced while they all fit
 * ("What's the story with / SOL this week?", never a word alone on the last); past its lines they
 * fill each line instead, those that don't fit are let go once drawn, and the last kept, with
 * room for the ellipsis after it, wears it. The whole title is what a screen reader hears.
 */
export function WordLine({
  text,
  className,
}: {
  readonly text: string;
  readonly className?: string;
}) {
  const line = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const words = line.current;
    if (!words) return undefined;
    const fit = () => fitWords(words);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(words);
    return () => observer.disconnect();
  }, [text]);
  return (
    <>
      <span ref={line} aria-hidden className={cn("auni-word-line", className)}>
        {text.split(/\s+/u).map((word, at) => (
          <Fragment key={at}>
            {at > 0 ? " " : null}
            <span>{word}</span>
          </Fragment>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}

/**
 * Keeps the words of a WordLine that fit on its lines, with room for an ellipsis after the last
 * when any are let go: every word drawn again, balanced; if some fall past its lines, drawn again
 * filling each line (`data-cut`), those past them hidden, and the last kept marked (`data-last`,
 * which wears the ellipsis, sidebar.css).
 */
function fitWords(line: HTMLElement): void {
  const words = [...line.children].filter((word) => word instanceof HTMLElement);
  for (const word of words) {
    word.hidden = false;
    delete word.dataset.last;
  }
  delete line.dataset.cut;
  const lines = Number(getComputedStyle(line).getPropertyValue("--word-lines")) || 1;
  if (firstPast(words, lines) < 0) return;
  line.dataset.cut = "";
  let kept = firstPast(words, lines);
  if (kept <= 0) return;
  const dots = document.createElement("span");
  dots.textContent = "\u2026";
  line.append(dots);
  const start = line.getBoundingClientRect().left;
  const room = line.clientWidth - dots.offsetWidth;
  dots.remove();
  while (kept > 1 && words[kept - 1]!.getBoundingClientRect().right - start > room) kept -= 1;
  words.forEach((word, at) => {
    word.hidden = at >= kept;
  });
  words[kept - 1]!.dataset.last = "";
}

/** The first of `words` drawn past their first `lines` lines, or -1 when none is. */
function firstPast(words: readonly HTMLElement[], lines: number): number {
  const tops: number[] = [];
  return words.findIndex((word) => {
    if (!tops.includes(word.offsetTop)) tops.push(word.offsetTop);
    return tops.length > lines;
  });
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
