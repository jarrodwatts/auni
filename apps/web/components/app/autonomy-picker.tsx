"use client";

import type { ThreadActMode } from "@auni/shared";
import { Hand, Minus, Plus, Zap } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import { ComposerControl } from "@/components/app/composer-control";
import {
  BoxAnchor,
  ComposerPopoverContent,
  isComposerShortcut,
  type BoxSheet,
} from "@/components/app/composer-popover";
import { HoldPill } from "@/components/cards/dock/hold-pill";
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
 * How much of Auto's budget is spent, as a ring round the chip's bolt: a hairline track, inked
 * clockwise from the top for the share spent. Nothing spent, the track alone.
 */
function BudgetRing({ used }: { readonly used: number }) {
  const share = Math.max(0, Math.min(1, used));
  const r = 14;
  const around = 2 * Math.PI * r;
  return (
    <svg
      aria-hidden
      viewBox="0 0 32 32"
      className="pointer-events-none absolute inset-0 size-8 -rotate-90"
    >
      <circle cx="16" cy="16" r={r} fill="none" className="stroke-ink/12" strokeWidth="2" />
      {share > 0 ? (
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          className="stroke-ink"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${share * around} ${around}`}
        />
      ) : null}
    </svg>
  );
}

/** The chip's words: "Ask first" or "Auto"; Auto's budget is one tap away, in its sheet. */
export function spendingLabel(spending: Spending): string {
  return spending.actMode === "within_limits" ? "Auto" : "Ask first";
}

/**
 * What a take may spend on its own: Ask first, or Auto within a dollar budget. Ask first applies
 * the moment it's picked (asking is never the risk). Auto lets money move unasked, so it applies
 * only by the hold every money move takes: picking it shows its budget, and "Hold to turn on
 * Auto" grants it. Closed to its two choices, the sheet is one floating wash track; opened on
 * Auto it is a sheet of the budget as one figure stepped by − and +, and what it has left. What
 * Auto never does alone is said where it is granted, over the hold, and nowhere else.
 *
 *   ( hand Ask first | bolt Auto )
 *               Budget
 *         (-)   $4,000   (+)
 *   ===========---------------
 *                   $1,300 left
 *   Withdrawals, bridges and perps still ask first    \  only while there is something to
 *   [       Hold to update       ]                    /  grant: the figure moved, or Auto is new
 *
 * In the reply box (`box` says where its sheet stands) the chip is the hand and its words, quiet,
 * or on Auto the bolt and its word lifted out of the wash: the setting that isn't the default is
 * the one that stands out.
 */
export function AutonomyPicker({
  actMode,
  budgetUsd,
  freeBudgetUsd,
  threadTitle,
  onChange,
  disabled = false,
  box,
  side = "bottom",
  shortcut = false,
  bare = false,
}: {
  readonly actMode: ThreadActMode;
  readonly budgetUsd: string;
  /** What's left of an Auto budget, in a chat that has spent some. */
  readonly freeBudgetUsd?: string | null;
  readonly threadTitle?: string;
  /** Ask first comes without a budget, so the one Auto had stays for next time. */
  readonly onChange: (next: {
    readonly actMode: ThreadActMode;
    readonly budgetUsd?: string;
  }) => void | Promise<void>;
  readonly disabled?: boolean;
  /** In the reply box, and where its sheet stands (BoxSheet). */
  readonly box?: BoxSheet;
  /** Outside a box (a chat's details card, at the chat's top), the side its sheet opens to. */
  readonly side?: "top" | "bottom";
  /** Opens with Ctrl+Shift+A (Cmd on a Mac): the box's own chip, not a second copy elsewhere. */
  readonly shortcut?: boolean;
  /**
   * Its mark alone (a chat's one-line box): the hand, or on Auto the bolt in a ring of how much
   * of its budget is spent. Its words are its label and tooltip.
   */
  readonly bare?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const auto = actMode === "within_limits";
  const [preview, setPreview] = useState<ThreadActMode>(actMode);
  const [typed, setTyped] = useState(typedBudget(FIRST_BUDGET));
  const chip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!shortcut || disabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!isComposerShortcut(event, "a")) return;
      event.preventDefault();
      setOpen((was) => {
        if (!was) reset();
        return !was;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /** Every opening starts from what's set, not from what was last tried. */
  function reset() {
    setPreview(actMode);
    // Paused to Ask first, a chat keeps the budget Auto had, and offers it again.
    const n = Number(budgetUsd);
    setTyped(typedBudget(Number.isFinite(n) && n > 0 ? n : FIRST_BUDGET));
  }

  const budget = budgetFrom(typed);
  const label = spendingLabel({ actMode, budgetUsd });
  // Auto already on at this very budget: there is nothing to hold for.
  const unchanged = auto && budget !== null && Number(budget) === Number(budgetUsd);

  const chooseAskFirst = () => {
    setOpen(false);
    if (auto) void onChange({ actMode: "ask_first" });
  };

  const turnOn = () => {
    if (!budget || unchanged) return;
    setOpen(false);
    void onChange({ actMode: "within_limits", budgetUsd: budget });
  };

  const pick = (mode: ThreadActMode) => {
    if (mode === "ask_first") chooseAskFirst();
    else setPreview("within_limits");
  };

  // What Auto has spent of the budget it has now, once core has said what's left of it.
  const left = auto && freeBudgetUsd != null ? Number(freeBudgetUsd) : null;
  const used = left === null ? 0 : Math.max(0, Number(budgetUsd) - left);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) reset();
        setOpen(next);
      }}
    >
      {box ? <BoxAnchor chip={chip} /> : null}
      <Popover.Trigger asChild ref={chip}>
        <ComposerControl
          disabled={disabled}
          on={Boolean(box) && auto}
          data-testid="autonomy-picker"
          data-mode={auto ? "auto" : "ask"}
          aria-haspopup="dialog"
          aria-label={`${label}. What ${threadTitle ? `"${threadTitle}"` : "this take"} may spend on its own.`}
        >
          {bare && auto ? (
            <BudgetRing used={Number(budgetUsd) > 0 ? used / Number(budgetUsd) : 0} />
          ) : null}
          {auto ? <Zap aria-hidden className="text-current" /> : <Hand aria-hidden />}
          {bare ? null : <span className="truncate">{label}</span>}
        </ComposerControl>
      </Popover.Trigger>
      <ComposerPopoverContent
        box={box}
        align="start"
        aria-label="Spending"
        className={cn(
          "sm:w-88",
          // Its two choices alone are one wash track, floating; Auto's budget, a sheet.
          preview === "within_limits" ? "rounded-sheet p-2" : "rounded-full bg-wash p-1",
        )}
        {...(box ? {} : { side })}
      >
        <div className="flex flex-col">
          <Choices preview={preview} onPick={pick} bare={preview !== "within_limits"} />
          {preview === "within_limits" ? (
            // Nothing here submits: Auto is granted only by the hold.
            <form className="flex flex-col pt-6" onSubmit={(event) => event.preventDefault()}>
              {/* Where a bar of what's spent follows the figure, it is the line under it. */}
              <BudgetDial typed={typed} onType={setTyped} cue={used === 0} />
              {used > 0 ? (
                <Left used={used} budget={budget === null ? null : Number(budget)} />
              ) : null}
              {/* Auto at the budget it already has offers nothing to grant: the hold, and what Auto
                  still asks for, come once the figure moves, never as a faint grey pill. */}
              {unchanged ? (
                <span aria-hidden className="h-4" />
              ) : (
                <>
                  <p className="mt-6 text-center text-caption text-ink-2">
                    Withdrawals, bridges and perps still ask first
                  </p>
                  <HoldPill
                    verb={auto ? "update" : "turn on Auto"}
                    doing={auto ? "Updating" : "Turning on"}
                    disabled={!budget}
                    onSend={turnOn}
                    className="mt-3 w-full"
                  />
                </>
              )}
            </form>
          ) : null}
        </div>
      </ComposerPopoverContent>
    </Popover.Root>
  );
}

/**
 * Ask first | Auto: one wash track, the one shown a flat white segment in it (`bare`: the sheet
 * is the track). ←/→ move between them.
 */
function Choices({
  preview,
  onPick,
  bare = false,
}: {
  readonly preview: ThreadActMode;
  readonly onPick: (mode: ThreadActMode) => void;
  readonly bare?: boolean;
}) {
  // Ask first applies at once; Auto only shows its budget, so an arrow onto it shows it too.
  const onKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const mode: ThreadActMode = event.key === "ArrowLeft" ? "ask_first" : "within_limits";
    event.currentTarget.querySelector<HTMLElement>(`[data-mode="${mode}"]`)?.focus();
    if (mode === "within_limits") onPick(mode);
  };
  return (
    <div
      role="radiogroup"
      aria-label="Spending"
      onKeyDown={onKey}
      className={cn("flex rounded-full", !bare && "bg-wash p-1")}
    >
      <Choice mode="ask_first" checked={preview === "ask_first"} onPick={onPick}>
        <Hand aria-hidden />
        Ask first
      </Choice>
      <Choice mode="within_limits" checked={preview === "within_limits"} onPick={onPick}>
        <Zap aria-hidden />
        Auto
      </Choice>
    </div>
  );
}

function Choice({
  mode,
  checked,
  onPick,
  children,
}: {
  readonly mode: ThreadActMode;
  readonly checked: boolean;
  readonly onPick: (mode: ThreadActMode) => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      data-mode={mode}
      tabIndex={checked ? 0 : -1}
      onClick={() => onPick(mode)}
      className={cn(
        "auni-touch-target inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-ui font-medium whitespace-nowrap transition-[background-color,color] duration-150 ease-standard focus-ring-inset [&_svg]:size-4",
        checked ? "bg-raised text-ink" : "text-ink-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/**
 * The budget as one figure, Halo's money at 44, stepped by − and + through BUDGET_STEPS or
 * typed over: one way to set one number (Auto, picked over it, and the hold under it, name it). − and + stand at fixed places
 * either side, so a run of presses never chases a figure that widens. ↑/↓ in the figure step it
 * too.
 */
function BudgetDial({
  typed,
  onType,
  cue,
}: {
  readonly typed: string;
  readonly onType: (typed: string) => void;
  /** A faint line under the figure, saying it takes typing. */
  readonly cue: boolean;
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
      <div className="flex w-full max-w-80 items-center justify-between gap-2">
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
        {/* A faint line under the figure says it takes typing; ink while it has the caret. */}
        <span
          className={cn(
            "relative flex min-w-0 cursor-text items-baseline justify-center text-money text-ink",
            cue &&
              "after:pointer-events-none after:absolute after:inset-x-0.5 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-hairline after:transition-colors focus-within:after:bg-ink-3",
          )}
        >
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
 * What Auto has left of its budget, drawn as a bar under the figure: spent in ink, the rest the
 * empty track, and what's left named under it (what was spent already shows in the chat, as its
 * moves). Typing a new budget moves what's left, not what's spent.
 */
function Left({ used, budget }: { readonly used: number; readonly budget: number | null }) {
  const left = budget === null ? null : Math.max(0, budget - used);
  const share = budget ? Math.min(1, used / budget) : 1;
  return (
    <div className="mt-6 flex flex-col gap-2">
      <div aria-hidden className="h-1 overflow-hidden rounded-full bg-hairline">
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-200 ease-standard"
          style={{ width: `${share * 100}%` }}
        />
      </div>
      {left === null ? null : (
        <p className="text-right text-caption text-ink-2 tabular-nums">
          {formatBudget(left)} left
          <span className="sr-only"> of {formatBudget(budget ?? 0)}</span>
        </p>
      )}
    </div>
  );
}
