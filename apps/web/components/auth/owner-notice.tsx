"use client";

import { Button } from "@/components/ui/button";

import type { OwnerState } from "./owner-provider";
import {
  DoctorSteps,
  GateInfo,
  PairSteps,
  StandalonePage,
  TailnetSteps,
  Waiting,
} from "./gate-screen";

/** Why core won't open the app to this browser, or can't yet; each re-read by itself. */
type Refusal = Extract<
  OwnerState,
  { readonly status: "unpaired" | "link-used" | "tailscale-only" | "database" }
>;

/**
 * What a browser sees when it isn't the owner's, or Auni can't answer, and the way on: a
 * standalone page each, and a page that carries on by itself says it is waiting.
 */
export function OwnerNotice({ refusal }: { readonly refusal: Refusal }) {
  switch (refusal.status) {
    case "unpaired":
    case "link-used":
      return (
        <StandalonePage
          title={refusal.status === "unpaired" ? "Pair this browser" : "Link used or expired"}
        >
          <PairSteps />
          <GateInfo icon={<Waiting />}>Waiting</GateInfo>
        </StandalonePage>
      );
    case "tailscale-only":
      return (
        <StandalonePage title="Open through Tailscale">
          <TailnetSteps at={refusal.at} />
        </StandalonePage>
      );
    case "database":
      // Money first: nothing new can start, and what already waits at an app still can fill.
      return (
        <StandalonePage
          title="Database unreachable"
          description="No new moves. Stops at your apps still work."
        >
          <DoctorSteps />
          <GateInfo icon={<Waiting />}>Waiting</GateInfo>
        </StandalonePage>
      );
  }
}

/**
 * What this computer's Auni shows once it was handed over: where it runs now, and the way there.
 * Nothing here was removed, and nothing here runs; `auni uninstall` takes the local copy away.
 */
export function HandedOverNotice({
  to,
  machine,
}: {
  readonly to: string;
  readonly machine: string;
}) {
  return (
    <StandalonePage title={`Auni moved to ${machine}`} description="Nothing runs here now.">
      {to ? (
        <div>
          <Button size="sm" onClick={() => window.location.assign(to)}>
            Open on {machine}
          </Button>
        </div>
      ) : null}
    </StandalonePage>
  );
}
