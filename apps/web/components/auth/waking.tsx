"use client";

import { useEffect, useState } from "react";

import { subscribeSecondTick } from "@/lib/tick-text";
import { cn } from "@/lib/utils";
import { useRemoteMachine } from "@/lib/where-auni-runs";

import { BootShell, CopyPill, StandalonePage, Waiting, whereToRun } from "./gate-screen";

/** How long a start may take before the page says where to look. */
const SLOW_MS = 75_000;

/**
 * Auni isn't answering yet: either the page is asking who this browser is (`opening`, usually a
 * blink, so the mascot shows only once the wait is real and its words a second after that), or
 * no Auni answers yet (`starting`, Auni thinking), read again every few seconds until it does,
 * when the page carries on by itself. Starting says how long it has waited, so it never looks
 * frozen; a start that takes longer than a first one should becomes a page that says where to see
 * why.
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

  if (step === "opening")
    return (
      <BootShell
        pose="idle"
        label={`Opening Auni${on}`}
        status={<span>Opening Auni</span>}
        statusLate
      />
    );
  if (!slow)
    return (
      <BootShell
        pose="thinking"
        label={`Auni is still starting${on}`}
        status={
          // The count hangs off the words' end, so they stay put as it grows; a usual start is
          // over before it shows.
          <span className="relative">
            Auni is still starting
            <WaitedFor
              since={since}
              from={5}
              className="absolute top-0 left-full ms-2 text-ink-2"
            />
          </span>
        }
      />
    );
  return (
    <StandalonePage
      mascot="thinking"
      title="Slow to start"
      description={<WaitedFor since={since} />}
    >
      <CopyPill value="auni doctor" hint={whereToRun(machine)} />
      <Waiting>Opens by itself</Waiting>
    </StandalonePage>
  );
}

/** How long the page has waited, "12s" or "1m 5s", counting on the tab's shared second. */
function WaitedFor({
  since,
  from = 1,
  className,
}: {
  readonly since: number;
  /** The second it first shows at. */
  readonly from?: number;
  readonly className?: string;
}) {
  // From now, not `since`: a count drawn afresh (the slow page's) picks up where the wait is.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => subscribeSecondTick(() => setNow(Date.now())), []);
  const seconds = Math.floor((now - since) / 1_000);
  if (seconds < from) return null;
  const minutes = Math.floor(seconds / 60);
  return (
    <span className={cn("tabular-nums", className)}>
      {minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`}
    </span>
  );
}
