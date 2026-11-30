"use client";

import { Check } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import {
  FoldedSection,
  Group,
  IconTile,
  PressRow,
  SettingRow,
  SettingsSection,
} from "@/components/page/page";
import { buttonVariants } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Settings is built from T3's settings parts: a group (a section heading over one card of rows),
 * a setting (one row: what it is, its explanation one hover away, and its control), and a folded
 * section (a quiet heading that opens to what most owners never need, such as the developer's
 * detail). A search result lands on a group, a setting or a folded section by its id: it scrolls
 * into view and pulses, and a fold it lands on or in opens, and stays open until the owner
 * closes it.
 */

/**
 * Where a search landed: the id it went to, and whether its pulse still shows. Each search is a
 * new landing (`n`), so the pulse ending never closes or scrolls anything again.
 */
export interface Jump {
  readonly n: number;
  readonly target: string;
  readonly lit: boolean;
}

export const JumpedTo = createContext<Jump | null>(null);

/**
 * For whatever has the id a search (or a link naming it) went to: it scrolls into view once it's
 * drawn (a pane may draw it only once its data is in), and whether it's still pulsing.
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
 * A group of settings: a section heading (its explanation one hover away), one card of rows,
 * and a line under it for what's true of every row in it.
 */
export function SettingsGroup({
  id,
  title,
  tip,
  end,
  note,
  children,
}: {
  readonly id?: string;
  readonly title?: string;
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
      aria-label={title}
      title={title}
      tip={tip}
      end={end}
      note={note}
      className="outline-none"
    >
      <Group lit={lit}>{children}</Group>
    </SettingsSection>
  );
}

/**
 * One setting: its name (its explanation one hover away, or a line under it where the owner must
 * read it to act), and its control at the end where the row has room, or under it (`stacked`)
 * where the control needs the width. `inline` keeps a small control (a switch) beside its words
 * even on a phone.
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
      under={stacked ? children : undefined}
      className={cn(inline && "[&>div]:flex-row [&>div]:items-center [&>div]:justify-between")}
    />
  );
}

/** A row that does one thing when pressed: open a dialog, go to another pane. */
export function SettingLink({
  icon,
  label,
  hint,
  tip,
  disabled = false,
  onClick,
}: {
  readonly icon: ReactNode;
  readonly label: string;
  readonly hint?: string;
  readonly tip?: string;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <PressRow
      title={label}
      description={hint}
      tip={tip}
      disabled={disabled}
      onClick={onClick}
      lead={<IconTile small>{icon}</IconTile>}
    />
  );
}

/**
 * What most owners never need, folded under one quiet heading ("For developers", "Every check"):
 * opened by a tap, or by a search that lands on it or on anything inside (`holds`). What's
 * inside is drawn once it first opens, and kept while it folds away.
 */
export function Disclosure({
  id,
  title,
  hint,
  holds = [],
  children,
}: {
  readonly id: string;
  readonly title: string;
  /** A count beside the heading: how many checks it holds. */
  readonly hint?: string;
  /** Ids of what sits inside it, which a search may land on. */
  readonly holds?: readonly string[];
  readonly children: ReactNode;
}) {
  const jump = useContext(JumpedTo);
  const { ref } = useJumpTarget<HTMLDivElement>(id);
  // A search that lands on it or inside opens it, once: what's typed inside outlives the pulse.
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
  return (
    <div ref={ref} className="scroll-mt-6">
      <FoldedSection id={id} title={title} summary={hint} open={shown} onOpenChange={setShown}>
        {drawn ? children : null}
      </FoldedSection>
    </div>
  );
}

/** "Saved", for a moment, beside what was just saved. */
export function Saved({ children = "Saved" }: { readonly children?: string }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1 text-caption text-muted-foreground"
    >
      <Check aria-hidden className="size-3.5" />
      {children}
    </span>
  );
}

/** A line saying what went wrong, in place of what it was about. */
export function Refusal({ children }: { readonly children: ReactNode }) {
  return (
    <p role="alert" className="text-caption leading-[18px] text-negative">
      {children}
    </p>
  );
}

/** A field in Settings: the Input primitive's, 13rem where the row has room, full width where not. */
export const SETTINGS_INPUT = cn(inputClass, "w-full @lg/row:w-52");

/** A lesser action in Settings. */
export const SETTINGS_BUTTON = buttonVariants({ variant: "outline", size: "sm" });

/** The one strong action in a Settings group. */
export const SETTINGS_PRIMARY_BUTTON = buttonVariants({ variant: "primary", size: "sm" });

/** How long "Saved" stays beside what was saved. */
export const SAVED_MS = 2_000;
