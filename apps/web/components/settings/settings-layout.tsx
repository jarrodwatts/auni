"use client";

import { appListing } from "@auni/shared";
import { ArrowUpRight, Check, ChevronRight } from "lucide-react";
import Image from "next/image";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

import { AppMark } from "@/components/apps/app-mark";
import {
  Fold,
  FoldChevron,
  FoldedSection,
  Group,
  LANDING,
  PressRow,
  ROW_MARKED,
  SettingRow,
  SettingsSection,
  Tip,
} from "@/components/page/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { CoreApiError } from "@/lib/core";
import { cn } from "@/lib/utils";

/**
 * Settings' parts: a group (a small label over one wash stage of rows), a setting (one row: what
 * it is, its explanation one hover away, and its control), a row that goes somewhere (in Auni,
 * or outside it), and a folded section (a quiet heading that opens to what most owners never
 * need, such as the developer's detail). A search result lands on a group, a setting or a folded
 * section by its id: it scrolls into view and Auni's light fills it softly until the owner does
 * anything, and a fold it lands on or in opens, and stays open until the owner closes it.
 */

/**
 * Where a search landed: the id it went to, and whether it's still marked. Each search is a
 * new landing (`n`), so its mark ending never closes or scrolls anything again.
 */
export interface Jump {
  readonly n: number;
  readonly target: string;
  readonly lit: boolean;
}

export const JumpedTo = createContext<Jump | null>(null);

/**
 * For whatever has the id a search (or a link naming it) went to: it scrolls into view once it's
 * drawn (a pane may draw it only once its data is in), and whether it's still marked.
 */
export function useJumpTarget<T extends HTMLElement>(id: string | undefined) {
  const jump = useContext(JumpedTo);
  const ref = useRef<T>(null);
  const landing = jump !== null && id !== undefined && jump.target === id ? jump.n : null;
  useEffect(() => {
    const target = ref.current;
    if (landing === null || !target) return;
    // A short one sits mid-view; one taller than half the view shows from its heading down.
    const tall = target.offsetHeight > window.innerHeight / 2;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      behavior: still ? "auto" : "smooth",
      block: tall ? "start" : "center",
    });
    target.focus({ preventScroll: true });
  }, [landing]);
  return { ref, lit: landing !== null && jump!.lit };
}

/**
 * A chat app's own logo as the app draws it, with no tile around it (Telegram's is its blue
 * disc): one whose app has none takes its tile.
 */
export function ChatMark({
  id,
  name,
  size,
}: {
  readonly id: string;
  readonly name: string;
  readonly size: number;
}) {
  const logo = appListing(id)?.logo;
  if (!logo) return <AppMark id={id} name={name} size={size} />;
  return (
    <Image
      alt=""
      src={logo}
      width={size}
      height={size}
      unoptimized
      className="flex-none rounded-full"
    />
  );
}

/**
 * A group of settings: a section heading (its explanation one hover away), one card of rows,
 * and a line under it for what's true of every row in it.
 */
export function SettingsGroup({
  id,
  title,
  label = typeof title === "string" ? title : undefined,
  tip,
  end,
  note,
  children,
}: {
  readonly id?: string;
  /** Its heading: a label, or a thing's mark and name (the computer its rows act on). */
  readonly title?: ReactNode;
  /** What a screen reader calls it, where no title shows. */
  readonly label?: string;
  readonly tip?: string;
  /** A control at the heading's end: when it was last checked, say. */
  readonly end?: ReactNode;
  readonly note?: ReactNode;
  readonly children: ReactNode;
}) {
  const { ref, lit } = useJumpTarget<HTMLElement>(id);
  return (
    <SettingsSection
      ref={ref}
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-label={label}
      title={title}
      tip={tip}
      end={end}
      note={note}
      className="outline-none"
    >
      <Group inset lit={lit}>
        {children}
      </Group>
    </SettingsSection>
  );
}

/**
 * One setting: its name (its explanation one hover away, or a line under it where the owner must
 * read it to act), and its control at the end where the row has room, or under it (`stacked`)
 * where the control needs the width. `inline` keeps a small control (a switch) beside its words
 * even on a phone. `under` holds what opens beneath a row that keeps its control at the end (a
 * field the control asked for, a list).
 */
export function Setting({
  id,
  label,
  extra,
  tip,
  hint,
  lead,
  stacked = false,
  inline = false,
  under,
  children,
}: {
  readonly id?: string;
  readonly label: ReactNode;
  /** Something beside the name: a badge, a version. */
  readonly extra?: ReactNode;
  readonly tip?: string;
  readonly hint?: ReactNode;
  /** A mark before the words: an app's logo. */
  readonly lead?: ReactNode;
  readonly stacked?: boolean;
  readonly inline?: boolean;
  readonly under?: ReactNode;
  readonly children?: ReactNode;
}) {
  const { ref, lit } = useJumpTarget<HTMLDivElement>(id);
  return (
    <SettingRow
      ref={ref}
      id={id}
      lit={lit}
      title={label}
      extra={extra}
      tip={tip}
      description={hint}
      lead={lead}
      control={stacked || !children ? undefined : children}
      under={stacked ? children : under}
      // A row with a small control at its end is as tall as a row of words (52px), whatever the
      // control: a switch or a two-way choice sits in it, centred, never making it taller.
      className={cn(
        inline &&
          "flex min-h-13 flex-col justify-center py-2.5 [&>div]:flex-row [&>div]:items-center [&>div]:justify-between",
      )}
    />
  );
}

/**
 * A row that does one thing when pressed (open a dialog, go to another pane): its words and a
 * chevron, led by a mark only where it names a thing with a face of its own (an app's or a
 * browser's logo, an AI's), or where it adds one to a list of such things (+). A row that names a
 * setting or a place in Settings has no line icon, in every pane alike, as You's and AI's rows
 * have none (2026-12-03 council: Wallet's, Devices' and Health's rows led with glyphs). The phone's
 * Settings list is the menu, not a row of a pane, and keeps its glyphs (settings-nav.tsx). A
 * search lands on it by its `id`.
 */
export function SettingLink({
  id,
  icon,
  label,
  hint,
  tip,
  value,
  end,
  disabled = false,
  onClick,
}: {
  readonly id?: string;
  /** Its mark, where it has one: a logo, or the + of a row that adds to a list of them. */
  readonly icon?: ReactNode;
  readonly label: string;
  readonly hint?: string;
  readonly tip?: string;
  /** How it stands, before its chevron: "Not set up", "Paired". */
  readonly value?: ReactNode;
  /** What stands at its end in place of the chevron: the out-arrow of a page outside Auni. */
  readonly end?: ReactNode;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}) {
  const { ref, lit } = useJumpTarget<HTMLDivElement>(id);
  return (
    <div
      ref={ref}
      id={id}
      tabIndex={id ? -1 : undefined}
      data-landing={lit || undefined}
      className={cn("scroll-my-24 outline-none", icon && ROW_MARKED, LANDING)}
    >
      <PressRow
        title={label}
        description={hint}
        tip={tip}
        disabled={disabled}
        onClick={onClick}
        end={end ?? (value !== undefined ? <RowValue opens>{value}</RowValue> : undefined)}
        lead={
          icon ? (
            <span className="grid size-6 place-items-center text-ink-2 [&>svg]:size-5 [&>svg]:stroke-[1.75]">
              {icon}
            </span>
          ) : undefined
        }
      />
    </div>
  );
}

/**
 * A row that opens a page outside Auni in a new tab: its words, maybe a value (the version of the
 * code it opens), and the out-arrow; a mark only as a SettingLink has one.
 */
export function OutLink({
  icon,
  label,
  value,
  tip,
  href,
}: {
  readonly icon?: ReactNode;
  readonly label: string;
  readonly value?: ReactNode;
  readonly tip?: string;
  readonly href: string;
}) {
  const link = (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "flex min-h-13 items-center gap-3 px-4 py-3 text-body font-medium text-ink transition-colors duration-150 focus-ring-inset hover:bg-hover sm:text-ui",
        icon && ROW_MARKED,
      )}
    >
      {icon ? (
        <span className="grid size-6 flex-none place-items-center text-ink-2 [&>svg]:size-5 [&>svg]:stroke-[1.75]">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">
        {label}
        {tip ? <span className="sr-only">. {tip}</span> : null}
      </span>
      <span className="flex flex-none items-center gap-2 font-normal text-ink-2 tabular-nums">
        {value}
        <ArrowUpRight aria-hidden className="size-4 flex-none text-ink-3" />
      </span>
    </a>
  );
  return <Tip tip={tip}>{link}</Tip>;
}

/**
 * How a row stands, at its end in ink-2: before its chevron where it opens something (`opens`),
 * else before the chevron's empty place, so every row's value ends on one line down the group.
 *
 *   [ (o)  Run in the background     Off  > ]
 *   [ (C)  Chrome on Linux   This browser    ]
 */
export function RowValue({
  opens = false,
  children,
}: {
  readonly opens?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span className="flex min-w-0 flex-none items-center gap-2 text-body text-ink-2 sm:text-ui">
      <span className="min-w-0 truncate">{children}</span>
      {opens ? (
        <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
      ) : (
        <span aria-hidden className="size-4 flex-none" />
      )}
    </span>
  );
}

/**
 * What most owners never need, folded away: under one quiet heading ("For developers"), or, as
 * a `row` inside a group, under a row of its own ("Move Auni to another computer"). Opened by a
 * tap, or by a search that lands on it or on anything inside (`holds`). What's inside is drawn
 * once it first opens, and kept while it folds away.
 */
export function Disclosure({
  id,
  title,
  hint,
  icon,
  row = false,
  chevron = true,
  holds = [],
  children,
}: {
  readonly id: string;
  readonly title: string;
  /** A count beside the heading, or at a row's end: how many checks it holds. */
  readonly hint?: string;
  /** A row's mark, as a `SettingLink`'s. */
  readonly icon?: ReactNode;
  readonly row?: boolean;
  /** A row's chevron, which turns as it opens; off where its mark already says (Add's plus). */
  readonly chevron?: boolean;
  /** Ids of what sits inside it, which a search may land on. */
  readonly holds?: readonly string[];
  readonly children: ReactNode;
}) {
  const jump = useContext(JumpedTo);
  const { ref, lit } = useJumpTarget<HTMLDivElement>(id);
  // A search that lands on it or inside opens it, once: what's typed inside outlives the mark.
  const landing =
    jump !== null && (jump.target === id || holds.includes(jump.target)) ? jump.n : null;
  const [shown, setShown] = useState(landing !== null);
  const [drawn, setDrawn] = useState(shown);
  if (shown && !drawn) setDrawn(true);
  const [landed, setLanded] = useState(landing);
  if (landing !== landed) {
    setLanded(landing);
    if (landing !== null) setShown(true);
  }
  if (row)
    return (
      <div
        ref={ref}
        id={id}
        tabIndex={-1}
        data-landing={lit || undefined}
        className={cn("scroll-my-24 outline-none", icon && ROW_MARKED, LANDING)}
      >
        <button
          type="button"
          aria-expanded={shown}
          aria-controls={`${id}-panel`}
          onClick={() => setShown(!shown)}
          className="flex min-h-13 w-full min-w-0 items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
        >
          {icon ? (
            <span className="grid size-6 flex-none place-items-center text-ink-2 [&>svg]:size-5 [&>svg]:stroke-[1.75]">
              {icon}
            </span>
          ) : null}
          <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
            {title}
          </span>
          {/* Its value and chevron as every row's (RowValue), so values end on one line. */}
          <span className="flex flex-none items-center gap-2 text-body text-ink-2 tabular-nums sm:text-ui">
            {hint}
            {chevron ? <FoldChevron open={shown} /> : <span aria-hidden className="size-4" />}
          </span>
        </button>
        <Fold open={shown} id={`${id}-panel`} className="px-4 pt-3.5 pb-4">
          {drawn ? children : null}
        </Fold>
      </div>
    );
  return (
    <div ref={ref} className="scroll-mt-6">
      <FoldedSection id={id} title={title} summary={hint} open={shown} onOpenChange={setShown}>
        {drawn ? children : null}
      </FoldedSection>
    </div>
  );
}

/** A row's value until it's set: what pressing it does. */
export const ADD = "Add";

/** Core's own words when it turns something down, else ours. */
export function refusal(error: unknown, otherwise: string): string {
  return error instanceof CoreApiError && error.detail ? error.detail : otherwise;
}

/** "Saved", for a moment, beside what was just saved. */
export function Saved({ children = "Saved" }: { readonly children?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-1 text-caption text-ink-2">
      <Check aria-hidden className="size-3.5" />
      {children}
    </span>
  );
}

/** A line saying what went wrong, in place of what it was about. */
export function Refusal({ children }: { readonly children: ReactNode }) {
  return (
    <p role="alert" className="text-caption leading-[18px] text-danger">
      {children}
    </p>
  );
}

/** A field in Settings: the Input primitive's, 13rem where the row has room, full width where not. */
export const SETTINGS_INPUT = cn(inputClass, "w-full @lg/row:w-52");

/**
 * A row's own action: a pill lifted out of its group's wash (white on it, as the row's fields
 * and a chosen segment are), where the wash pill would melt into it.
 */
const LIFTED = "bg-well hover:bg-well/60";

/** A lesser action in Settings, as classes. */
export const SETTINGS_BUTTON = cn(buttonVariants({ variant: "secondary", size: "sm" }), LIFTED);

/** A lesser action in a Settings row. */
export function RowButton({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button variant="secondary" size="sm" className={cn(LIFTED, className)} {...props} />;
}

/** The one strong action in a Settings group. */
export const SETTINGS_PRIMARY_BUTTON = buttonVariants({ variant: "primary", size: "sm" });

/** How long "Saved" stays beside what was saved. */
export const SAVED_MS = 2_000;
