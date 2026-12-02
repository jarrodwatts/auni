"use client";

import { useState, type ReactNode } from "react";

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
  useWayOnLook,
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
          // A spent link is a small letdown, not Auni's trouble: a sigh it keeps a little of.
          letdown={refusal.status === "link-used"}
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
      // Sorry Auni, the title and `auni doctor`, which says what's wrong and prints `--fix` when
      // a safe repair mends it. Nothing about the owner's money: with the database out of reach
      // the page can't know what they hold (a word about stops would be wrong for an owner with
      // none), and that nothing new moves goes without saying where nothing opens.
      return (
        <StandalonePage mascot="sorry" title="Can’t reach the database">
          <CommandToCopy command="auni doctor" hint={where} />
          <Waiting />
        </StandalonePage>
      );
  }
}

/** Where Auni is, in plain words: the title says Auni once, so the way on just says Open. */
const THROUGH_TAILSCALE = "Auni is on Tailscale";

/**
 * Always on, Auni opens only at its tailnet address (`at`, as core said it), to the owner's
 * Tailscale login, from another of their devices: never from the machine it runs on, which core
 * turns away even at that address. Drawn as every whole-page moment is: Auni with its eyes on the
 * way on, the title, then the way on. On the machine Auni runs on, where Open would be turned
 * away, a wider screen's way on is the code to scan with a phone, Tailscale's mark at its middle
 * (the title says what the phone needs), and copying the link for a laptop is the small pill
 * under it, as far under the code as the code is under the title. Anywhere else it is Open,
 * through Tailscale (its mark leads), with the code for a phone on a wider screen. A phone,
 * which can't scan itself, gets Open.
 *
 *   on Auni's computer                    on a phone
 *          (o_o)                               (o_o)
 *  Scan with a phone on Tailscale       Auni is on Tailscale
 *    [ the code, Tailscale ]            ( Tailscale  Open )
 *        ( Copy link )
 */
function Tailnet({ at }: { readonly at: string }) {
  // Reached at this computer's own address: this is the machine Auni runs on.
  const onAuniMachine = useRemoteMachine() === null;
  const shown = at.replace(/^https:\/\//u, "").replace(/\/$/u, "");
  const [wayOn, setWayOn] = useState<HTMLDivElement | null>(null);
  const look = useWayOnLook(wayOn);
  return (
    <GateFrame>
      <GateAuni mood="idle" lookAt={look} />
      <GateTitle>
        {onAuniMachine ? (
          <>
            <span className="sm:hidden">{THROUGH_TAILSCALE}</span>
            <span className="hidden sm:inline">Scan with a phone on Tailscale</span>
          </>
        ) : (
          THROUGH_TAILSCALE
        )}
      </GateTitle>
      {/* The pill under the code as far under it as the code is under the title. */}
      <GateWayOn ref={setWayOn} className="items-center gap-7">
        <QrCodeCanvas
          value={at}
          label={`QR code to open ${shown}`}
          size={160}
          // In the code's own ink, with a clear ring round it, so it reads as Tailscale's and not
          // as part of the code, in both looks.
          mark={<TailscaleMark className="m-1 size-6 text-plate-ink" />}
          className="hidden sm:inline-flex"
        />
        {onAuniMachine ? (
          <>
            <CopyButton
              value={at}
              label="Copy link"
              named={`the link ${shown}`}
              size="md"
              mark={false}
              className="hidden sm:inline-flex sm:h-11"
            />
            <OpenThroughTailscale href={at} label={`Open Auni at ${shown}`} className="sm:hidden">
              Open
            </OpenThroughTailscale>
          </>
        ) : (
          <OpenThroughTailscale href={at} label={`Open Auni at ${shown}`}>
            Open
          </OpenThroughTailscale>
        )}
      </GateWayOn>
    </GateFrame>
  );
}

/**
 * Open, through Tailscale: an address on the owner's tailnet (`href`) as the page's ink pill,
 * Tailscale's mark leading, its dim dots lifted so they read on ink. Every gate's pill holds one
 * rule: the column's width on a phone, under the thumb; on a computer it hugs its words, as Copy
 * link does. `label` is what a screen reader hears.
 */
function OpenThroughTailscale({
  href,
  label,
  children,
  className,
}: {
  readonly href: string;
  readonly label: string;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <Button
      asChild
      size="lg"
      className={cn("w-full sm:w-auto sm:min-w-40 sm:self-center sm:px-8", className)}
    >
      <a href={href} aria-label={label}>
        <TailscaleMark dim={0.45} className="size-5" />
        {children}
      </a>
    </Button>
  );
}

/**
 * What this computer's Auni shows once it was handed over: where it runs now, and the way there,
 * the new machine's tailnet name, so Open Auni goes through Tailscale as the tailnet gate's does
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
        <OpenThroughTailscale href={to} label={`Open Auni on ${machine}`}>
          Open Auni
        </OpenThroughTailscale>
      ) : null}
    </StandalonePage>
  );
}
