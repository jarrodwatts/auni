"use client";

import { Auni } from "@/components/brand/auni";
import { Button } from "@/components/ui/button";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import { useRemoteMachine } from "@/lib/where-auni-runs";

import type { OwnerState } from "./owner-provider";
import {
  CopyPill,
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
 * title, and the one thing to take to the terminal or another device. A page that carries on by
 * itself (once paired, or the database back) waits with Auni breathing, and says so only to a
 * screen reader.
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
      // After a spent link, the new one is the one to open. Used once or past its 15 minutes, a
      // link has expired either way; core can't say which (a refused code tells nothing of
      // whether it was ever made), and the cure is the same.
      const link = refusal.status === "unpaired" ? "link" : "new link";
      return (
        <StandalonePage
          mascot={refusal.status === "unpaired" ? "needs-you" : "oops"}
          title={refusal.status === "unpaired" ? "Pair this browser" : "This link has expired"}
        >
          <CopyPill
            value="auni pair"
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
        <StandalonePage mascot="needs-you" title={THROUGH_TAILSCALE} />
      );
    case "database":
      // Money first: nothing new moves, and what already waits at an app (a stop) still can
      // fill. `auni doctor` says what's wrong, and prints `--fix` when a safe repair mends it.
      return (
        <StandalonePage
          mascot="oops"
          title="Can’t reach the database"
          description="Moves paused. Stop orders still active."
        >
          <CopyPill value="auni doctor" hint={where} />
          <Waiting />
        </StandalonePage>
      );
  }
}

const THROUGH_TAILSCALE = "Open Auni through Tailscale";

/**
 * Always on, Auni opens only at its tailnet address (`at`, as core said it), to the owner's
 * Tailscale login, from another of their devices: never from the machine it runs on, which core
 * turns away even at that address. So a wider screen (most likely that machine) shows the way
 * to another device: a code to scan with a phone, Auni in its middle since it opens Auni, and the
 * link to copy for a laptop. A phone, which can't scan itself, gets Auni asking and Open. The one
 * act leads with Tailscale's mark: it is how Auni opens.
 */
function Tailnet({ at }: { readonly at: string }) {
  const shown = at.replace(/^https:\/\//u, "").replace(/\/$/u, "");
  const tailscale = <TailscaleMark className="size-4.5 sm:size-4" />;
  return (
    <GateFrame centredFromSm>
      <Auni size={96} state="needs-you" className="sm:hidden" />
      <QrCodeCanvas
        value={at}
        label={`QR code to open ${shown}`}
        size={168}
        mark={<Auni size={40} />}
        className="mb-5 hidden sm:inline-flex"
      />
      <GateTitle>{THROUGH_TAILSCALE}</GateTitle>
      <GateWayOn>
        <CopyPill value={at} label="Copy link" mark={tailscale} className="hidden sm:flex" />
        <Button asChild className="h-12 min-w-36 sm:hidden">
          <a href={at} aria-label={`Open Auni at ${shown}`}>
            {tailscale}
            Open Auni
          </a>
        </Button>
      </GateWayOn>
    </GateFrame>
  );
}

/**
 * What this computer's Auni shows once it was handed over: where it runs now, and the way there
 * (the title names the machine, so the button needn't). Nothing here was removed, and nothing
 * here runs (Auni asleep says so); `auni uninstall` takes the local copy away.
 */
export function HandedOverNotice({
  to,
  machine,
}: {
  readonly to: string;
  readonly machine: string;
}) {
  return (
    <StandalonePage mascot="asleep" title={`Auni moved to ${machine}`}>
      {to ? (
        <Button
          aria-label={`Open Auni on ${machine}`}
          onClick={() => window.location.assign(to)}
          className="h-12 min-w-36 sm:h-11"
        >
          Open Auni
        </Button>
      ) : null}
    </StandalonePage>
  );
}
