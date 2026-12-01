"use client";

import { Button } from "@/components/ui/button";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import { useRemoteMachine } from "@/lib/where-auni-runs";

import type { OwnerState } from "./owner-provider";
import { CopyPill, StandalonePage, Waiting, whereToRun } from "./gate-screen";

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
    // A pairing link prints in the terminal where Auni runs; it works once, within 15 minutes,
    // and the terminal says so. A spent one takes a fresh one, the same way.
    case "unpaired":
    case "link-used": {
      // After a spent link, the new one is the one to open.
      const link = refusal.status === "unpaired" ? "link" : "new link";
      return (
        <StandalonePage
          mascot={refusal.status === "unpaired" ? "idle" : "oops"}
          title={
            refusal.status === "unpaired" ? "Pair this browser" : "Pairing link used or expired"
          }
        >
          <CopyPill
            value="auni pair"
            hint={where}
            then={machine ? `${where}, then open the ${link} here` : `Then open the ${link} here`}
          />
          <Waiting />
        </StandalonePage>
      );
    }
    case "tailscale-only":
      return (
        <StandalonePage
          title={
            refusal.at ? (
              <>
                <span className="sm:hidden">Connect to Tailscale first</span>
                <span className="hidden sm:inline">Scan with a phone on Tailscale</span>
              </>
            ) : (
              "Only through Tailscale"
            )
          }
        >
          {refusal.at ? <Tailnet at={refusal.at} /> : null}
        </StandalonePage>
      );
    case "database":
      // Money first: nothing new can start, and what already waits at an app still can fill.
      // `auni doctor` says what's wrong, and prints `--fix` when a safe repair mends it.
      return (
        <StandalonePage
          mascot="oops"
          title="Can't reach the database"
          description="Stop orders stay active"
        >
          <CopyPill value="auni doctor" hint={where} />
          <Waiting />
        </StandalonePage>
      );
  }
}

/**
 * Always on, Auni opens only at its tailnet address (`at`, as core said it), to the owner's
 * Tailscale login, from another of their devices: never from the machine it runs on. So a code
 * to scan with a phone, the page's one act, and under it the address to copy (opening it here,
 * on Auni's own machine, would only be refused again); a phone, which can't scan itself, gets
 * Open, which works once Tailscale is on there.
 */
function Tailnet({ at }: { readonly at: string }) {
  const shown = at.replace(/^https:\/\//u, "").replace(/\/$/u, "");
  // Wraps, when it must, only before a dot.
  const parts = shown.split(".").map((part, index) => (
    <span key={index}>
      {index > 0 ? (
        <>
          <wbr />.
        </>
      ) : null}
      {part}
    </span>
  ));
  return (
    <>
      <QrCodeCanvas
        value={at}
        label={`QR code to open ${shown}`}
        size={128}
        className="hidden sm:inline-flex"
      />
      <CopyPill value={at} shown={parts} quiet className="hidden sm:flex" />
      <Button asChild className="h-12 min-w-36 sm:hidden">
        <a href={at} aria-label={`Open Auni at ${shown}`}>
          Open Auni
        </a>
      </Button>
    </>
  );
}

/**
 * What this computer's Auni shows once it was handed over: where it runs now, and the way there.
 * Nothing here was removed, and nothing here runs (Auni asleep says so); `auni uninstall` takes
 * the local copy away.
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
