"use client";

import type { ThreadActMode } from "@auni/shared";
import { ChevronDown, Hand, Info, Minus, Plus, Zap } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useRef, useState } from "react";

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

/** Spending's one mark, wherever it is shown: a hand for Ask first, a bolt for Auto. */
export function SpendingIcon({ auto }: { readonly auto: boolean }) {
  return auto ? <Zap aria-hidden /> : <Hand aria-hidden />;
}

/**
 * The chip's words, the same in a new take's box and a chat's: "Ask first" or "Auto". The budget
 * is the sheet's one figure, said there and in a chat's details, never on the chip too.
 */
export function spendingLabel(spending: Pick<Spending, "actMode">): string {
  return spending.actMode === "within_limits" ? "Auto" : "Ask first";
}

/** What Auto never does alone, one tap from where it is granted. */
const STILL_ASKS = "Withdrawals, bridges and perps still ask first";

/**
 * What a hold on the sheet grants, said on its pill: Auto itself, or Auto's budget moved up or
 * down ("Hold to raise budget"), never a bare "update" the owner has to work out.
 */
export function grants(auto: boolean, budget: string | null, now: string): string {
  if (!auto) return "turn on Auto";
  if (budget === null) return "set budget";
  return Number(budget) < Number(now) ? "lower budget" : "raise budget";
}

/**
 * What a take may spend on its own: Ask first, or Auto within a dollar budget. Ask first applies
 * the moment it's picked (asking is never the risk). Auto lets money move unasked, so it applies
 * only by the hold every money move takes (SpendingChoices).
 *
 * In the reply box (`box` says where its sheet stands) the chip is the hand and its words, quiet,
 * or on Auto the bolt and "Auto" lifted out of the wash: the setting that isn't the default is
 * the one that stands out. Either way a chevron says it opens, as the AI's chip does, so Auto
 * never reads as a badge with no way back. Its sheet is as wide as what it holds: centred under
 * a new take's box, on the hero's one axis, as the figure in it is; over a chat, from the box's
 * end, above its chip (BoxSheet).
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

  const label = spendingLabel({ actMode });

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
          aria-label={`${label}. What ${threadTitle ? `"${threadTitle}"` : "this take"} may spend on its own.`}
        >
          <SpendingIcon auto={auto} />
          <span className="truncate">{label}</span>
          <ChevronDown aria-hidden className="-ms-0.5 size-3.5 text-ink-3" />
        </ComposerControl>
      </Popover.Trigger>
      <ComposerPopoverContent
        ref={setSheet}
        box={box}
        align={box === "under" ? "center" : "end"}
        aria-label="Spending"
        data-spending-sheet=""
        className={cn(
          "flex w-(--radix-popover-trigger-width) flex-col rounded-sheet px-4 pt-4 sm:w-96",
          // Switch to Ask first, as quiet words 48px tall, brings its own room under it.
          auto ? "pb-1" : "pb-4",
        )}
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
 * Spending's choices, the same wherever they open: the box's sheet, or a chat's details folded
 * open under their Spending row (as the AI's are, ModelChoices). Drawn as a money sheet is: a
 * caption, one figure, the hold, and the other way as quiet words under it. One sheet in two
 * states, each row where it is in the other: from Ask first it offers Auto at a budget, stepped
 * by − and + or typed over; once Auto is on, it shows that budget and how much of it is spent,
 * offers a new one by the same hold, what the new one adds or takes away quiet under the figure,
 * and Ask first as the quiet way back. What Auto never does alone is one tap away, on the (i) by
 * the caption, where it is granted and nowhere else. Each opening starts from what is set: it
 * is drawn afresh.
 *
 *          Auto budget (i)                      Auto budget (i)
 *   (-)          $500          (+)      (-)         $5,000         (+)
 *                                                  +$1,000             <- the figure moved
 *                                       ==============--------------   spent, in ink
 *                                                 $2,300 left
 *   [       Hold to turn on Auto        ]  [     Hold to raise budget      ]
 *                                       <- only while there is something to grant: Auto is
 *                                          new, or the figure moved
 *                                               Switch to Ask first   once Auto is on
 */
export function SpendingChoices({
  actMode,
  budgetUsd,
  freeBudgetUsd,
  onChange,
  onDone,
}: SpendingProps & {
  /** The choice is made: a sheet closes. */
  readonly onDone?: () => void;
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
  // What a new figure on Auto would add or take away, against the budget it has now.
  const moved = auto && budget !== null && !unchanged ? Number(budget) - Number(budgetUsd) : null;

  const chooseAskFirst = () => {
    onDone?.();
    if (auto) void onChange({ actMode: "ask_first" });
  };

  const turnOn = () => {
    if (!budget || unchanged) return;
    onDone?.();
    void onChange({ actMode: "within_limits", budgetUsd: budget });
  };

  // What Auto has spent of the budget it has now, once core has said what's left of it.
  const left = auto && freeBudgetUsd != null ? Number(freeBudgetUsd) : null;
  const used = left === null ? 0 : Math.max(0, Number(budgetUsd) - left);

  return (
    <>
      {/* The caption on the sheet's axis, its (i) hung off its end. */}
      <p className="flex h-6 items-center justify-center text-heading text-ink">
        <span className="relative">
          Auto budget
          <span className="absolute start-full top-1/2 ms-1 -translate-y-1/2">
            <Tip tip={STILL_ASKS}>
              <button
                type="button"
                aria-label="What still asks first"
                className="auni-touch-target grid size-6 place-items-center rounded-full text-ink-3 transition-colors duration-150 ease-standard hover:text-ink focus-ring [&_svg]:size-4"
              >
                <Info aria-hidden />
              </button>
            </Tip>
          </span>
        </span>
      </p>
      {/* Nothing here submits: Auto is granted only by the hold. */}
      <form className="flex flex-col pt-3" onSubmit={(event) => event.preventDefault()}>
        <BudgetDial typed={typed} onType={setTyped} />
        {moved === null ? null : (
          <p className="text-center text-ui text-ink-2 tabular-nums">
            {moved < 0 ? "−" : "+"}
            {formatBudget(Math.abs(moved))}
            <span className="sr-only"> on {formatBudget(budgetUsd)}</span>
          </p>
        )}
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
      {auto ? (
        // The way back is never the strong act: quiet words, as Decline is under a move.
        <button
          type="button"
          data-mode="ask_first"
          onClick={chooseAskFirst}
          className={cn(
            "mx-auto flex h-12 min-w-32 items-center justify-center rounded-full px-6 text-body font-medium text-ink-2 transition-colors duration-150 ease-standard hover:text-ink focus-ring sm:text-ui",
            unchanged && "mt-2",
          )}
        >
          Switch to Ask first
        </button>
      ) : null}
    </>
  );
}

/**
 * The budget as one figure, Halo's money at 44, stepped by − and + through BUDGET_STEPS or
 * typed over: one way to set one number (the caption over it, and the hold under it, name it).
 * − and + stand on the sheet's two edges, the hold's own, so a run of presses never chases a
 * figure that widens and the two rows line up. ↑/↓ in the figure step it too. Nothing underlines
 * it: − and +, and the caret a tap puts in it, say it changes.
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
    <div className="flex flex-col items-center">
      <div className="flex w-full items-center justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label="Lower the budget"
          disabled={toward(-1) === null}
          onClick={() => step(-1)}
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
        >
          <Plus aria-hidden />
        </Button>
      </div>
    </div>
  );
}

/**
 * How much of Auto's budget is spent, as a gauge under the figure, read as every gauge in Halo
 * is: what's spent fills the track in ink from its start, what's left is the empty rest, named
 * under it on the sheet's one axis (what was spent already shows in the chat, as its moves). A
 * new budget typed moves the end, not what's spent, and what's left with it.
 *
 *   ==============--------------
 *            $2,300 left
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
        <p className="text-center text-caption tracking-normal text-ink-2 tabular-nums">
          {formatBudget(left)} left
          <span className="sr-only"> of {formatBudget(budget ?? 0)}</span>
        </p>
      )}
    </div>
  );
}
