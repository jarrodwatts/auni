// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/
// WorkspacePageContainer.tsx, settings/settingsLayout.tsx, settings/SettingsGroup.tsx and
// settings/FoldedSettingsSection.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md.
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
 * T3 Code's page language, for Money, Apps and Settings: a page that scrolls under its header,
 * sections with a heading and maybe a control at its end, settings groups (a faint card of rows),
 * rows that fold open, and the lines inside them. Words that explain a thing sit one hover or tap
 * away (`tip`), never under it, and a screen reader hears them all the same.
 */

/**
 * The page's scroller: its top 24px fade as the page slides under the header, its column 896px
 * (or 1024 `wide`) in the middle, its sections 32px apart. `data-page-scroller` names it, for a
 * part that scrolls itself into view.
 */
export function PageScroll({
  wide = false,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { readonly wide?: boolean }) {
  return (
    <div
      data-page-scroller
      className={cn(
        "relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-4 pt-5 pb-12 [scrollbar-gutter:stable_both-edges] mask-t-from-[calc(100%-24px)] sm:px-6 sm:pt-6",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "mx-auto flex w-full min-w-0 flex-col gap-8",
          wide ? "max-w-5xl" : "max-w-4xl",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Whether a page's tips share one provider, so running along them opens each at once. */
const SharedTips = createContext(false);

/** Holds a page's tips: one opens after the pointer rests, the next at once (T3's timing). */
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
 * A section of a workspace page, as T3's Usage page draws one: a 14px heading (its tip one hover
 * away), a control at its end, and what it holds 8px under it.
 */
export function PageSection({
  title,
  tip,
  end,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  readonly title: ReactNode;
  readonly tip?: ReactNode;
  readonly end?: ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 scroll-mt-6 flex-col gap-2", className)} {...props}>
      <div className="flex min-h-7 items-center gap-3 px-1">
        <Tip tip={tip}>
          <h2 className="text-ui font-medium text-ink">
            {title}
            <Said tip={tip} />
          </h2>
        </Tip>
        {end ? <div className="ms-auto flex items-center gap-2">{end}</div> : null}
      </div>
      {children}
    </section>
  );
}

/**
 * A settings section: a 16px heading (its tip one hover away) with a control at its end, then
 * what it holds (a `Group`), and a quiet note under that.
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
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 sm:px-4">
          <Tip tip={tip}>
            <h2 className="flex min-h-7 items-center gap-2 text-section text-ink">
              {title}
              <Said tip={tip} />
            </h2>
          </Tip>
          {end ? <div className="flex min-h-7 items-center gap-1">{end}</div> : null}
        </div>
      ) : null}
      {children}
      {note ? (
        <div className="px-3.5 pt-0.5 text-caption leading-[18px] text-muted-foreground sm:px-4">
          {note}
        </div>
      ) : null}
    </section>
  );
}

/** A small label over a few rows in a section: "Trades", "Moves". */
export function GroupLabel({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      className={cn(
        "px-3.5 pt-2 text-caption font-medium text-muted-foreground sm:px-4",
        className,
      )}
      {...props}
    />
  );
}

/**
 * T3's settings group: a faint card whose rows sit under hairlines, clipped so a hovered first
 * or last row keeps its corners. `lit` pulses it twice, where a search landed.
 */
export function Group({
  lit = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { readonly lit?: boolean }) {
  return (
    <div
      data-landing={lit || undefined}
      className={cn(
        "relative min-w-0 overflow-hidden rounded-card border border-hairline bg-card/40 shadow-control *:not-first:border-t *:not-first:border-hairline-soft",
        LANDING,
        className,
      )}
      {...props}
    />
  );
}

/** Where a search lands: an inset ring in the focus colour, twice (T3's landing pulse). */
const LANDING =
  "data-landing:motion-safe:animate-[auni-landing_650ms_ease-in-out_2] data-landing:motion-reduce:outline-2 data-landing:motion-reduce:-outline-offset-2 data-landing:motion-reduce:outline-ring";

/**
 * T3's settings row: what it is (a 14px title, maybe something beside it, its tip one hover away,
 * a 12px line under it), and its control. From 512px of row it sits at the end; narrower, it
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
        "@container/row scroll-my-24 px-3.5 py-3 outline-none sm:px-4",
        LANDING,
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-3 @lg/row:grid @lg/row:grid-cols-[minmax(0,1fr)_auto] @lg/row:items-center @lg/row:gap-8">
        <div className={cn("min-w-0", lead && "flex items-center gap-3")}>
          {lead ? <span className="flex flex-none">{lead}</span> : null}
          <div className="min-w-0">
            <div className="flex min-h-5 items-center gap-1.5">
              <Tip tip={tip}>
                <h3 className="min-w-0 truncate text-ui font-medium text-ink">
                  {title}
                  <Said tip={tip} />
                </h3>
              </Tip>
              {extra}
            </div>
            {description ? (
              <div className="max-w-2xl text-caption leading-[18px] text-pretty text-muted-foreground">
                {description}
              </div>
            ) : null}
            {status ? (
              <div className="flex items-center gap-1.5 pt-0.5 text-caption leading-[18px] text-muted-foreground [&_svg]:size-3.5">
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
        "flex w-full min-w-0 cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-64 sm:px-4",
        className,
      )}
      {...props}
    >
      {lead ? <span className="flex flex-none">{lead}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-ui font-medium text-ink">
          {title}
          <Said tip={tip} />
        </span>
        {description ? (
          <span className="block truncate text-caption leading-[18px] text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      {end ?? <ChevronRight aria-hidden className="size-4 flex-none text-muted-foreground" />}
    </button>
  );
  return <Tip tip={tip}>{row}</Tip>;
}

/** A small round tile around an icon, leading a row: Add money's arrow, the keys' shield. */
export function IconTile({
  className,
  small = false,
  ...props
}: React.ComponentProps<"span"> & { readonly small?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid flex-none place-items-center rounded-full border border-border bg-card text-ink",
        small ? "size-6 [&>svg]:size-3.5" : "size-10 [&>svg]:size-[18px]",
        className,
      )}
      {...props}
    />
  );
}

/**
 * What a row opens to: its height eases open over 200ms, and what's inside it can't be reached
 * while it's shut.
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
        className={cn("min-h-0 overflow-hidden", open && "border-t border-hairline-soft")}
        inert={!open}
      >
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

/** T3's chevron that leads a row that folds: it turns a quarter as the row opens. */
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
        "size-4 flex-none text-muted-foreground transition-transform duration-150 ease-standard motion-reduce:transition-none",
        open && "rotate-90",
        className,
      )}
    />
  );
}

/**
 * T3's folded section, its heading the trigger ("For developers", "Every check"): words at 70%,
 * a chevron after them, and maybe a count; what it holds slides open under it.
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
          className="inline-flex min-h-7 items-center rounded-compact px-3.5 py-1 text-ui text-foreground/70 transition-colors duration-150 focus-ring hover:text-foreground sm:px-4"
        >
          {title}
          {summary !== undefined ? (
            <span className="ms-2 text-muted-foreground tabular-nums">{summary}</span>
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
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <div className="flex flex-col gap-2.5 pt-2.5">{children}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * One line of a list inside a fold or a sheet (Usage's legend line): a mark, a name with a line
 * under it, and a figure at the end with maybe a note under that. Given `onClick`, it presses.
 */
export function DefLine({
  mark,
  name,
  sub,
  value,
  note,
  tip,
  onClick,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "onClick"> & {
  readonly mark?: ReactNode;
  readonly name: ReactNode;
  readonly sub?: ReactNode;
  readonly value?: ReactNode;
  readonly note?: ReactNode;
  readonly tip?: ReactNode;
  readonly onClick?: () => void;
}) {
  const body = (
    <>
      {mark ? <span className="flex flex-none">{mark}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-ink">
          {name}
          <Said tip={tip} />
        </span>
        {sub ? <span className="truncate text-caption text-muted-foreground">{sub}</span> : null}
      </span>
      {value !== undefined || note ? (
        <span className="flex flex-none flex-col items-end text-right text-ui font-medium whitespace-nowrap text-ink tabular-nums">
          {value}
          {note ? (
            <span className="text-caption leading-[18px] font-normal text-muted-foreground">
              {note}
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  );
  const line = onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mx-2 flex w-[calc(100%+--spacing(4))] min-w-0 cursor-pointer items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-accent/60",
        className,
      )}
    >
      {body}
    </button>
  ) : (
    <div className={cn("flex min-w-0 items-center gap-2.5 py-1.5", className)} {...props}>
      {body}
    </div>
  );
  return <Tip tip={tip}>{line}</Tip>;
}

/** A label inside a fold or a sheet, over the lines it names: "Moves", "Try it". */
export function FoldLabel({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("pt-2.5 pb-0.5 text-caption font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}
