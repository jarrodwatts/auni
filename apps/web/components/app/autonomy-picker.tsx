// The menu's layout adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/
// components/chat/ComposerFooterControls.tsx, its permissions section), commit 50a1a636. MIT
// License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import type { ThreadActMode } from "@auni/shared";
import { Hand, Laptop, Zap } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useEffect,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { ComposerControl } from "@/components/app/composer-control";
import { ComposerPopoverContent, isComposerShortcut } from "@/components/app/composer-popover";
import { useMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** What a chat may spend on its own: Ask first, or Auto within a dollar budget. */
export interface Spending {
  readonly actMode: ThreadActMode;
  readonly budgetUsd: string;
}

/** A new take starts on Ask first; Auto, once picked, offers this budget first. */
export const ASK_FIRST: Spending = { actMode: "ask_first", budgetUsd: "0" };

const PRESET_BUDGETS = [100, 250, 500, 1_000] as const;
const MAX_BUDGET = 1_000_000;
const FIRST_BUDGET = "500";

/** "$500", "$1,000", "$12.50": a budget as the owner reads it. */
export function formatBudget(usd: string | number): string {
  const n = typeof usd === "number" ? usd : Number(usd);
  if (!Number.isFinite(n) || n <= 0) return "$0";
  const cents = n % 1 === 0 ? 0 : 2;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: cents })}`;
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

/** The chip's words: "Ask first", "Auto", or, under a new take's box, "Auto up to $500". */
export function spendingLabel(spending: Spending, long = false): string {
  if (spending.actMode !== "within_limits") return "Ask first";
  return long ? `Auto up to ${formatBudget(spending.budgetUsd)}` : "Auto";
}

/**
 * Spending, where T3 keeps its permissions: Ask first, or Auto within a dollar budget. Ask first
 * applies the moment it's picked; Auto only shows its budget, and applies at Turn on, so money
 * never comes to move unasked by a stray press. `strip` is the chip under a new take's box
 * ("Auto up to $500"); `chip` the one in a chat's box, and in its details.
 */
export function AutonomyPicker({
  actMode,
  budgetUsd,
  freeBudgetUsd,
  threadTitle,
  onChange,
  disabled = false,
  trigger = "chip",
  side = "top",
  shortcut = false,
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
  readonly trigger?: "chip" | "strip";
  readonly side?: "top" | "bottom";
  /** Opens with Ctrl+Shift+A (Cmd on a Mac): the box's own chip, not a second copy elsewhere. */
  readonly shortcut?: boolean;
}) {
  const me = useMe();
  const { openSettings } = useAppDialogs();
  const [open, setOpen] = useState(false);
  const auto = actMode === "within_limits";
  const [preview, setPreview] = useState<ThreadActMode>(actMode);
  const [typed, setTyped] = useState(FIRST_BUDGET);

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
    setTyped(Number.isFinite(n) && n > 0 ? String(n) : FIRST_BUDGET);
  }

  const budget = budgetFrom(typed);
  const alwaysOn = me.reach.staysOn.stays;
  const spending: Spending = { actMode, budgetUsd };
  const label = spendingLabel(spending, trigger === "strip");

  const chooseAskFirst = () => {
    setOpen(false);
    if (auto) void onChange({ actMode: "ask_first" });
  };

  const turnOn = () => {
    if (!budget) return;
    setOpen(false);
    void onChange({ actMode: "within_limits", budgetUsd: budget });
  };

  const pick = (mode: ThreadActMode) => {
    if (mode === "ask_first") chooseAskFirst();
    else setPreview("within_limits");
  };

  // ←/→ move between the two, as T3's segments do; Ask first applies, Auto only shows its budget.
  const onSegmentKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const mode: ThreadActMode = event.key === "ArrowLeft" ? "ask_first" : "within_limits";
    event.currentTarget.querySelector<HTMLElement>(`[data-mode="${mode}"]`)?.focus();
    if (mode === "within_limits") setPreview(mode);
  };

  const left = auto && freeBudgetUsd != null ? Number(freeBudgetUsd) : null;
  const spent = Number(budgetUsd);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) reset();
        setOpen(next);
      }}
    >
      <Popover.Trigger asChild>
        <ComposerControl
          size={trigger === "strip" ? "xs" : "sm"}
          disabled={disabled}
          data-testid="autonomy-picker"
          data-mode={auto ? "auto" : "ask"}
          aria-haspopup="dialog"
          aria-label={`${label}. What ${threadTitle ? `"${threadTitle}"` : "this take"} may spend on its own.`}
          className={cn(trigger === "strip" && "ms-auto max-w-[60%]")}
        >
          {/* Auto draws its mark in the words' colour, as T3 marks a mode that isn't the default. */}
          {auto ? (
            <Zap aria-hidden className="text-current" />
          ) : (
            <Hand aria-hidden className={trigger === "strip" ? "text-current" : undefined} />
          )}
          <span className="truncate">{label}</span>
        </ComposerControl>
      </Popover.Trigger>
      <ComposerPopoverContent side={side} aria-label="Spending" className="w-72">
        <div className="grid gap-1.5 px-2 py-1.5">
          <p className="pt-0.5 text-caption font-medium text-muted-foreground">Spending</p>
          <div
            role="radiogroup"
            aria-label="Spending"
            onKeyDown={onSegmentKey}
            className="flex rounded-control bg-segment-track p-0.5"
          >
            <Segment mode="ask_first" checked={preview === "ask_first"} onPick={pick}>
              <Hand aria-hidden />
              Ask first
            </Segment>
            <Segment mode="within_limits" checked={preview === "within_limits"} onPick={pick}>
              <Zap aria-hidden />
              Auto
            </Segment>
          </div>

          {preview === "within_limits" ? (
            <form
              className="grid gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                turnOn();
              }}
            >
              <p className="text-caption text-muted-foreground">
                Perps, bridges and withdrawals still ask
              </p>
              <div
                role="group"
                aria-label="Budget"
                className="flex gap-0.5 rounded-control bg-segment-track p-0.5"
              >
                {PRESET_BUDGETS.map((preset) => {
                  const on = budget !== null && Number(budget) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTyped(String(preset))}
                      className={cn(
                        "auni-touch-target inline-flex h-7 flex-1 items-center justify-center rounded-compact text-ui tabular-nums transition-[background-color,color] duration-150 ease-standard focus-ring-inset sm:h-6 sm:text-caption",
                        on
                          ? "bg-segment text-foreground shadow-control shadow-shade/10"
                          : "text-muted-foreground hover:bg-background/55 hover:text-foreground",
                      )}
                    >
                      {formatBudget(preset)}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Budget in dollars</span>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-touch text-muted-foreground sm:text-ui"
                  >
                    $
                  </span>
                  <input
                    value={typed}
                    inputMode="decimal"
                    autoComplete="off"
                    aria-invalid={budget === null || undefined}
                    onChange={(event) => setTyped(event.target.value)}
                    className={cn(inputClass, "font-mono tabular-nums sm:h-7 ps-6")}
                  />
                </label>
                <Button type="submit" size="xs" disabled={!budget} className="sm:h-7">
                  {auto ? "Update" : "Turn on"}
                </Button>
              </div>
              {left !== null && auto ? (
                // Its own provider: this menu opens from a chat's details too, outside the box.
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p
                        tabIndex={0}
                        className="flex w-fit items-center gap-2 rounded-item text-caption text-muted-foreground tabular-nums focus-ring"
                      >
                        <span className="text-ink">{formatBudget(left)}</span>
                        <span className="relative h-1 w-12 overflow-hidden rounded-full bg-muted-foreground/20">
                          <span
                            className="absolute inset-y-0 left-0 rounded-full bg-ink-soft"
                            style={{
                              width: `${spent > 0 ? Math.max(0, Math.min(100, (left / spent) * 100)) : 0}%`,
                            }}
                          />
                        </span>
                        <span className="sr-only">of {formatBudget(budgetUsd)} left</span>
                      </p>
                    </TooltipTrigger>
                    <TooltipContent>
                      {formatBudget(left)} of {formatBudget(budgetUsd)} left
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : null}
            </form>
          ) : null}

          {!alwaysOn ? (
            <>
              <div aria-hidden className="my-0.5 h-px bg-border" />
              <p className="flex gap-1.5 text-caption text-muted-foreground">
                <Laptop aria-hidden className="mt-px size-3.5 flex-none" />
                <span>
                  Pauses while {me.reach.machine} sleeps.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openSettings("machine");
                    }}
                    className="rounded-item font-medium text-foreground underline-offset-2 hover:underline focus-ring"
                  >
                    Keep on
                  </button>
                </span>
              </p>
            </>
          ) : null}
        </div>
      </ComposerPopoverContent>
    </Popover.Root>
  );
}

/** One half of Ask first | Auto, as T3's segment: raised on the track when it's the one picked. */
function Segment({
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
        "auni-touch-target inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-compact px-2 text-ui whitespace-nowrap transition-[background-color,color] duration-150 ease-standard focus-ring-inset sm:h-6 sm:text-caption [&_svg]:size-3.5",
        checked
          ? "bg-segment text-foreground shadow-control shadow-shade/10"
          : "text-muted-foreground hover:bg-background/55 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
