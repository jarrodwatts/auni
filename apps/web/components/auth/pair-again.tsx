"use client";

import { useEffect, useRef } from "react";

import { whereToRun } from "@/components/auth/gate-screen";
import { CopyLine } from "@/components/ui/copy-line";
import { CoreApiError } from "@/lib/core";
import { noteTerminalTrip } from "@/lib/terminal-trip";
import { cn } from "@/lib/utils";
import { useRemoteMachine } from "@/lib/where-auni-runs";

/**
 * Core's answer that a step takes proof the owner is there and this browser has none to give: it
 * paired over 15 minutes ago (core's `auth/proof.ts`). The way on is `PairAgain`.
 */
export function mustPairAgain(error: unknown): boolean {
  return error instanceof CoreApiError && error.code === "pair_again";
}

/**
 * The way on when a step takes proof the owner is there and this browser has none to give
 * (`mustPairAgain`). Pairing again takes the terminal where Auni runs, which is the proof: the
 * command to copy, its link opened here. Nothing was done, and what they were doing waits; `then`
 * says what to do once back. No surface of its own: it sits on a sheet's paper or in a wash group,
 * and its command is a command row (CopyLine), as every command in a sheet or a pane is, so the
 * sheet's own act stays the one ink thing.
 */
export function PairAgain({
  then,
  className,
}: {
  readonly then: string;
  /** Where it sits: its margins in the surface around it. */
  readonly className?: string;
}) {
  const note = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // So the tab the pairing link opens comes back to this page, and the dialog its address names
    // (lib/terminal-trip.ts).
    noteTerminalTrip(window.location.pathname + window.location.search);
    // It appears where the owner tapped; in a pane that scrolls, all of it comes into view.
    note.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const where = whereToRun(useRemoteMachine());
  return (
    <div
      ref={note}
      role="alert"
      className={cn("flex flex-col items-start gap-2.5 text-left", className)}
    >
      <p className="text-ui font-medium text-ink">Pair again to confirm it’s you</p>
      <CopyLine value="auni pair" command className="w-full" />
      <p className="text-caption text-pretty text-ink-2">
        {where ? `${where}. ` : ""}
        {then}
      </p>
    </div>
  );
}
