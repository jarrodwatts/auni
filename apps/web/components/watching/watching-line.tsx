"use client";

import {
  knownAsset,
  type AutomationRuleId,
  type AutomationWire,
  type ThreadId,
} from "@auni/shared";
import { Repeat } from "lucide-react";
import { useState, type ReactNode } from "react";

import { LogoImage } from "@/components/brand/marks";
import { cn } from "@/lib/utils";

import { useWatches } from "./use-watches";
import { WatchGlyph } from "./watch-icon";
import { WatchSheet } from "./watch-sheet";

/**
 * What the agent set up to watch in one answer, as one thing under its words, on their edge: the
 * thing Auni now keeps, drawn as every such thing is (`KeptChip`), and opening the watch sheet,
 * where it pauses or goes. A watch on a coin Auni knows is that coin's logo and "Watching Solana":
 * the price it waits for is in the words above it, so the chip shows what, not the number again.
 * A watch on anything else wears its kind's glyph and its own words; several say how many.
 * Watches that run a routine the same answer saved are that routine (`routine`): its name, and
 * under it when it runs, in the clock's words ("Every Friday at 5:00 pm").
 *
 *   ( (S)  Watching Solana )
 *   ( [~]  Friday check            )
 *   (      Every Friday at 5:00 pm )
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
    : coin
      ? paused
        ? `${coin.name}, paused`
        : `Watching ${coin.name}`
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
        under={when ?? undefined}
        muted={paused}
        onOpen={() => setOpen(true)}
      />
      <WatchSheet scope={scope} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * Something Auni keeps, under the words that made it (a watch, a routine): a wash stub as wide as
 * what it says, a step smaller than a move's receipt, as a change to Auni that took is (`fitted`
 * in receipt-row.tsx), its mark, its name and, when it has one, a quiet line under it. A tap
 * anywhere on it opens its sheet, as a tap on any stub in the thread opens what it holds: none
 * wears a chevron (receipts-2 council: the one stub with one read as another kind of thing). A
 * long name wraps rather than losing its end.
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
      className="my-1 flex min-h-11 w-fit max-w-full min-w-0 cursor-pointer items-center gap-3 rounded-field bg-wash px-4 py-2.5 text-start text-ui transition-colors hover:bg-ink/8 focus-ring"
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
