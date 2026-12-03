// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/
// WorkspacePageContainer.tsx, settings/settingsLayout.tsx, settings/SettingsGroup.tsx and
// settings/FoldedSettingsSection.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import { ChevronRight } from "lucide-react";
import type * as React from "react";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Halo's page language, for Money, Apps and Settings: a page that scrolls under its header,
 * sections under a small label with maybe a control at its end, groups (a wash stage of rows split
 * by hairlines), rows that fold open, and the lines inside them. Words that explain a thing sit
 * one hover or tap away (`tip`), never under it, and a screen reader hears them all the same.
 */

/**
 * The one column a page of lists stands in (Money, Needs you, Apps): 36rem in the middle of the
 * page, so its rows' names and figures read as one line on any screen. A page whose rows are
 * short (Needs you: a name and one figure) sets a narrower `--page-column` round its bar and
 * list alike, so a figure never sits a long way from its name.
 */
export const PAGE_COLUMN = "mx-auto flex w-full max-w-[var(--page-column,36rem)] min-w-0 flex-col";

/**
/**
 * The bar over a page in that column (PlaceHeader's `className`): on a wide screen its title and
 * its actions on the column's two inner edges, 12px in, where its rows' marks start and their
 * figures end, so title, list and actions share one axis on every page (a title at the pane's
 * edge over a centred list read as two; actions on the column's outer edge overshot the figures
 * by 12px). Still clear of the sidebar's toggle. A page whose list is wash tiles, their edge the
 * one the eye follows, sets `--bar-inset` to 0 (Apps). As tall as the sidebar's head beside it
 * (60px), so the title stands on the wordmark's line, not 4px over it pinned to the window's top
 * (2026-12-02, Halo council, apps-2 round 2).
 */
export const PAGE_BAR =
  "md:h-[60px] md:pl-[max(var(--header-start,20px),calc((100%-var(--page-column,36rem))/2+var(--bar-inset,12px)))] md:pr-[max(12px,calc((100%-var(--page-column,36rem))/2+var(--bar-inset,12px)))]";

/**
 * The page's scroller: its column 896px in the middle, its sections 32px apart. What scrolls up
 * goes under the header's own paper and is cut there, cleanly, with no fade (a fade left the row
 * under the header washed out, half there: its name and worth faint under Money's pills, an
 * opened card's "Open chat" whole under its faded name: councils, 2026-12-02), and once it has,
 * a hairline draws in along the cut (`auni-scroll-edge`), so a row half gone reads as under the
 * header, not as a scrap.
 * `data-page-scroller` names it, for a part that scrolls itself into view. On a phone it runs
 * under the floating tab bar (`data-under-tabs`), its end padded clear of it (`--tab-bar-room`,
 * the shell's), and what scrolls under the bar fades out over the 16px above it, so the list ends
 * there: no scrap of a row shows round the bar's ends or in the strip below it. A wide screen
 * keeps a gutter for its scrollbar at both edges, so the column stays in the middle as it comes
 * and goes; a phone keeps none, as it draws its scrollbar over the page, so the column's edge is
 * the bar's 16px, where the page's title stands (a gutter set the list 6px in from it).
 */
export function PageScroll({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-page-scroller
      data-under-tabs=""
      className={cn(
        "relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-4 pt-(--page-top) pb-12 [--page-top:20px] max-md:mask-b-from-[calc(100%-var(--tab-bar-room,0px)-4px)] max-md:mask-b-to-[calc(100%-var(--tab-bar-room,0px)+12px)] max-md:pb-[calc(48px+var(--tab-bar-room,0px))] sm:px-6 sm:[--page-top:24px] md:[scrollbar-gutter:stable_both-edges]",
        className,
      )}
      {...props}
    >
      {/* Its top edge, once something has gone under the header: one hairline across the pane,
          held at the scroller's own top (a sticky box stops at its padding, `--page-top`). */}
      <div
        aria-hidden
        className="pointer-events-none sticky top-[calc(-1*var(--page-top))] z-10 h-0"
      >
        <div className="auni-scroll-edge absolute -inset-x-4 top-0 h-px bg-hairline sm:-inset-x-6" />
      </div>
      <div className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-8">{children}</div>
    </div>
  );
}

/** Whether a page's tips share one provider, so running along them opens each at once. */
const SharedTips = createContext(false);

/** Holds a page's tips: one opens after the pointer rests, the next at once. */
export function Tips({ children }: { readonly children: ReactNode }) {
  return (
    <TooltipProvider>
      <SharedTips.Provider value>{children}</SharedTips.Provider>
    </TooltipProvider>
  );
}

/**
 * A thing's explanation one hover away, or one tap on a touch screen, as a tooltip on
 * `children`; a screen reader hears it after the thing itself. Without one, just `children`.
 * Outside `Tips`, it brings its own timing.
 */
export function Tip({
  tip,
  side,
  children,
}: {
  readonly tip?: ReactNode;
  readonly side?: "top" | "bottom" | "left" | "right";
  readonly children: ReactElement;
}) {
  const shared = useContext(SharedTips);
  if (!tip) return children;
  const tooltip = (
    <TapTip tip={tip} side={side}>
      {children}
    </TapTip>
  );
  return shared ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>;
}

/**
 * A tooltip a tap opens and shuts too. A tooltip opens on a hover or a focus, never a touch, and
 * many things a tip explains are words that take no focus, so on a phone it was out of reach
 * (2026-12-01 review): a touch's tap toggles it, and a tap anywhere else shuts it.
 */
function TapTip({
  tip,
  side,
  children,
}: {
  readonly tip: ReactNode;
  readonly side?: "top" | "bottom" | "left" | "right";
  readonly children: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  // How the press that makes this click began, and whether it was open then: the tooltip
  // itself shuts on a press, before the click comes.
  const press = useRef({ touch: false, wasOpen: false });
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        asChild
        onPointerDown={(event) => {
          press.current = { touch: event.pointerType !== "mouse", wasOpen: open };
        }}
        onClick={(event) => {
          // A link or a button a tip explains does what it does when tapped; words toggle it.
          if (!press.current.touch || event.currentTarget.closest("a, button")) return;
          // The tooltip's own click shuts it; a tap toggles it instead.
          event.preventDefault();
          setOpen(!press.current.wasOpen);
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} onPointerDownOutside={() => setOpen(false)}>
        {tip}
      </TooltipContent>
    </Tooltip>
  );
}

/** What a tip says, for a screen reader, beside what it's about. */
function Said({ tip }: { readonly tip?: ReactNode }) {
  return tip ? <span className="sr-only">. {tip}</span> : null;
}

/**
 * A settings section: Halo's label (its tip one hover away) with a control at its end, then what
 * it holds (a `Group`), and a quiet note under that, for a line that changes what the owner does.
 */
export function SettingsSection({
  title,
  tip,
  end,
  note,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  readonly title?: ReactNode;
  readonly tip?: ReactNode;
  readonly end?: ReactNode;
  readonly note?: ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 scroll-mt-6 flex-col gap-2.5", className)} {...props}>
      {title ? (
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4">
          <Tip tip={tip}>
            <h2 className="flex min-h-7 items-center gap-2 text-caption font-medium text-ink-2">
              {title}
              <Said tip={tip} />
            </h2>
          </Tip>
          {end ? <div className="flex min-h-7 items-center gap-1">{end}</div> : null}
        </div>
      ) : null}
      {children}
      {note ? <div className="px-4 pt-0.5 text-caption text-ink-2">{note}</div> : null}
    </section>
  );
}

/**
 * A group: Halo's wash stage, its rows under hairlines, clipped so a hovered first or last row
 * keeps its corners. `lit` fills it with Auni's light where a search or a link landed, until the
 * owner does anything. `inset`, each hairline starts where its row's words do, past its mark, and runs on to
 * the group's edge, so the marks stand down one side of one surface (Settings): a row says where
 * its words start as `--rule-start` (`ROW_MARKED`), 16px where it has no mark.
 *
 *   [ (o)  Wallet          > ]
 *          ------------------     a hairline from the words on
 *   [ (o)  Devices         > ]
 */
export function Group({
  lit = false,
  inset = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { readonly lit?: boolean; readonly inset?: boolean }) {
  return (
    <div
      data-landing={lit || undefined}
      className={cn(
        "relative min-w-0 overflow-hidden rounded-stage wash-surface",
        inset ? INSET_RULES : "*:not-first:border-t *:not-first:border-hairline",
        LANDING,
        className,
      )}
      {...props}
    />
  );
}

/**
 * The hairline over each row but the first, drawn as a one-pixel band of its own background (so
 * no border adds to the row, and its hover's fill keeps it), from `--rule-start` to the edge.
 */
const INSET_RULES =
  "*:not-first:bg-[linear-gradient(var(--hairline),var(--hairline))] *:not-first:bg-no-repeat *:not-first:bg-right-top *:not-first:bg-[length:calc(100%_-_var(--rule-start,1rem))_1px]";

/** Where a row's words start when a 24px mark leads them: 16px in, the mark, and 12px. */
export const ROW_MARKED = "[--rule-start:3.25rem]";

/**
 * Where a search or a link lands: Auni's light filling the surface softly from inside its edge,
 * a fill and never a ring, from when it lands until the owner does anything, then fading
 * (`auni-landing`, globals.css), so they always see where they landed and nothing stays marked.
 */
export const LANDING = "auni-landing";

/**
 * A setting: what it is (a title, maybe something beside it, its tip one hover away, at most one
 * quiet line under it), and its control. From 512px of row it sits at the end; narrower, it
 * stacks under the words at full width. `under` holds what needs the row's width.
 */
export function SettingRow({
  title,
  extra,
  tip,
  description,
  status,
  lead,
  control,
  under,
  lit = false,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  readonly title: ReactNode;
  readonly extra?: ReactNode;
  readonly tip?: ReactNode;
  readonly description?: ReactNode;
  readonly status?: ReactNode;
  /** A mark before the words: an app's logo, a coloured disc for what needs fixing. */
  readonly lead?: ReactNode;
  readonly control?: ReactNode;
  readonly under?: ReactNode;
  readonly lit?: boolean;
}) {
  return (
    <div
      data-landing={lit || undefined}
      tabIndex={props.id ? -1 : undefined}
      className={cn(
        "@container/row scroll-my-24 px-4 py-3.5 outline-none",
        lead && ROW_MARKED,
        LANDING,
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-3 @lg/row:grid @lg/row:grid-cols-[minmax(0,1fr)_auto] @lg/row:items-center @lg/row:gap-8">
        <div className={cn("min-w-0", lead && "flex items-center gap-3")}>
          {lead ? <span className="flex flex-none">{lead}</span> : null}
          <div className="min-w-0">
            <div className="flex min-h-6 items-center gap-1.5">
              <Tip tip={tip}>
                <h3 className="min-w-0 truncate text-body font-medium text-ink sm:text-ui">
                  {title}
                  <Said tip={tip} />
                </h3>
              </Tip>
              {extra}
            </div>
            {description ? (
              <div className="max-w-2xl text-caption text-pretty text-ink-2">{description}</div>
            ) : null}
            {status ? (
              <div className="flex items-center gap-1.5 pt-0.5 text-caption text-ink-2 [&_svg]:size-3.5">
                {status}
              </div>
            ) : null}
          </div>
        </div>
        {control ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2 @lg/row:justify-end">
            {control}
          </div>
        ) : null}
      </div>
      {under ? <div className="mt-3">{under}</div> : null}
    </div>
  );
}

/**
 * A row that does one thing when pressed (open a dialog, go somewhere): its words, and a chevron,
 * or the out-arrow `end` for a page outside Auni.
 */
export function PressRow({
  title,
  tip,
  description,
  lead,
  end,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "title"> & {
  readonly title: ReactNode;
  readonly tip?: ReactNode;
  readonly description?: ReactNode;
  readonly lead?: ReactNode;
  readonly end?: ReactNode;
}) {
  const row = (
    <button
      type="button"
      className={cn(
        "flex min-h-13 w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    >
      {lead ? <span className="flex flex-none">{lead}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium text-ink sm:text-ui">
          {title}
          <Said tip={tip} />
        </span>
        {description ? (
          <span className="block truncate text-caption text-ink-2">{description}</span>
        ) : null}
      </span>
      {end ?? <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />}
    </button>
  );
  return <Tip tip={tip}>{row}</Tip>;
}

/**
 * What a row opens to: its height eases open over 200ms, and what's inside it can't be reached
 * while it's shut. Its clip is positioned, so what's inside it set absolute (a screen reader's
 * `sr-only` words) is clipped with it rather than stretching the page it's folded into.
 */
export function Fold({
  open,
  id,
  className,
  children,
}: {
  readonly open: boolean;
  readonly id?: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      id={id}
      className={cn(
        "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div
        className={cn("relative min-h-0 overflow-hidden", open && "border-t border-hairline")}
        inert={!open}
      >
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

/** The chevron that leads a row that folds: it turns a quarter as the row opens. */
export function FoldChevron({
  open,
  className,
}: {
  readonly open: boolean;
  readonly className?: string;
}) {
  return (
    <ChevronRight
      aria-hidden
      className={cn(
        "size-4 flex-none text-ink-3 transition-transform duration-150 ease-standard motion-reduce:transition-none",
        open && "rotate-90",
        className,
      )}
    />
  );
}

/**
 * A folded section, its heading the trigger ("For developers", "Every check"): words in ink-2, a
 * chevron after them, and maybe a count; what it holds slides open under it.
 */
export function FoldedSection({
  id,
  title,
  summary,
  open,
  onOpenChange,
  children,
}: {
  readonly id?: string;
  readonly title: string;
  readonly summary?: ReactNode;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}) {
  const panel = id ? `${id}-panel` : undefined;
  return (
    <section id={id} className="flex min-w-0 scroll-mt-6 flex-col">
      <div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => onOpenChange(!open)}
          className="inline-flex min-h-7 items-center rounded-inner px-4 py-1 text-ui font-medium text-ink-2 transition-colors duration-150 focus-ring hover:text-ink"
        >
          {title}
          {summary !== undefined ? (
            <span className="ms-2 text-ink-2 tabular-nums">{summary}</span>
          ) : null}
          <FoldChevron open={open} className="ms-1 size-3.5 text-current" />
        </button>
      </div>
      <div
        id={panel}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="relative min-h-0 overflow-hidden" inert={!open}>
          <div className="flex flex-col gap-2.5 pt-2.5">{children}</div>
        </div>
      </div>
    </section>
  );
}
