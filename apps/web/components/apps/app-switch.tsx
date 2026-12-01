"use client";

import type { AppWire } from "@auni/shared";
import { Info, LoaderCircle, Power } from "lucide-react";
import { useState, type ReactNode } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CoreApiError } from "@/lib/core";
import { useSwitchApp } from "@/lib/data/apps";

import { keysFirst, waitingFor } from "./app-standing";
import { turningOff } from "./turning-off";

/**
 * An app's switch, as one row of its sheet's last stage: On or Off, and the switch, always side
 * by side. Off, Auni is offered none of it and it stops listening; what the owner has there stays
 * theirs and stays in the portfolio. So with money there the row first turns into a question,
 * and where off would be unsafe (leveraged positions only its own tools can close) into why,
 * with the way out. What on or off means, and what it still waits for, is one hover away and
 * read after the switch's name. Whoever draws it puts it in a stage (`Group`). Waiting on keys
 * with nothing there, it draws nothing: the key form is the one thing to do.
 *
 *   | (⏻) On                           (==) |       | Turn <app> off? (i)             |
 *                                                   | [  Keep on  ] [  Turn it off  ] |
 */
export function AppSwitch({
  app,
  name,
  busy,
  onAsk,
}: {
  readonly app: AppWire;
  readonly name: string;
  /** A chat is starting, so nothing else may. */
  readonly busy: boolean;
  /** Starts a chat with this message. */
  readonly onAsk: (prompt: string) => void;
}) {
  const switchApp = useSwitchApp();
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  // Core's own words when it turns the switch down: it reads the account afresh as it decides.
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const off = turningOff(app, name);
  // On with something still missing, its keys too, is still on: what it waits for is said with
  // what on means, never in the switch's place; and it can still be turned off, money there or
  // not, without giving the keys first.
  const waits = app.on ? waitingFor(app) : null;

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
  const flip = (on: boolean) => {
    setRefusal(null);
    if (on || off.kind === "free") void turn(on);
    else setAsking(true);
  };
  const keep = () => {
    setAsking(false);
    setRefusal(null);
  };

  const refused =
    refusal !== null
      ? { title: `${name} can't be turned off yet`, why: refusal, fix: null }
      : asking && off.kind === "refused"
        ? off
        : null;
  const means = waits
    ? `${waits.says}. ${waits.under}`
    : app.on
      ? `Auni can use ${name} when it helps`
      : `Auni won't use ${name}. Anything you hold there stays yours.`;

  // Waiting on keys with nothing there, the key form is the one thing to do.
  if (keysFirst(app)) return null;
  return (
    <AutoHeight>
      {refused ? (
        <Ask testId="app-switch-refused" title={refused.title} tip={refused.why}>
          <Button variant="secondary" className={ON_WASH} onClick={keep}>
            Keep on
          </Button>
          {refused.fix ? (
            <Button disabled={busy} onClick={() => onAsk(refused.fix)}>
              Plan to close it
            </Button>
          ) : (
            <Button disabled={pending} onClick={() => void turn(false)}>
              {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              Try again
            </Button>
          )}
        </Ask>
      ) : asking && off.kind === "question" ? (
        <Ask testId="app-switch-question" title={off.title} tip={off.says.join(" ")}>
          <Button variant="secondary" className={ON_WASH} disabled={pending} onClick={keep}>
            Keep on
          </Button>
          <Button disabled={pending} onClick={() => void turn(false)}>
            {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {pending ? "Turning off" : "Turn it off"}
          </Button>
        </Ask>
      ) : (
        <div className="flex min-h-12 items-center gap-3 px-4 py-2 sm:min-h-11">
          <Power aria-hidden className="size-4 flex-none text-ink-3" />
          <Tip tip={means}>
            <span className="min-w-0 flex-1 text-body font-medium text-ink sm:text-ui">
              {app.on ? "On" : "Off"}
            </span>
          </Tip>
          {/* What on or off means, read after the switch's name. */}
          <span id={`app-switch-${app.id}`} className="sr-only">
            {means}
          </span>
          {/* Named for what it turns on and off, not by its state ("On"), which it says itself. */}
          <Switch
            aria-label={name}
            aria-describedby={`app-switch-${app.id}`}
            checked={app.on}
            disabled={pending}
            onCheckedChange={flip}
            data-testid="app-switch"
          />
        </div>
      )}
      {failed ? (
        <p role="alert" className="px-4 pb-3 text-caption text-danger">
          That didn&apos;t reach Auni, so nothing changed. Try again.
        </p>
      ) : null}
    </AutoHeight>
  );
}

/** The other way's pill on the stage's wash: raised out of it, as a field there is. */
const ON_WASH = "bg-raised hover:bg-raised/70";

/**
 * The switch's row turned into a question: its title in the middle (what it means one tap away,
 * on the (i)), and its two answers as equal halves, the way back first.
 */
function Ask({
  testId,
  title,
  tip,
  children,
}: {
  readonly testId: string;
  readonly title: string;
  readonly tip: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className="flex flex-col items-center gap-3 p-4 text-center sm:gap-4 sm:pt-5"
    >
      <Tip tip={tip}>
        <p
          tabIndex={0}
          className="flex w-fit items-center gap-1.5 rounded-full text-body font-medium text-balance text-ink focus-ring sm:text-ui"
        >
          {title}
          <Info aria-hidden className="size-4 flex-none text-ink-3" />
          <span className="sr-only">. {tip}</span>
        </p>
      </Tip>
      <div className="grid w-full grid-cols-2 gap-2.5">{children}</div>
    </div>
  );
}
