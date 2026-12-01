"use client";

import type { AppWire } from "@auni/shared";
import { LoaderCircle, LockKeyhole, Power } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CoreApiError } from "@/lib/core";
import { useSwitchApp } from "@/lib/data/apps";

import { keysFirst, waitingFor } from "./app-standing";
import { turningOff } from "./turning-off";

/**
 * An app's switch, and what pressing it off asks first. Off, Auni is offered none of the app and
 * it stops listening; what the owner has there stays theirs and stays in the portfolio. With
 * money there it first asks, with what off does to that money beside the answers; where off
 * would be unsafe (leveraged positions only its own tools can close) it says why, with the way
 * out. `useTurning` holds that moment, `SwitchRow` draws the switch and `DecisionPanel` what it asks.
 * `AppSwitch` is the two in one place, the decision in the row's, as Settings draws it; an app's
 * sheet places them itself.
 */
export interface Turning {
  /** What the sheet asks before anything changes, while it asks. */
  readonly decision: Decision | null;
  readonly pending: boolean;
  /** The last try didn't reach core, so nothing changed. */
  readonly failed: boolean;
  /** The switch was pressed (or "Turn off" picked from a menu). */
  readonly flip: (on: boolean) => void;
  /** The way back: nothing changes. */
  readonly keep: () => void;
  /** Turn it off now, money there or not. */
  readonly confirm: () => void;
}

type Decision =
  | { readonly kind: "question"; readonly title: string; readonly outcome: string }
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
    },
    confirm: () => void turn(false),
  };
}

/**
 * The switch as one row of a stage: the power mark, the app's name (what it switches, as a
 * settings row names its thing; the switch says on or off itself), and the switch. While it
 * can't be turned off, the mark is a lock and the switch holds still. What on or off means, and
 * what it still waits for, is one hover away and read after the switch's name. Whoever draws it
 * puts it in a stage (`Group`).
 *
 *   | (⏻) Its name                       (==) |
 */
export function SwitchRow({
  app,
  name,
  turning,
  locked = false,
}: {
  readonly app: AppWire;
  readonly name: string;
  readonly turning: Turning;
  /** It can't be turned off now, and the sheet says why. */
  readonly locked?: boolean;
}) {
  // On with something still missing, its keys too, is still on: what it waits for is said with
  // what on means, never in the switch's place.
  const waits = app.on ? waitingFor(app) : null;
  const means = waits
    ? `${waits.says}. ${waits.under}`
    : app.on
      ? `Auni can use ${name} when it helps`
      : `Auni won't use ${name}. Anything you hold there stays yours.`;
  const Mark = locked ? LockKeyhole : Power;
  return (
    <div className="flex min-h-12 items-center gap-3 px-4 py-2 sm:min-h-11">
      <Mark aria-hidden className="size-4 flex-none text-ink-3" />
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
        disabled={turning.pending || locked}
        onCheckedChange={turning.flip}
        data-testid="app-switch"
      />
    </div>
  );
}

/**
 * What pressing the switch asks, as a part of a stage, left like the rows round it: its line
 * (the question, or why it must stay on, in core's words), what off does to the money there
 * under it, and the two answers as equal halves, the way back first. It takes the focus as it
 * opens, so the keyboard stays where the owner is.
 *
 *   | Turn off?                              |
 *   | Your money stays where it is           |
 *   | [    Keep on    ] [     Turn off     ]  |
 */
export function DecisionPanel({
  decision,
  turning,
  busy,
  onAsk,
}: {
  readonly decision: Decision;
  readonly turning: Turning;
  /** A chat is starting, so nothing else may. */
  readonly busy: boolean;
  /** Starts a chat with this message. */
  readonly onAsk: (prompt: string) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);
  const { pending } = turning;
  const working = pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null;
  return (
    <div
      ref={panel}
      tabIndex={-1}
      role="alert"
      data-testid={decision.kind === "question" ? "app-switch-question" : "app-switch-refused"}
      className="flex flex-col gap-3.5 p-4 outline-none"
    >
      <p className="flex flex-col">
        <span className="text-body font-medium text-pretty text-ink sm:text-ui">
          {decision.kind === "question" ? decision.title : decision.why}
        </span>
        {decision.kind === "question" ? (
          <span className="text-ui text-ink-2">{decision.outcome}</span>
        ) : null}
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="secondary" className={ON_WASH} disabled={pending} onClick={turning.keep}>
          Keep on
        </Button>
        {decision.kind === "question" ? (
          <Button disabled={pending} onClick={turning.confirm}>
            {working}
            {pending ? "Turning off" : "Turn off"}
          </Button>
        ) : decision.fix ? (
          // A chat that plans the close, whose move is a card of its own to hold.
          <Button disabled={busy} onClick={() => onAsk(decision.fix!)}>
            Close first
          </Button>
        ) : (
          <Button disabled={pending} onClick={turning.confirm}>
            {working}
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

/** That a try didn't reach core, under the row or the decision it came from. */
export function TurnFailed({ turning }: { readonly turning: Turning }) {
  return turning.failed ? (
    <p role="alert" className="px-4 pb-3 text-caption text-danger">
      That didn&apos;t reach Auni, so nothing changed. Try again.
    </p>
  ) : null;
}

/** The other way's pill on the stage's wash: raised out of it, as a field there is. */
const ON_WASH = "bg-raised hover:bg-raised/70";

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
