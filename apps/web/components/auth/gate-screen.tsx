// The boot shell's idea adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/
// index.html's boot shell, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The pages themselves are Auni's own (Halo).
"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Auni, type AuniState } from "@/components/brand/auni";
import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Every page before the app opens is one centred moment on the paper: Auni in the state of the
 * moment, then what's going on, then the one way on. The group sits a little above the middle
 * (four parts of room above it to five below, where the eye rests), and a page taller than the
 * window scrolls from its top. Auni always stands in the same 96px box, so the boot shell's
 * mascot and a gate's are one figure drawn at one size.
 */
function GateFrame({
  children,
  ...main
}: {
  readonly children: ReactNode;
  readonly role?: "status";
  readonly "aria-label"?: string;
}) {
  return (
    <main
      id="main-content"
      {...main}
      className="flex min-h-dvh flex-col items-center bg-paper px-4 text-center text-ink sm:px-6"
    >
      <div aria-hidden className="min-h-10 flex-[4]" />
      {children}
      <div aria-hidden className="min-h-10 flex-[5]" />
    </main>
  );
}

/** Auni's place on a gate: a 96px box, the mascot at 64 in its middle. */
function MascotBox({ children }: { readonly children: ReactNode }) {
  return <div className="grid size-24 flex-none place-items-center">{children}</div>;
}

/**
 * A whole page before the app: Auni (`mascot`, its state now), the title, at most one short
 * line under it (`description`, only where it changes what the owner does), and the way on
 * (`children`): a command to copy, an address, a button.
 */
export function StandalonePage({
  title,
  mascot = "idle",
  description,
  children,
}: {
  readonly title: ReactNode;
  readonly mascot?: AuniState;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <GateFrame>
      <MascotBox>
        <Auni size={64} state={mascot} follows />
      </MascotBox>
      <h1 className="max-w-md text-title text-balance">{title}</h1>
      {description ? (
        <p className="mt-0.5 max-w-sm text-ui text-pretty text-ink-2">{description}</p>
      ) : null}
      {children ? (
        <div
          className={cn(
            "flex w-full max-w-md flex-col items-center gap-3",
            description ? "mt-7" : "mt-5",
          )}
        >
          {children}
        </div>
      ) : null}
    </GateFrame>
  );
}

/**
 * The first blink of a page while it asks who this browser is, or waits for Auni to answer:
 * Auni alone on the paper, where a gate's Auni stands. Nothing shows for the first 150ms, so a
 * quick open draws nothing. `status` hangs under Auni on a line of its own, so Auni never moves
 * when it comes or changes.
 */
export function BootShell({
  pose,
  label,
  status,
  statusLate = false,
}: {
  readonly pose: AuniState;
  /** What a screen reader hears for the whole page. */
  readonly label: string;
  readonly status?: ReactNode;
  /** The status waits a second more, for a wait that usually ends before then. */
  readonly statusLate?: boolean;
}) {
  return (
    <GateFrame role="status" aria-label={label}>
      <div className="relative auni-appear-late">
        <MascotBox>
          <Auni size={64} state={pose} />
        </MascotBox>
        {status ? (
          <p
            aria-hidden
            className={cn(
              "absolute top-full left-1/2 -mt-2 flex w-[min(360px,80vw)] -translate-x-1/2 justify-center gap-2 text-body text-ink",
              statusLate && "[animation:auni-fade-in_300ms_ease-out_1.2s_both]",
            )}
          >
            {status}
          </p>
        ) : null}
      </div>
    </GateFrame>
  );
}

/**
 * A page that carries on by itself says so to a screen reader; to the eye, Auni breathing is
 * the page waiting.
 */
export function Waiting({ children = "Waiting" }: { readonly children?: string }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  );
}

/** Where a command runs: this computer's terminal, or the machine Auni runs on (`machine`). */
export function whereToRun(machine: string | null): string {
  return machine ? `Run on ${machine}` : "Run in your terminal";
}

/**
 * Something the owner takes elsewhere, exactly: a command they run in their own terminal, or an
 * address to open on another device (`shown` drawn, `value` copied). One pill, the whole of it
 * the copy: its words in Geist Mono and the copy's mark at its end, a tick once copied. It is
 * the page's main action, an ink pill; `quiet` makes it the field colour, for a copy beside a
 * main act of its own (a code to scan, a sheet's hold). Under it, one quiet line that never
 * moves the page as it comes or changes: `hint` (where to run it), and once copied `then`, the
 * next step, when the owner needs it. Auni never runs a command for the owner: a fresh pairing
 * link is theirs to make.
 */
export function CopyPill({
  value,
  shown,
  quiet = false,
  hint,
  then,
  className,
}: {
  readonly value: string;
  /** How it's drawn when that isn't `value` itself (an address without its https://). */
  readonly shown?: ReactNode;
  readonly quiet?: boolean;
  readonly hint?: string;
  readonly then?: string;
  readonly className?: string;
}) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === value;
  // Copied once is enough: the next step stays once it came.
  const [done, setDone] = useState(false);
  if (copied && !done) setDone(true);
  return (
    <div className={cn("relative flex max-w-full flex-col items-center gap-2", className)}>
      <Button
        type="button"
        variant={quiet ? "secondary" : "primary"}
        onClick={() => clipboard.copy(value)}
        aria-label={copied ? "Copied" : `Copy ${value}`}
        className={cn(
          "h-auto min-h-12 max-w-full gap-3 py-2.5 ps-5 pe-4 font-mono text-ui font-normal whitespace-normal sm:h-auto sm:min-h-11 sm:text-ui [&_svg]:opacity-70",
          quiet && "bg-well",
        )}
      >
        <span className="min-w-0 text-left wrap-break-word">{shown ?? value}</span>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
      {clipboard.blocked ? (
        <p role="alert" className="text-caption text-ink-2">
          Copying was blocked: <code className="font-mono text-ink select-all">{value}</code>
        </p>
      ) : null}
      {hint || then ? (
        <p
          role="status"
          className="absolute top-full left-1/2 mt-3 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 text-ui text-pretty text-ink-2"
        >
          {done && then ? (
            <span key="then" className="[animation:auni-fade-in_240ms_ease-out_both]">
              {then}
            </span>
          ) : (
            hint
          )}
        </p>
      ) : null}
    </div>
  );
}
