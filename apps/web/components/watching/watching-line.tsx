"use client";

import {
  knownAsset,
  type AutomationRuleId,
  type AutomationWire,
  type ThreadId,
} from "@auni/shared";
import { Eye, Repeat } from "lucide-react";
import { useState, type ReactNode } from "react";

import { LogoImage } from "@/components/brand/marks";
import { cn } from "@/lib/utils";

import { useWatches } from "./use-watches";
import { WatchSheet } from "./watch-sheet";

/**
 * What the agent set up to watch in one answer, as one thing under its words, on their edge: the
 * thing Auni now keeps, drawn as every such thing is (`KeptChip`), and opening the watch sheet,
 * where it pauses or goes. The words above already say what it waits for ("set a watch if it
 * dips below $140"), so the chip shows what they don't: that it is on. A watch wears the eye, as
 * it does in the chat's details, says "Watching" (or "Paused"), and ends with the logo of the
 * coin it is on when its words start with one Auni knows; several say how many. The whole of
 * what it waits for is what a screen reader hears, and a tap away. Watches that run a routine
 * the same answer saved are that routine (`routine`): its name, the repeat glyph, and when it
 * runs, short, in quiet ink.
 *
 *   ( (o) Watching (S) )
 *   ( [~] Friday check  5 pm )   its name says the day already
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

  const shown = routine ? routine : paused ? "Paused" : many ? `${many} watches` : "Watching";
  const when = routine ? (mine ?? []).map(scheduleOf).find((said) => said !== null) : null;
  const schedule = when ? shortSchedule(when, routine) : null;
  const said = routine
    ? `${routine}${when ? `, ${when}` : ""}`
    : only
      ? `${paused ? "Paused" : "Watching"}: ${only.description}`
      : shown;

  return (
    <>
      <KeptChip
        label={said}
        mark={
          routine ? (
            <Repeat aria-hidden className="size-4 text-ink" strokeWidth={2.25} />
          ) : (
            <Eye
              aria-hidden
              className={cn("size-4", paused ? "text-ink-3" : "text-ink")}
              strokeWidth={2.25}
            />
          )
        }
        title={shown}
        end={
          routine ? (
            schedule ? (
              <span className="text-ink-2 tabular-nums">{schedule}</span>
            ) : null
          ) : coin ? (
            <LogoImage
              src={coin.logoUrl}
              size={20}
              className={cn(paused && "opacity-55 grayscale")}
              fallback={null}
            />
          ) : null
        }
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
 * in receipt-row.tsx), its mark, its name and what it ends with (a coin's logo, a routine's
 * time). A tap anywhere on it opens its sheet, as a tap on any stub in the thread opens what it
 * holds: none wears a chevron (receipts-2 council: the one stub with one read as another kind of
 * thing). A long name wraps rather than losing its end.
 */
function KeptChip({
  mark,
  title,
  end,
  label,
  muted = false,
  onOpen,
}: {
  readonly mark: ReactNode;
  readonly title: string;
  /** After its name: a coin's logo, a routine's time. */
  readonly end?: ReactNode;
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
      <span aria-hidden className="flex min-w-0 flex-wrap items-center gap-x-2">
        <span className={cn(muted ? "text-ink-2" : "text-ink")}>{title}</span>
        {end}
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

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

/** When a routine can run, as words say it ("Friday", "Fridays", "Fri") and as a glance does. */
const WHENS: readonly { readonly says: RegExp; readonly short: string }[] = [
  ...DAYS.map((day) => ({
    says: new RegExp(`\\b${day.slice(0, 3)}(?:${day.slice(3)})?s?\\b`, "u"),
    short: `${day[0]!.toUpperCase()}${day.slice(1, 3)}`,
  })),
  { says: /\bweekdays?\b/u, short: "Weekdays" },
  { says: /\bweekends?\b/u, short: "Weekends" },
  { says: /\b(?:every day|daily)\b/u, short: "Daily" },
];

/**
 * When a routine runs, as a glance says it: "Every Friday at 5:00 pm" is "Fri 5 pm", "Every day
 * at 9:30 am" "Daily 9:30 am", "Every weekday at 8:00 am" "Weekdays 8 am". Beside a `name` that
 * says the day already ("Friday check"), only the time: "5 pm". Null when its words say neither a
 * day nor a time this knows: the sentence above and the sheet say it whole.
 */
export function shortSchedule(when: string, name = ""): string | null {
  const words = when.toLowerCase();
  const on = WHENS.find(({ says }) => says.test(words));
  const days = on && !on.says.test(name.toLowerCase()) ? on.short : null;
  const clock = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/u.exec(words);
  const time = clock
    ? `${Number(clock[1])}${clock[2] && clock[2] !== "00" ? `:${clock[2]}` : ""} ${clock[3]}`
    : null;
  return [days, time].filter(Boolean).join(" ") || null;
}
