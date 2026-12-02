"use client";

import {
  knownAsset,
  type AutomationRuleId,
  type AutomationWire,
  type ThreadId,
} from "@auni/shared";
import { ChevronRight, Repeat } from "lucide-react";
import { useState, type ReactNode } from "react";

import { LogoImage } from "@/components/brand/marks";
import { cn } from "@/lib/utils";

import { useWatches } from "./use-watches";
import { WatchGlyph } from "./watch-icon";
import { WatchSheet } from "./watch-sheet";

/**
 * What the agent set up to watch in one answer, as one thing under its words, on their edge: the
 * thing Auni now keeps, drawn as every such thing is (`KeptChip`), and opening the watch sheet,
 * where it pauses or goes. A watch is what it waits for, in its own words, the same as the
 * chat's details say it: "Solana falls below $140", by that coin's logo when its words start
 * with a coin Auni knows, else by its kind's glyph. Several say how many. Watches that run a
 * routine the same answer saved are that routine (`routine`): its name and the repeat glyph, and
 * no more; when it runs is in the words above it, and a tap away in the sheet.
 *
 *   ( (S)  Solana falls below $140            > )
 *   ( [~]  Friday check                       > )
 */
export function WatchingLine({
  threadId,
  automationIds,
  routine,
}: {
  readonly threadId: ThreadId;
  readonly automationIds: readonly AutomationRuleId[];
  /** The routine these watches run, saved in the same answer: its name. */
  readonly routine?: string;
}) {
  const [open, setOpen] = useState(false);
  const scope = { threadId };
  const watches = useWatches(scope).data;
  const mine = watches?.filter(({ id }) => automationIds.includes(id));
  const on = mine ? mine.filter(({ status }) => status === "active") : null;
  const only = automationIds.length === 1 ? mine?.[0] : undefined;
  const paused = on?.length === 0;
  const many = on !== null && on.length > 1 ? on.length : null;
  const coin = only && !routine ? watchedCoin(only) : null;

  const shown = routine
    ? routine
    : only
      ? only.description
      : paused
        ? "Paused"
        : many
          ? `${many} watches`
          : "Watching";
  const when = routine ? (mine ?? []).map(scheduleOf).find((said) => said !== null) : null;
  const said = routine
    ? `${routine}${when ? `, ${when}` : ""}`
    : only
      ? `${paused ? "Paused" : "Watching"}: ${only.description}`
      : shown;
  const source = only?.source ?? mine?.[0]?.source ?? "";

  return (
    <>
      <KeptChip
        label={said}
        mark={
          routine ? (
            <Repeat aria-hidden className="size-4 text-ink" strokeWidth={2.25} />
          ) : coin ? (
            <LogoImage
              src={coin.logoUrl}
              size={20}
              className={cn(paused && "opacity-55 grayscale")}
              fallback={<WatchGlyph watch={{ source }} className="size-4 text-ink" />}
            />
          ) : (
            <WatchGlyph
              watch={{ source }}
              className={cn("size-4", paused ? "text-ink-3" : "text-ink")}
            />
          )
        }
        title={shown}
        under={paused && !routine ? "Paused" : undefined}
        muted={paused}
        onOpen={() => setOpen(true)}
      />
      <WatchSheet scope={scope} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * Something Auni keeps, under the words that made it (a watch, a routine): a wash stub as wide as
 * what it says, a step smaller than a move's receipt, its mark, its name and, when it has one, a
 * quiet line under it, and a chevron: a tap opens its sheet. A long name wraps rather than losing
 * its end.
 */
function KeptChip({
  mark,
  title,
  under,
  label,
  muted = false,
  onOpen,
}: {
  readonly mark: ReactNode;
  readonly title: string;
  readonly under?: string;
  /** All of it, for a screen reader. */
  readonly label: string;
  readonly muted?: boolean;
  readonly onOpen: () => void;
}) {
  return (
    <button
      aria-haspopup="dialog"
      aria-label={label}
      className="my-1 flex min-h-11 w-fit max-w-full min-w-0 cursor-pointer items-center gap-3 rounded-field bg-wash py-2.5 ps-4 pe-3 text-start text-ui transition-colors hover:bg-ink/8 focus-ring"
      data-slot="watching"
      onClick={onOpen}
      type="button"
    >
      <span aria-hidden className="flex size-5 flex-none items-center justify-center">
        {mark}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn(muted ? "text-ink-2" : "text-ink")}>{title}</span>
        {under ? <span className="text-caption text-ink-2">{under}</span> : null}
      </span>
      <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
    </button>
  );
}

/**
 * The coin a watch is on, when its words start with one Auni knows by name or symbol: a price
 * watch's words lead with what it watches ("Solana falls below $140", "ETH falls below $2,000"),
 * as the watch tool asks. Null for anything else: its words stand as they are.
 */
function watchedCoin(watch: Pick<AutomationWire, "description">) {
  const first = /^[\p{L}\p{N}]+/u.exec(watch.description.trim())?.[0];
  return first ? knownAsset(first) : null;
}

/**
 * When a clock watch runs, in its own words: the clock source has the agent start a watch's words
 * with when, then a colon ("Every Friday at 5:00 pm: the week's check"). Null for any other.
 */
function scheduleOf(watch: Pick<AutomationWire, "source" | "description">): string | null {
  if (watch.source !== "clock") return null;
  const [when, ...rest] = watch.description.split(":");
  // "5:00 pm" has a colon of its own: the schedule runs to the last colon before the words.
  const said =
    rest.length > 1 ? `${when}:${rest.slice(0, -1).join(":")}` : rest.length ? when : null;
  return said?.trim() || null;
}
