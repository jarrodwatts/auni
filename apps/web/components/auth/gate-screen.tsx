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
 * Auni alone at its spot on the paper, and `status`, when there's something to say, where a
 * gate's title stands. Nothing shows for the first 150ms, so a quick open draws nothing.
 */
export function BootShell({
  pose,
  label,
  status,
}: {
  readonly pose: AuniState;
  /** What a screen reader hears for the whole page. */
  readonly label: string;
  readonly status?: ReactNode;
}) {
  return (
    <GateFrame role="status" aria-label={label}>
      <div className="flex flex-col items-center auni-appear-late">
        <Auni size={96} state={pose} />
        {status ? (
          <p aria-hidden className="mt-0.5 flex justify-center text-body text-ink-2">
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
 * Something the owner takes elsewhere, as one button, the whole of it the copy: a command for
 * the terminal where Auni runs (`value` itself), or a link, said in words (`label`). What leads
 * says where it goes: a command's `$`, the prompt of the terminal it's typed at, or the `mark`
 * of the service a link goes through. Then what: the command in Geist Mono with the copy's mark
 * after it, or the link's words; a tick once copied. As the page's main action (`main`) it is
 * Halo's ink pill, whose dark face with its prompt is a terminal's line; `quiet` is a wash pill,
 * for a copy beside a sheet's own main act (its hold). Under it, one quiet line that never moves
 * the page as it comes or changes: `hint` (where to run it), and once copied `then`, the next
 * step, when the owner needs it. Auni never runs a command for the owner: a fresh pairing link
 * is theirs to make.
 */
export function CopyPill({
  value,
  label,
  mark,
  look = "main",
  hint,
  then,
  className,
}: {
  readonly value: string;
  /** A link's words ("Copy link"), drawn instead of `value`, which is then a link. */
  readonly label?: string;
  /** What leads a link's words: the mark of the service it goes through. */
  readonly mark?: ReactNode;
  readonly look?: "main" | "quiet";
  readonly hint?: string;
  readonly then?: string;
  readonly className?: string;
}) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === value;
  // Copied once is enough: the next step stays once it came.
  const [done, setDone] = useState(false);
  if (copied && !done) setDone(true);
  const main = look === "main";
  // A tick in the words' own colour; the copy's mark at rest is quieter than them.
  const tick = <Check aria-hidden />;
  return (
    <div className={cn("relative flex max-w-full flex-col items-center gap-2", className)}>
      <button
        type="button"
        onClick={() => clipboard.copy(value)}
        aria-label={copied ? "Copied" : label ? `${label}: ${value}` : `Copy ${value}`}
        className={cn(
          buttonVariants({ variant: main ? "primary" : "secondary" }),
          "h-auto min-h-12 max-w-full whitespace-normal sm:h-auto sm:min-h-11",
          !main && "bg-well",
          label ? "min-w-36 gap-2 px-6 sm:px-5" : "gap-3 py-2.5 ps-5 pe-4",
        )}
      >
        {label ? (
          <>
            {copied ? tick : mark}
            {copied ? "Copied" : label}
          </>
        ) : (
          <>
            <span className="min-w-0 text-left font-mono text-ui font-normal wrap-break-word">
              <span aria-hidden className={main ? "text-paper/45" : "text-ink-3"}>
                {"$ "}
              </span>
              {value}
            </span>
            {copied ? (
              tick
            ) : (
              <Copy aria-hidden className={main ? "text-paper/60" : "text-ink-3"} />
            )}
          </>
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
