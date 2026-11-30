"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { subscribeSecondTick } from "@/lib/tick-text";
import { useRemoteMachine } from "@/lib/where-auni-runs";

import { BootShell, DoctorSteps, GateInfo, StandalonePage, Waiting } from "./gate-screen";

/** How long a start may take before the page says where to look. */
const SLOW_MS = 75_000;

/**
 * Auni isn't answering yet: either the page is asking who this browser is (`opening`, usually a
 * blink, so the mascot shows only once the wait is real and its words a second after that), or
 * no Auni answers yet (`starting`), read again every few seconds until it does, when the page
 * carries on by itself. Starting says how long it has waited, so it never looks frozen; a start
 * that takes longer than a first one should becomes a page that says where to see why.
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
        pose="color"
        label={`Opening Auni${on}`}
        status={<span>Opening Auni</span>}
        statusLate
      />
    );
  if (!slow)
    return (
      <BootShell
        pose="thinking"
        label={`Starting Auni${on}`}
        status={
          <>
            <span>Starting Auni</span>
            <WaitedFor since={since} />
          </>
        }
      />
    );
  return (
    <StandalonePage title="Slow to start">
      <p className="-mt-2 flex items-center gap-2 text-caption text-muted-foreground [&>svg]:size-3.5">
        <Waiting />
        <WaitedFor since={since} />
      </p>
      <DoctorSteps />
      <GateInfo icon={<RefreshCw aria-hidden />}>Opens by itself</GateInfo>
    </StandalonePage>
  );
}

/** How long the page has waited, "12s" or "1m 5s", counting on the tab's shared second. */
function WaitedFor({ since }: { readonly since: number }) {
  // From now, not `since`: a count drawn afresh (the slow page's) picks up where the wait is.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => subscribeSecondTick(() => setNow(Date.now())), []);
  const seconds = Math.floor((now - since) / 1_000);
  if (seconds < 1) return null;
  const minutes = Math.floor(seconds / 60);
  return (
    <span className="text-ink-soft tabular-nums">
      {minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`}
    </span>
  );
}
