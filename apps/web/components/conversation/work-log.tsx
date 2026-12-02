// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// WorkLog.tsx and TimelineRowParts.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3
// Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import "./work-log.css";

import { ChevronRight } from "lucide-react";
import { createContext, use, useId, type ComponentProps, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The rows a turn's work is drawn in: one line each, 14px, quiet. A step wears its service's 16px
 * mark, its words 8px after it, so they line up down the page; a thought wears none and starts
 * where the marks do. What a row opens to is indented under its words. Rows inside a list sit
 * flush; a row on its own keeps 2px above and below.
 */

const Grouped = createContext(false);

/** Rows that belong together (a run's steps), flush against each other. */
export function WorkLogList({ children }: { readonly children: ReactNode }) {
  return (
    <Grouped value>
      <div className="flex min-w-0 flex-col">{children}</div>
    </Grouped>
  );
}

interface RowContent {
  /** A 16px glyph or mark, centred in the row's 24px icon column. */
  readonly icon?: ReactNode;
  readonly label: ReactNode;
  /** At the line's end: a mark that it failed, its chevron. */
  readonly trailing?: ReactNode;
  /** Words that wrap (a live thought), rather than one line cut short. */
  readonly wrap?: boolean;
}

function WorkLogLine({ icon, label, trailing, wrap }: RowContent) {
  return (
    <div
      className={cn(
        "flex min-h-6 min-w-0 gap-2 text-ui select-none",
        wrap ? "items-start" : "items-center",
      )}
    >
      <div className="flex min-w-0 flex-1 items-baseline gap-2">
        {icon ? (
          <span aria-hidden className="relative w-4 shrink-0 leading-0">
            <span className="inline-block size-4 overflow-hidden align-[calc(0.5cap_-_0.5rem)]">
              <span className="flex size-full items-center justify-center">{icon}</span>
            </span>
          </span>
        ) : null}
        <div
          className={cn("min-w-0 flex-1 text-ink-2", !wrap && "truncate [&_*]:whitespace-nowrap")}
        >
          {label}
        </div>
      </div>
      {trailing}
    </div>
  );
}

function useRowClassName(interactive: boolean) {
  const grouped = use(Grouped);
  return cn(
    "group/work-row relative block w-full min-w-0 rounded-inner px-0.5 text-start transition-colors",
    grouped ? "py-0" : "py-0.5",
    interactive && "cursor-pointer focus-ring-inset",
  );
}

/** A row that opens something (a run, a thought, a step's details) on a tap. */
function WorkLogButton({
  icon,
  label,
  trailing,
  wrap = false,
  ...button
}: RowContent & Omit<ComponentProps<"button">, "className" | "style" | "children">) {
  return (
    <button {...button} type="button" className={useRowClassName(true)}>
      <WorkLogLine icon={icon} label={label} trailing={trailing} wrap={wrap} />
    </button>
  );
}

/** A row that only says something. */
export function WorkLogRow({
  icon,
  label,
  trailing,
  wrap = false,
  ...row
}: RowContent & Omit<ComponentProps<"div">, "className" | "style" | "children">) {
  return (
    <div {...row} className={useRowClassName(false)}>
      <WorkLogLine icon={icon} label={label} trailing={trailing} wrap={wrap} />
    </div>
  );
}

/**
 * A row and what it opens to, under it: the row is the button, its details a region it
 * controls, so they can be read and selected, and hold links of their own.
 */
export function WorkLogDisclosure({
  open,
  onOpenChange,
  children,
  ...row
}: RowContent & {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}) {
  const details = useId();
  return (
    <div className="min-w-0">
      <WorkLogButton
        {...row}
        aria-controls={details}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        trailing={
          <>
            {row.trailing}
            <WorkLogChevron open={open} />
          </>
        }
      />
      <div hidden={!open} id={details}>
        {open ? children : null}
      </div>
    </div>
  );
}

/** A row's chevron: right while shut, turning down as it opens. */
function WorkLogChevron({ open }: { readonly open: boolean }) {
  return (
    <ChevronRight
      aria-hidden
      className={cn(
        "size-3 shrink-0 text-ink-3 opacity-70 transition-transform duration-200 ease-standard motion-reduce:transition-none",
        open && "rotate-90",
      )}
    />
  );
}

/**
 * What a row opens to: lined up under its words (`inset`, past a mark's column; a thought's start
 * where it does), selectable, and scrolling past 24rem.
 */
export function WorkLogDetails({
  children,
  inset = true,
}: {
  readonly children: ReactNode;
  readonly inset?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex max-h-96 min-w-0 cursor-auto flex-col gap-2 overflow-auto px-0.5 pt-0.5 pb-2 text-caption text-ink-2 select-text",
        inset && "ms-6",
      )}
    >
      {children}
    </div>
  );
}

/**
 * Words Auni is at work on, in quiet ink, a soft lighter band passing across them (only the
 * ink's strength moves, never its weight). It runs only while on screen, and not at all under
 * reduced motion.
 */
export function Shine({
  children,
  ref,
}: {
  readonly children: ReactNode;
  readonly ref?: (element: HTMLElement | null) => void;
}) {
  return (
    // The one line on screen while Auni works: at the size of its words and a step heavier than
    // the work's quiet rows, so it reads at a glance under the shine.
    <span className="auni-shine text-body font-medium" ref={ref}>
      {children}
    </span>
  );
}
