"use client";

import { useEffect, useState } from "react";

import { subscribeSecondTick } from "@/lib/tick-text";
import { cn } from "@/lib/utils";
import { useRemoteMachine } from "@/lib/where-auni-runs";

import { BootShell, CommandToCopy, StandalonePage, Waiting, whereToRun } from "./gate-screen";

/** How long a start may take before the page says where to look. */
const SLOW_MS = 75_000;

/**
 * Auni isn't answering yet: either the page is asking who this browser is (`opening`, usually a
 * blink, so Auni shows only once the wait is real, alone, and looks at the owner), or no Auni
 * answers yet (`starting`, the same Auni, thinking, over "Starting Auni"), read again every few seconds
 * until it does, when the page carries on by itself. A start that takes longer than a first one
 * should becomes a page that says how long it has waited and where to see why.
 */
export function Waking({ step = "opening" }: { readonly step?: "opening" | "starting" }) {
  const machine = useRemoteMachine();
  const on = machine ? ` on ${machine}` : "";
  // From the first wait: the page asking who this is becomes the start's own wait in place.
  const [since] = useState(() => Date.now());
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (step !== "starting") return undefined;
    const late = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(late);
  }, [step]);

  // Opening is Auni alone, waking for the owner: they just opened it, so words would tell them
  // nothing.
  if (step === "opening") return <BootShell label={`Opening Auni${on}`} />;
  // Starting is the same Auni, thinking, and its title: a start takes seconds, and the words say
  // the wait is Auni starting, not Auni gone.
  if (!slow) return <BootShell label={`Starting Auni${on}`} starting />;
  return (
    <StandalonePage
      mascot="thinking"
      title="Slow to start"
      description={<WaitedFor since={since} />}
    >
      <CommandToCopy command="auni doctor" hint={whereToRun(machine)} />
      <Waiting>Opens by itself</Waiting>
    </StandalonePage>
  );
}

/** How long the page has waited, "12s" or "1m 5s", counting on the tab's shared second. */
function WaitedFor({ since, className }: { readonly since: number; readonly className?: string }) {
  // From now, not `since`: a count drawn afresh (the slow page's) picks up where the wait is.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => subscribeSecondTick(() => setNow(Date.now())), []);
  const seconds = Math.floor((now - since) / 1_000);
  if (seconds < 1) return null;
  const minutes = Math.floor(seconds / 60);
  return (
    <span className={cn("tabular-nums", className)}>
      {minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`}
    </span>
  );
}
