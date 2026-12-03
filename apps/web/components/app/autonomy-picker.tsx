"use client";

import type { ThreadActMode } from "@auni/shared";
import { ChevronDown, Hand, Info, Minus, Plus, Zap } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useId, useRef, useState } from "react";

import { ComposerControl } from "@/components/app/composer-control";
import {
  BoxAnchor,
  ComposerPopoverContent,
  isComposerShortcut,
  useSheetRoom,
  type BoxSheet,
} from "@/components/app/composer-popover";
import { HoldPill } from "@/components/cards/dock/hold-pill";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** What a chat may spend on its own: Ask first, or Auto within a dollar budget. */
export interface Spending {
  readonly actMode: ThreadActMode;
  readonly budgetUsd: string;
}

/** A new take starts on Ask first; Auto, once picked, offers this budget first. */
export const ASK_FIRST: Spending = { actMode: "ask_first", budgetUsd: "0" };

const MAX_BUDGET = 1_000_000;
const FIRST_BUDGET = 500;

/**
 * The budgets − and + step through: round amounts an owner would pick, each about twice the last.
 * Typing sets any other.
 */
const BUDGET_STEPS = [
  10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000,
  1_000_000,
] as const;

/** The budget one step down or up from `usd`, or null past either end. */
export function stepBudget(usd: number, way: -1 | 1): number | null {
  const next =
    way === 1
      ? BUDGET_STEPS.find((step) => step > usd)
      : BUDGET_STEPS.findLast((step) => step < usd);
  return next ?? null;
}

/** "$500", "$1,000", "$12.50": a budget as the owner reads it. */
export function formatBudget(usd: string | number): string {
  const n = typeof usd === "number" ? usd : Number(usd);
  if (!Number.isFinite(n) || n <= 0) return "$0";
  const cents = n % 1 === 0 ? 0 : 2;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: cents })}`;
}

/** A budget as the dial shows it, ready to be typed over: "4,000", "12.5". */
function typedBudget(usd: number): string {
  return usd.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/**
 * The budget typed in the box as core takes it ("1000", "12.5"), or null for one it can't be: not
 * a number, nothing, or over a million. A leading $ and commas between thousands are the owner's
 * to type; a comma anywhere else ("50,00", a decimal comma) is no budget, never a bigger one.
 */
export function budgetFrom(typed: string): string | null {
  const plain = /^\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s*$/u.exec(typed);
  if (!plain) return null;
  const n = Number(`${plain[1]!.replaceAll(",", "")}${plain[2] ?? ""}`);
  return n > 0 && n <= MAX_BUDGET ? String(n) : null;
}

/** Spending's one mark: a hand for Ask first, a bolt for Auto. */
function SpendingIcon({ auto }: { readonly auto: boolean }) {
  return auto ? <Zap aria-hidden /> : <Hand aria-hidden />;
}

/**
 * The chip's words, the same in a new take's box and a chat's: "Ask first", or "Auto" and the
 * budget the hold granted ("Auto $500"), the one fact the owner carries from the hold. The chip
 * is the only place it is said until its sheet is opened.
 */
export function spendingLabel(spending: Spending): string {
  return spending.actMode === "within_limits"
    ? `Auto ${formatBudget(spending.budgetUsd)}`
    : "Ask first";
}

/** What Auto never does alone, one tap from where it is granted. */
const STILL_ASKS = "Withdrawals, bridges and perps still ask first";

/**
 * What a hold on the sheet grants, said on its pill: Auto itself, or Auto's budget moved up or
 * down from the one it has, which the chip under the sheet still says ("Hold to raise from
 * $4,000" over a figure of $5,000), so the draft and what is set never read as two budgets
 * (2026-12-03 council); never a bare "update" the owner has to work out.
 */
export function grants(auto: boolean, budget: string | null, now: string): string {
  if (!auto) return "turn on Auto";
  if (budget === null) return "set budget";
  return `${Number(budget) < Number(now) ? "lower" : "raise"} from ${formatBudget(now)}`;
}

/**
 * What a take may spend on its own: Ask first, or Auto within a dollar budget, as a chip in its
 * reply box, a new take's and a chat's alike, and nowhere else. Ask first applies the moment it's
 * picked (asking is never the risk). Auto lets money move unasked, so it applies only by the
 * hold every money move takes (SpendingChoices).
 *
 * The chip is the hand and "Ask first", quiet, or on Auto the bolt, "Auto" and its budget lifted
 * out of the wash: the setting that isn't the default is the one that stands out, and says what
 * it may spend. A chevron says it opens, as the AI's chip does, so Auto never reads as a badge
 * with no way back. Its sheet is every chip's (ComposerPopoverContent): one width, centred on
 * the box, under a new take's and over a chat's (BoxSheet).
 */
export function AutonomyPicker({
  actMode,
  budgetUsd,
  freeBudgetUsd,
  threadTitle,
  onChange,
  disabled = false,
  box,
  shortcut = false,
}: SpendingProps & {
  readonly threadTitle?: string;
  readonly disabled?: boolean;
  /** Where its sheet stands off the reply box it sits in (BoxSheet). */
  readonly box: BoxSheet;
  /** Opens with Ctrl+Shift+A (Cmd on a Mac): the box's own chip, not a second copy elsewhere. */
  readonly shortcut?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const auto = actMode === "within_limits";
  const chip = useRef<HTMLButtonElement>(null);
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);
  // What the box stands under makes room for the sheet: a chat's thread, as for a docked money
  // sheet; a new take's question, on a phone.
  useSheetRoom(chip, sheet, box);

  useEffect(() => {
    if (!shortcut || disabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!isComposerShortcut(event, "a")) return;
      event.preventDefault();
      setOpen((was) => !was);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, shortcut]);

  const label = spendingLabel({ actMode, budgetUsd });
  // What Auto has left, for a screen reader: the chip shows the budget, its sheet the rest.
  const left = auto && freeBudgetUsd != null ? `, ${formatBudget(freeBudgetUsd)} left` : "";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <BoxAnchor chip={chip} />
      <Popover.Trigger asChild ref={chip}>
        <ComposerControl
          disabled={disabled}
          on={auto}
          data-testid="autonomy-picker"
          data-mode={auto ? "auto" : "ask"}
          aria-haspopup="dialog"
          aria-label={`${label}${left}. What ${threadTitle ? `"${threadTitle}"` : "this take"} may spend on its own.`}
        >
          <SpendingIcon auto={auto} />
          <span className="truncate tabular-nums">{label}</span>
          <ChevronDown aria-hidden className="-ms-0.5 size-3.5 text-ink-3" />
        </ComposerControl>
      </Popover.Trigger>
      <ComposerPopoverContent
        ref={setSheet}
        box={box}
        aria-label="Spending"
        data-spending-sheet=""
        className="flex flex-col rounded-sheet p-4"
      >
        <SpendingChoices
          actMode={actMode}
          budgetUsd={budgetUsd}
          freeBudgetUsd={freeBudgetUsd}
          onChange={onChange}
          onDone={() => setOpen(false)}
        />
      </ComposerPopoverContent>
    </Popover.Root>
  );
}

/** What a take may spend now, and how a change to it is saved. */
interface SpendingProps {
  readonly actMode: ThreadActMode;
  readonly budgetUsd: string;
  /** What's left of an Auto budget, in a chat that has spent some. */
  readonly freeBudgetUsd?: string | null;
  /** Ask first comes without a budget, so the one Auto had stays for next time. */
  readonly onChange: (next: {
    readonly actMode: ThreadActMode;
    readonly budgetUsd?: string;
  }) => void | Promise<void>;
}

/**
 * Spending's sheet, drawn as a money sheet is: one figure and the hold under it, one sheet in a
 * new take and in a chat alike (2026-12-03 council: a new take's was headed "Auto budget (i)", a
 * chat's by the track). It leads with the two ways a take runs, Ask first | Auto, as Halo's
 * segmented track, the raised segment the way it runs now, and what Auto never does alone one
 * tap away on the (i) after it. Ask first is a tap and applies at once; Auto is granted only by
 * the hold under the budget, so its segment, from Ask first, takes the owner to that hold. Under
 * the track the budget, stepped by − and + or typed over, how much of it is spent, and what's
 * left, named under the bar's empty end; a new figure brings the hold that grants it ("Hold to
 * raise from $4,000"), the budget Auto has staying until then. Each opening starts from what is
 * set: it is drawn afresh.
 *
 *     ( [Ask first]|  Auto   ) (i)       (  Ask first |[  Auto  ]) (i)
 *     (-)       $500       (+)         (-)        $5,000        (+)
 *                                      ==============------------   spent, in ink
 *                                                        $2,300 left
 *   [     Hold to turn on Auto     ]   [  Hold to raise from $4,000  ]  <- once the figure moves
 */
function SpendingChoices({
  actMode,
  budgetUsd,
  freeBudgetUsd,
  onChange,
  onDone,
}: SpendingProps & {
  /** The choice is made: the sheet closes. */
  readonly onDone: () => void;
}) {
  const auto = actMode === "within_limits";
  // Paused to Ask first, a chat keeps the budget Auto had, and offers it again.
  const [typed, setTyped] = useState(() => {
    const n = Number(budgetUsd);
    return typedBudget(Number.isFinite(n) && n > 0 ? n : FIRST_BUDGET);
  });
  const budget = budgetFrom(typed);
  // Auto already on at this very budget: there is nothing to hold for.
  const unchanged = auto && budget !== null && Number(budget) === Number(budgetUsd);

  const chooseAskFirst = () => {
    onDone();
    void onChange({ actMode: "ask_first" });
  };

  const turnOn = () => {
    if (!budget || unchanged) return;
    onDone();
    void onChange({ actMode: "within_limits", budgetUsd: budget });
  };

  // What Auto has spent of the budget it has now, once core has said what's left of it.
  const left = auto && freeBudgetUsd != null ? Number(freeBudgetUsd) : null;
  const used = left === null ? 0 : Math.max(0, Number(budgetUsd) - left);

  return (
    <>
      <RunsOn auto={auto} onAskFirst={chooseAskFirst} />
      {/* Nothing here submits: Auto is granted only by the hold. */}
      <form className="flex flex-col pt-3" onSubmit={(event) => event.preventDefault()}>
        <BudgetDial typed={typed} onType={setTyped} />
        {used > 0 ? <Spent used={used} budget={budget === null ? null : Number(budget)} /> : null}
        {/* Auto at the budget it already has offers nothing to grant: the hold comes once the
            figure moves, never as a faint grey pill. */}
        {unchanged ? null : (
          <HoldPill
            verb={grants(auto, budget, budgetUsd)}
            doing={auto ? "Updating" : "Turning on"}
            disabled={!budget}
            onSend={turnOn}
            className="mt-4 w-full"
          />
        )}
      </form>
    </>
  );
}

/**
 * How a take runs, as Halo's segmented track (the board's own): Ask first | Auto, the raised
 * white segment the one it is on, and what Auto never does alone on the (i) after it. Ask first
 * is the way back, never the strong act: a tap (or ← from Auto) applies it and closes the sheet.
 * From Ask first, Auto's segment takes the owner to the hold under the budget, which is what
 * grants it. 40px tall, 44 to a finger.
 */
function RunsOn({ auto, onAskFirst }: { readonly auto: boolean; readonly onAskFirst: () => void }) {
  const segment =
    "auni-touch-target grid place-items-center rounded-full text-body font-medium transition-colors duration-150 ease-standard focus-ring-inset sm:text-ui";
  const on = "bg-raised text-ink shadow-knob";
  const off = "text-ink-2 hover:text-ink";
  const holds = useId();
  return (
    <div className="flex items-center gap-1.5">
      <div
        role="radiogroup"
        aria-label="How this take runs"
        onKeyDown={(event) => {
          if (!auto) return;
          if (event.key !== "ArrowLeft" && event.key !== "ArrowUp" && event.key !== "Home") return;
          event.preventDefault();
          onAskFirst();
        }}
        className="grid h-10 flex-1 grid-cols-2 rounded-full bg-wash p-[3px]"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!auto}
          tabIndex={auto ? -1 : 0}
          data-mode="ask_first"
          onClick={auto ? onAskFirst : undefined}
          className={cn(segment, auto ? off : on)}
        >
          Ask first
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={auto}
          tabIndex={auto ? 0 : -1}
          aria-describedby={auto ? undefined : holds}
          onClick={
            auto
              ? undefined
              : (event) =>
                  event.currentTarget
                    .closest("[data-spending-sheet]")
                    ?.querySelector<HTMLElement>("[data-pill]")
                    ?.focus()
          }
          className={cn(segment, auto ? on : off)}
        >
          Auto
        </button>
      </div>
      <span id={holds} className="sr-only">
        Hold the button under the budget to turn it on.
      </span>
      <Tip tip={STILL_ASKS}>
        <button
          type="button"
          aria-label="What still asks first"
          className="auni-touch-target grid size-6 flex-none place-items-center rounded-full text-ink-3 transition-colors duration-150 ease-standard hover:text-ink focus-ring [&_svg]:size-4"
        >
          <Info aria-hidden />
        </button>
      </Tip>
    </div>
  );
}

/**
 * The budget as one figure, Halo's money at 44, stepped by − and + through BUDGET_STEPS or
 * typed over: one way to set one number. − and + stand in the middle of the room either side of
 * it, so the three read as one control, close to a short figure and giving way to a long one
 * without ever crowding it. ↑/↓ in the figure step it too. Nothing underlines it: − and +, and the
 * caret a tap puts in it, say it changes.
 */
function BudgetDial({
  typed,
  onType,
}: {
  readonly typed: string;
  readonly onType: (typed: string) => void;
}) {
  const now = Number(budgetFrom(typed) ?? 0);
  // From a figure that is no budget, either way lands on the first one offered.
  const toward = (way: -1 | 1) => (now > 0 ? stepBudget(now, way) : FIRST_BUDGET);
  const step = (way: -1 | 1) => {
    const next = toward(way);
    if (next !== null) onType(typedBudget(next));
  };
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Lower the budget"
        disabled={toward(-1) === null}
        onClick={() => step(-1)}
        className="justify-self-center"
      >
        <Minus aria-hidden />
      </Button>
      <span className="flex min-w-0 cursor-text items-baseline justify-center text-money text-ink">
        <span aria-hidden>$</span>
        <input
          aria-label="Budget in dollars"
          value={typed}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={now === 0 || undefined}
          onChange={(event) => onType(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            step(event.key === "ArrowUp" ? 1 : -1);
          }}
          className="max-w-full min-w-[1ch] bg-transparent p-0 text-left text-money text-ink caret-auni outline-none field-sizing-content aria-invalid:text-ink-3"
        />
      </span>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Raise the budget"
        disabled={toward(1) === null}
        onClick={() => step(1)}
        className="justify-self-center"
      >
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

/**
 * How much of Auto's budget is spent, as a gauge under the figure, read as every gauge in Halo
 * is: what's spent fills the track in ink from its start, what's left is the empty rest, named
 * under that end (what was spent already shows in the chat, as its moves). A new budget typed
 * moves the end, not what's spent, and what's left with it.
 *
 *   ==============--------------
 *                    $2,300 left
 */
function Spent({ used, budget }: { readonly used: number; readonly budget: number | null }) {
  const left = budget === null ? null : Math.max(0, budget - used);
  const share = budget ? Math.min(1, used / budget) : 1;
  return (
    <div className="mt-5 flex flex-col gap-2">
      <div aria-hidden className="h-1 overflow-hidden rounded-full bg-hairline">
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-200 ease-standard"
          style={{ width: `${share * 100}%` }}
        />
      </div>
      {left === null ? null : (
        <p className="text-end text-caption tracking-normal text-ink-2 tabular-nums">
          {formatBudget(left)} left
          <span className="sr-only"> of {formatBudget(budget ?? 0)}</span>
        </p>
      )}
    </div>
  );
}
