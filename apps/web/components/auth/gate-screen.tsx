// The boot shell's idea adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/
// index.html's boot shell, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The pages themselves are Auni's own (Halo).
"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Auni, type AuniState } from "@/components/brand/auni";
import { buttonVariants } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Every page before the app is one centred moment on the paper, and Auni stands at one spot on
 * all of them: the top of its 96px figure half the window's height less 6rem down. That centres
 * the usual gate (Auni, a title, one way on) and puts the boot shell's Auni a little above the
 * middle, where the eye rests; a gate with more grows downward. So opening, starting and every
 * gate draw one figure at one size in one place, and a page handing over to the next never moves
 * it. A page taller than the window scrolls from its top. `centredFromSm` is for a page whose
 * figure stands on a phone only (Tailscale's, whose code carries Auni on a wider screen): there
 * the group is centred.
 */
export function GateFrame({
  children,
  centredFromSm = false,
  ...main
}: {
  readonly children: ReactNode;
  readonly centredFromSm?: boolean;
  readonly role?: "status";
  readonly "aria-label"?: string;
}) {
  return (
    <main
      id="main-content"
      {...main}
      className="flex min-h-dvh flex-col items-center bg-paper px-4 text-center text-ink sm:px-6"
    >
      <div
        aria-hidden
        className={cn(
          "h-[calc(50dvh-6rem)] min-h-10 flex-none",
          centredFromSm && "sm:h-auto sm:flex-1",
        )}
      />
      {children}
      <div aria-hidden className="min-h-10 flex-1" />
    </main>
  );
}

/** A gate's title: Halo's 20px title, balanced over two lines when it needs them. */
export function GateTitle({ children }: { readonly children: ReactNode }) {
  return <h1 className="max-w-md text-title text-balance">{children}</h1>;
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
      <Auni size={96} state={mascot} follows />
      <GateTitle>{title}</GateTitle>
      {description ? (
        <p className="mt-2 max-w-sm text-ui text-pretty text-ink-2">{description}</p>
      ) : null}
      {children ? (
        // Under a description the way on comes a step closer: the words above are one message.
        <GateWayOn className={description ? "mt-4" : undefined}>{children}</GateWayOn>
      ) : null}
    </GateFrame>
  );
}

/** The way on under a gate's words: one thing to do, centred. */
export function GateWayOn({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <div className={cn("mt-5 flex w-full max-w-md flex-col items-center gap-2", className)}>
      {children}
    </div>
  );
}

/**
 * The first blink of a page while it asks who this browser is, or waits for Auni to answer:
 * Auni alone at its spot on the paper, `status` where a gate's title stands. Nothing shows for
 * the first 150ms, so a quick open draws nothing.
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
      <div className="flex flex-col items-center auni-appear-late">
        <Auni size={96} state={pose} />
        {status ? (
          <p
            aria-hidden
            className={cn(
              "mt-0.5 flex justify-center text-body text-ink",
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

/**
 * Where a command runs, when that isn't here: the machine Auni runs on (`machine`), as this
 * browser reached it. On Auni's own computer nothing is said: the owner is at its terminal.
 */
export function whereToRun(machine: string | null): string | undefined {
  return machine ? `Run on ${machine}` : undefined;
}

/**
 * Something the owner takes elsewhere, exactly: a command they run in their own terminal, or an
 * address to open on another device (`shown` drawn, `value` copied). One button, the whole of it
 * the copy: its words in Geist Mono, then the copy's mark, a tick once copied. As the page's main
 * action (`main`) the words sit in a wash pill and the mark in an ink circle at its end, Halo's
 * send; `quiet` is the wash pill alone, for a copy beside a main act of its own (a sheet's hold);
 * `bare` is the words and mark on the paper, for an address under the code that carries it.
 * Under it, one quiet line that never moves the page as it comes or changes: `hint` (where to
 * run it), and once copied `then`, the next step, when the owner needs it. Auni never runs a
 * command for the owner: a fresh pairing link is theirs to make.
 */
export function CopyPill({
  value,
  shown,
  look = "main",
  hint,
  then,
  className,
}: {
  readonly value: string;
  /** How it's drawn when that isn't `value` itself (an address without its https://). */
  readonly shown?: ReactNode;
  readonly look?: "main" | "quiet" | "bare";
  readonly hint?: string;
  readonly then?: string;
  readonly className?: string;
}) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === value;
  // Copied once is enough: the next step stays once it came.
  const [done, setDone] = useState(false);
  if (copied && !done) setDone(true);
  const mark = copied ? <Check aria-hidden /> : <Copy aria-hidden />;
  return (
    <div className={cn("relative flex max-w-full flex-col items-center gap-2", className)}>
      <button
        type="button"
        onClick={() => clipboard.copy(value)}
        aria-label={copied ? "Copied" : `Copy ${value}`}
        className={cn(
          buttonVariants({ variant: look === "bare" ? "ghost" : "secondary" }),
          "h-auto max-w-full gap-3 font-mono text-ui font-normal whitespace-normal sm:h-auto sm:text-ui",
          look === "main" && "min-h-12 py-1.5 ps-5 pe-1.5 sm:min-h-11",
          look === "quiet" && "min-h-12 bg-well py-2.5 ps-5 pe-4 sm:min-h-11 [&_svg]:opacity-70",
          look === "bare" && "min-h-11 px-3 py-1.5 text-ink-2 hover:text-ink sm:min-h-9",
        )}
      >
        <span className="min-w-0 text-left wrap-break-word">{shown ?? value}</span>
        {look === "main" ? (
          <span className="grid size-9 flex-none place-items-center rounded-full bg-ink text-paper sm:size-8">
            {mark}
          </span>
        ) : (
          mark
        )}
      </button>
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
