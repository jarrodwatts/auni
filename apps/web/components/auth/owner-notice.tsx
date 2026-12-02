"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import { cn } from "@/lib/utils";
import { useRemoteMachine } from "@/lib/where-auni-runs";

import type { OwnerState } from "./owner-provider";
import {
  CommandToCopy,
  GateAuni,
  GateFrame,
  GateTitle,
  GateWayOn,
  StandalonePage,
  Waiting,
  whereToRun,
} from "./gate-screen";
import { TailscaleMark } from "./tailscale-mark";

/** Why core won't open the app to this browser, or can't yet; each re-read by itself. */
type Refusal = Extract<
  OwnerState,
  { readonly status: "unpaired" | "link-used" | "tailscale-only" | "database" }
>;

/**
 * What a browser sees when it isn't the owner's, or Auni can't answer, and the way on: Auni, a
 * title, and the one thing to take to the terminal or another device. Auni is idle where it is
 * fine itself and the owner has a step to take (a pairing, the tailnet), sorry only where it is
 * in trouble (its database). A page that carries on by itself (once paired, or the database
 * back) waits with Auni breathing, and says so only to a screen reader.
 */
export function OwnerNotice({ refusal }: { readonly refusal: Refusal }) {
  const machine = useRemoteMachine();
  const where = whereToRun(machine);
  switch (refusal.status) {
    // A pairing link prints in the terminal where Auni runs, which says to open it, that it works
    // once, and for 15 minutes. A spent one takes a fresh one, the same way. Once the command is
    // copied, the page says where its link goes.
    case "unpaired":
    case "link-used": {
      // After a spent link, the new one is the one to open. Used once or past its 15 minutes, it
      // no longer works either way; core can't say which (a refused code tells nothing of
      // whether it was ever made), and the cure is the same.
      const link = refusal.status === "unpaired" ? "link" : "new link";
      return (
        <StandalonePage
          title={refusal.status === "unpaired" ? "Pair this browser" : "This link no longer works"}
        >
          <CommandToCopy
            command="auni pair"
            hint={where}
            then={where ? `${where}, then open the ${link} here` : `Then open the ${link} here`}
          />
          <Waiting />
        </StandalonePage>
      );
    }
    case "tailscale-only":
      return refusal.at ? (
        <Tailnet at={refusal.at} />
      ) : (
        <StandalonePage title={THROUGH_TAILSCALE} />
      );
    case "database":
      // Money first: the owner's stops wait at their apps, so they still protect what's open
      // (that nothing new moves goes without saying: nothing here opens). `auni doctor` says
      // what's wrong, and prints `--fix` when a safe repair mends it.
      return (
        <StandalonePage
          mascot="sorry"
          title="Can’t reach the database"
          description="Your stop orders still hold."
        >
          <CommandToCopy command="auni doctor" hint={where} />
          <Waiting />
        </StandalonePage>
      );
  }
}

const THROUGH_TAILSCALE = "Auni is on your tailnet";

/**
 * Always on, Auni opens only at its tailnet address (`at`, as core said it), to the owner's
 * Tailscale login, from another of their devices: never from the machine it runs on, which core
 * turns away even at that address. Drawn as every whole-page moment is: Auni with its eyes on the
 * way on, the title, then on a wider screen the code to scan with a phone (plain, as every code
 * Auni shows is), and the way on: Open Auni (through Tailscale, its mark leads), or on the
 * machine Auni runs on, where Open would be turned away, the link to copy for a laptop. A phone,
 * which can't scan itself, gets Open Auni.
 */
function Tailnet({ at }: { readonly at: string }) {
  // Reached at this computer's own address: this is the machine Auni runs on.
  const onAuniMachine = useRemoteMachine() === null;
  const shown = at.replace(/^https:\/\//u, "").replace(/\/$/u, "");
  const [wayOn, setWayOn] = useState<HTMLDivElement | null>(null);
  return (
    <GateFrame>
      <GateAuni mood="idle" lookAt={wayOn} />
      <GateTitle>{THROUGH_TAILSCALE}</GateTitle>
      <QrCodeCanvas
        value={at}
        label={`QR code to open ${shown}`}
        size={160}
        className="mt-6 hidden sm:inline-flex"
      />
      <GateWayOn ref={setWayOn}>
        {onAuniMachine ? (
          <>
            <CopyButton
              value={at}
              label="Copy link"
              named={`the link ${shown}`}
              className="hidden w-full sm:inline-flex"
            />
            <OpenThroughTailscale at={at} shown={shown} className="sm:hidden" />
          </>
        ) : (
          <OpenThroughTailscale at={at} shown={shown} />
        )}
      </GateWayOn>
    </GateFrame>
  );
}

/** Open Auni, through Tailscale: the tailnet address as the page's ink pill, its mark leading. */
function OpenThroughTailscale({
  at,
  shown,
  className,
}: {
  readonly at: string;
  readonly shown: string;
  readonly className?: string;
}) {
  return (
    <Button asChild size="lg" className={cn("w-full", className)}>
      <a href={at} aria-label={`Open Auni at ${shown}`}>
        <TailscaleMark className="size-4.5 sm:size-4" />
        Open Auni
      </a>
    </Button>
  );
}

/**
 * What this computer's Auni shows once it was handed over: where it runs now, and the way there
 * (the title names the machine, so the button needn't). Auni is idle, as it is there: nothing
 * here was removed, and `auni uninstall` takes the local copy away.
 */
export function HandedOverNotice({
  to,
  machine,
}: {
  readonly to: string;
  readonly machine: string;
}) {
  return (
    <StandalonePage title={`Auni moved to ${machine}`}>
      {to ? (
        <Button
          size="lg"
          aria-label={`Open Auni on ${machine}`}
          onClick={() => window.location.assign(to)}
          className="w-full"
        >
          Open Auni
        </Button>
      ) : null}
    </StandalonePage>
  );
}
