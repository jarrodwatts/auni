"use client";

import type { AppWire } from "@auni/shared";
import { LoaderCircle, Power } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CoreApiError } from "@/lib/core";
import { useSwitchApp } from "@/lib/data/apps";
import { cn } from "@/lib/utils";

import { keysFirst, waitingFor } from "./app-standing";
import { turningOff } from "./turning-off";

/**
 * An app's switch, and what pressing it off asks first. Off, Auni is offered none of the app and
 * it stops listening; what the owner has there stays theirs and stays in the portfolio. With
 * money there it first asks, with what off does to that money beside the answers; where off
 * would be unsafe (leveraged positions only its own tools can close) it says why, with the way
 * out. `useTurning` holds that moment, `SwitchRow` draws the switch and `DecisionAnswers` the answers
 * to what it asks. `AppSwitch` is the two in one place, the decision in the row's, as Settings
 * draws it. An app's sheet has no switch: "Turn off" waits in its menu and "Turn on" is an off
 * app's one action, and it places the decision's line and answers itself.
 */
export interface Turning {
  /** What the sheet asks before anything changes, while it asks. */
  readonly decision: Decision | null;
  readonly pending: boolean;
  /** The last try didn't reach core, so nothing changed. */
  readonly failed: boolean;
  /** The switch was pressed (or "Turn off" picked from a menu). */
  readonly flip: (on: boolean) => void;
  /** The way back: nothing changes, and nothing it asked or said stays. */
  readonly keep: () => void;
  /** Turn it off now, money there or not. */
  readonly confirm: () => void;
}

/**
 * A refusal's `fix` is there when Auni's own reading named what keeps the app on (its open
 * positions, `app.stays`), which the sheet can then point at; core's refusal on the switch itself
 * has only its words.
 */
export type Decision =
  | { readonly kind: "question"; readonly outcome: string }
  | { readonly kind: "refused"; readonly why: string; readonly fix: string | null };

export function useTurning(app: AppWire, name: string): Turning {
  const switchApp = useSwitchApp();
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  // Core's own words when it turns the switch down: it reads the account afresh as it decides.
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const off = turningOff(app, name);

  const turn = async (on: boolean) => {
    setPending(true);
    setFailed(false);
    try {
      await switchApp(app.id, on);
      setAsking(false);
    } catch (error) {
      if (error instanceof CoreApiError && error.detail) setRefusal(error.detail);
      else setFailed(true);
    } finally {
      setPending(false);
    }
  };
  const decision: Decision | null =
    refusal !== null
      ? { kind: "refused", why: refusal, fix: null }
      : asking && off.kind !== "free"
        ? off
        : null;
  return {
    decision,
    pending,
    failed,
    flip: (on) => {
      setRefusal(null);
      if (on || off.kind === "free") void turn(on);
      else setAsking(true);
    },
    keep: () => {
      setAsking(false);
      setRefusal(null);
      setFailed(false);
    },
    confirm: () => void turn(false),
  };
}

/**
 * The switch as one row of a stage: the power mark, the app's name (what it switches, as a
 * settings row names its thing; the switch says on or off itself), and the switch. What on or off
 * means, and what it still waits for, is one hover away and read after the switch's name.
 * Whoever draws it puts it in a stage (`Group`).
 *
 *   | (⏻) Its name                       (==) |
 */
function SwitchRow({
  app,
  name,
  turning,
}: {
  readonly app: AppWire;
  readonly name: string;
  readonly turning: Turning;
}) {
  // On with something still missing, its keys too, is still on: what it waits for is said with
  // what on means, never in the switch's place.
  const waits = app.on ? waitingFor(app) : null;
  const means = waits
    ? `${waits.says}. ${waits.under}`
    : app.on
      ? `Auni can use ${name} when it helps`
      : `Auni won't use ${name}. Anything you hold there stays yours.`;
  return (
    <div className="flex min-h-12 items-center gap-3 px-4 py-2 sm:min-h-11">
      <Power aria-hidden className="size-4 flex-none text-ink-3" />
      <Tip tip={means}>
        <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
          {name}
        </span>
      </Tip>
      {/* What on or off means, read after the switch's name. */}
      <span id={`app-switch-${app.id}`} className="sr-only">
        {means}
      </span>
      <Switch
        aria-label={name}
        aria-describedby={`app-switch-${app.id}`}
        checked={app.on}
        disabled={turning.pending}
        onCheckedChange={turning.flip}
        data-testid="app-switch"
      />
    </div>
  );
}

/** The one line a decision says: what off does to the money there, or why it must stay on. */
export function decisionLine(decision: Decision): string {
  return decision.kind === "question" ? decision.outcome : decision.why;
}

/**
 * What turning an app off asks, answered: the one thing to do as the ink pill, named for what it
 * does, and the way back as quiet words under it, as a card's Decline is (2026-12-02, Halo
 * council: two equal halves inside the list's stage read as a third row). Where the decision
 * fills a sheet whose round close is the way out, there is no Keep on (`back` false): one way out
 * on every app sheet (apps-2 round 2: Keep on and the close were two). Whoever draws it shows the
 * decision's line where it belongs (under the amount it is about); `says` is what is read aloud
 * as it opens, since it takes the focus, so the keyboard stays where the owner is.
 *
 *   [          Turn off          ]
 *              Keep on                  in a row of Settings; a sheet's close instead
 */
export function DecisionAnswers({
  decision,
  turning,
  busy,
  onAsk,
  says,
  open = 2,
  back = true,
}: {
  readonly decision: Decision;
  readonly turning: Turning;
  /** A chat is starting, so nothing else may. */
  readonly busy: boolean;
  /** Starts a chat with this message. */
  readonly onAsk: (prompt: string) => void;
  /** Read aloud as it opens: the question and its line, which the screen shows elsewhere. */
  readonly says: string;
  /** How many open positions keep it on, when the sheet shows them; unknown reads as several. */
  readonly open?: number;
  /** Keep on under the pill, the way back; false where the sheet's close is. */
  readonly back?: boolean;
}) {
  const answers = useRef<HTMLDivElement>(null);
  useEffect(() => answers.current?.focus(), []);
  const { pending } = turning;
  const working = pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null;
  return (
    <div
      ref={answers}
      tabIndex={-1}
      role="alert"
      data-testid={decision.kind === "question" ? "app-switch-question" : "app-switch-refused"}
      className="flex flex-col items-center gap-1 outline-none"
    >
      <p className="sr-only">{says}</p>
      {decision.kind === "question" ? (
        <Button size="lg" className="w-full" disabled={pending} onClick={turning.confirm}>
          {working}
          {pending ? "Turning off" : "Turn off"}
        </Button>
      ) : decision.fix ? (
        // A chat that plans the close, whose move is a card of its own to hold: never a close at
        // once. Named for where the tap leads, Auni, and what it closes, by name ("Close to turn
        // off" read as closing the sheet, round 4; "Close position" as closing it at once,
        // 2026-12-02, Halo council, apps-2 round 1; "close it" left the thing unnamed, round 2).
        <Button size="lg" className="w-full" disabled={busy} onClick={() => onAsk(decision.fix!)}>
          {open === 1 ? "Ask Auni to close position" : "Ask Auni to close positions"}
        </Button>
      ) : (
        <Button size="lg" className="w-full" disabled={pending} onClick={turning.confirm}>
          {working}
          Try again
        </Button>
      )}
      {back ? (
        <Button
          variant="ghost"
          className="text-ink-2 hover:text-ink"
          disabled={pending}
          onClick={turning.keep}
        >
          Keep on
        </Button>
      ) : null}
    </div>
  );
}

/**
 * What turning an app off asks, as a part of a stage, as Settings draws it: its one line, then
 * the answers.
 *
 *   | Stays in <app>                          |
 *   | [          Turn off          ]          |
 *   |              Keep on                    |
 */
function DecisionPanel({
  decision,
  turning,
  busy,
  onAsk,
}: {
  readonly decision: Decision;
  readonly turning: Turning;
  readonly busy: boolean;
  readonly onAsk: (prompt: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <p aria-hidden className="text-body text-pretty text-ink sm:text-ui">
        {decisionLine(decision)}
      </p>
      <DecisionAnswers
        decision={decision}
        turning={turning}
        busy={busy}
        onAsk={onAsk}
        says={decision.kind === "question" ? `Turn off? ${decision.outcome}` : decision.why}
      />
    </div>
  );
}

/** That a try didn't reach core, under the row, the decision or the action it came from. */
export function TurnFailed({
  turning,
  className = "px-4 pb-3",
}: {
  readonly turning: Turning;
  readonly className?: string;
}) {
  return turning.failed ? (
    <p role="alert" className={cn("text-caption text-danger", className)}>
      That didn&apos;t reach Auni, so nothing changed. Try again.
    </p>
  ) : null;
}

/**
 * An app's switch with what it asks in the row's place, as Settings draws it. Waiting on keys
 * with nothing there, it draws nothing: the key form is the one thing to do.
 */
export function AppSwitch({
  app,
  name,
  busy,
  onAsk,
}: {
  readonly app: AppWire;
  readonly name: string;
  readonly busy: boolean;
  readonly onAsk: (prompt: string) => void;
}) {
  const turning = useTurning(app, name);
  if (keysFirst(app)) return null;
  return (
    <AutoHeight>
      {turning.decision ? (
        <DecisionPanel decision={turning.decision} turning={turning} busy={busy} onAsk={onAsk} />
      ) : (
        <SwitchRow app={app} name={name} turning={turning} />
      )}
      <TurnFailed turning={turning} />
    </AutoHeight>
  );
}
