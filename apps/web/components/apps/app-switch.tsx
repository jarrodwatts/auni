"use client";

import type { AppWire } from "@auni/shared";
import { Info, LoaderCircle } from "lucide-react";
import { useState, type ReactNode } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
import { Group, SettingRow, Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CoreApiError } from "@/lib/core";
import { useSwitchApp } from "@/lib/data/apps";

import { keysFirst, waitingFor } from "./app-standing";
import { turningOff } from "./turning-off";

/**
 * An app's switch, as a settings row: On or Off (or what it still waits for), and the switch.
 * Off, Auni is offered none of it and it stops listening; what the owner has there stays theirs
 * and stays in the portfolio. So with money there the sheet first asks, and where off would be
 * unsafe (leveraged positions only its own tools can close) it says why and offers the way out.
 * What on or off means is one hover away, and read after the switch's name.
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
  // On with something still missing, its keys too, is said as that, never as ready; and it can
  // still be turned off, money there or not, without giving the keys first.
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

  const refused =
    refusal !== null
      ? { title: `${name} can't be turned off yet`, why: refusal, fix: null }
      : asking && off.kind === "refused"
        ? off
        : null;
  const means =
    waits?.under ??
    (app.on
      ? `Auni can use ${name} when it helps`
      : `Auni won't use ${name}. Anything you hold there stays yours.`);

  // Waiting on keys with nothing there, the key form above is the one thing to do.
  if (keysFirst(app)) return null;
  return (
    <AutoHeight>
      {refused ? (
        <Notice testId="app-switch-refused" title={refused.title} tip={refused.why}>
          {refused.fix ? (
            <Button size="sm" disabled={busy} onClick={() => onAsk(refused.fix)}>
              Plan to close it
            </Button>
          ) : (
            <Button size="sm" disabled={pending} onClick={() => void turn(false)}>
              {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              Try again
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setAsking(false);
              setRefusal(null);
            }}
          >
            Keep on
          </Button>
        </Notice>
      ) : asking && off.kind === "question" ? (
        <Notice testId="app-switch-question" title={off.title} tip={off.says.join(" ")}>
          <Button size="sm" disabled={pending} onClick={() => void turn(false)}>
            {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {pending ? "Turning off" : "Turn it off"}
          </Button>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => setAsking(false)}>
            Keep on
          </Button>
        </Notice>
      ) : (
        <Group>
          <SettingRow
            title={waits?.says ?? (app.on ? "On" : "Off")}
            tip={means}
            control={
              <>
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
              </>
            }
          />
        </Group>
      )}
      {failed ? (
        <p role="alert" className="mt-2 px-1 text-caption text-negative">
          That didn&apos;t reach Auni, so nothing changed. Try again.
        </p>
      ) : null}
    </AutoHeight>
  );
}

/** A quiet alert in place of the switch: what turning it off means, and the two ways on. */
function Notice({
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
      className="flex gap-2.5 rounded-card border border-border px-3.5 py-3 text-ui"
    >
      <Info aria-hidden className="mt-0.5 size-4 flex-none text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <Tip tip={tip}>
          <p className="w-fit font-medium text-ink">
            {title}
            <span className="sr-only">. {tip}</span>
          </p>
        </Tip>
        <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
      </div>
    </div>
  );
}
