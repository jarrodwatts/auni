// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// standalone-page.tsx, components/auth/PairingRouteSurface.tsx and apps/web/index.html's boot
// shell, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import { Laptop, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

import { Auni, type AuniState } from "@/components/brand/auni";
import { Opening } from "@/components/brand/opening";
import { Wordmark } from "@/components/brand/wordmark";
import { CopyLine } from "@/components/ui/copy-line";
import { cn } from "@/lib/utils";
import { useRemoteMachine } from "@/lib/where-auni-runs";

/**
 * A whole page before the app, T3 Code's standalone page: one frosted card in the middle of the
 * page colour, Auni's wordmark and the machine Auni runs on beside it,
 * then what's going on and the way on. A card taller than the window starts at its top.
 */
export function StandalonePage({
  title,
  description,
  children,
}: {
  readonly title: string;
  /** One short line under the title, when the title alone doesn't say enough. */
  readonly description?: ReactNode;
  readonly children?: ReactNode;
}) {
  const machine = useRemoteMachine();
  return (
    <main
      id="main-content"
      className="flex min-h-dvh items-center-safe justify-center overflow-y-auto bg-paper px-4 py-10 [scrollbar-gutter:stable_both-edges] sm:px-6"
    >
      {/* On a plain page the frost blurs nothing, and the blur's layer would clip the shadow. */}
      <section className="w-full max-w-xl rounded-sheet bg-sheet p-6 text-ink shadow-float">
        <div className="flex items-center justify-between gap-3 text-ui text-ink-2">
          <Wordmark size={20} />
          {machine ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Laptop aria-hidden className="size-3.5 flex-none" />
              <span className="truncate">{machine}</span>
            </span>
          ) : null}
        </div>
        <h1 className="mt-6 text-title leading-tight text-balance text-ink">{title}</h1>
        {description ? <p className="mt-2 text-ui text-pretty text-ink-2">{description}</p> : null}
        {children ? <div className="mt-6 flex flex-col gap-4">{children}</div> : null}
      </section>
    </main>
  );
}

/**
 * The first blink of a page while it asks who this browser is, or waits for Auni to answer: T3
 * Code's boot shell, the page colour with Auni's mascot where T3 puts its app icon. Nothing
 * shows for the first 150ms, so a quick open draws nothing. `status` sits under the mascot on a
 * line of its own, so the mascot never moves when it comes or changes. `pose="opening"` is the
 * opening: the wordmark becoming Tittle, which ends where any other pose stands.
 */
export function BootShell({
  pose,
  label,
  status,
  statusLate = false,
}: {
  readonly pose: AuniState | "opening";
  /** What a screen reader hears for the whole page. */
  readonly label: string;
  readonly status?: ReactNode;
  /** The status waits a second more, for a wait that usually ends before then. */
  readonly statusLate?: boolean;
}) {
  return (
    <main
      id="main-content"
      role="status"
      aria-label={label}
      className="grid min-h-dvh place-items-center bg-paper"
    >
      <div className="relative grid size-24 place-items-center auni-appear-late">
        {pose === "opening" ? <Opening /> : <Auni size={64} state={pose} />}
        {status ? (
          <p
            aria-hidden
            className={cn(
              "absolute top-[calc(100%+4px)] left-1/2 flex w-[min(360px,80vw)] -translate-x-1/2 justify-center gap-2 text-center text-ui text-ink",
              statusLate && "[animation:auni-fade-in_300ms_ease-out_1.2s_both]",
            )}
          >
            {status}
          </p>
        ) : null}
      </div>
    </main>
  );
}

/** Steps to take, numbered as T3 numbers them: a small circle with the step's number. */
function Steps({ children }: { readonly children: ReactNode }) {
  return <ol className="flex flex-col gap-4">{children}</ol>;
}

function Step({
  n,
  title,
  children,
}: {
  readonly n: number;
  readonly title: string;
  readonly children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-3">
      <span
        aria-hidden
        className="grid size-6 place-items-center rounded-full border bg-wash text-caption font-medium text-ink-2 tabular-nums"
      >
        {n}
      </span>
      <div className="min-w-0">
        <p className="text-ui leading-6 font-medium text-ink">{title}</p>
        {children}
      </div>
    </li>
  );
}

/** A step's quiet second line. */
function Detail({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return <p className={cn("text-caption text-ink-2", className)}>{children}</p>;
}

/**
 * The page's own state at its foot, T3's info block: that it carries on by itself, read out as
 * it changes.
 */
export function GateInfo({
  icon,
  children,
}: {
  readonly icon: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-field border border-hairline/70 bg-paper/55 p-3 text-caption text-ink-2 [&>svg]:mt-px [&>svg]:size-3.5 [&>svg]:flex-none"
    >
      {icon}
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** The spinner a waiting page wears in its info block and status lines. */
export function Waiting() {
  return <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />;
}

/**
 * The trip to the terminal: run `auni pair` where Auni runs, then open the link it prints in this
 * browser. Pairing links work once, within 15 minutes (core's `auth/owner.ts`).
 */
export function PairSteps({
  machine,
  className,
}: {
  /** Where Auni runs, when a page has no header saying it; null when it's this computer. */
  readonly machine?: string | null;
  readonly className?: string;
}) {
  return (
    <div className={className}>
      <Steps>
        <Step n={1} title={machine ? `In your terminal on ${machine}` : "In your terminal"}>
          <CopyLine value="auni pair" command className="mt-2" />
        </Step>
        <Step n={2} title="Open its link here">
          <Detail>Once, within 15 min</Detail>
        </Step>
      </Steps>
    </div>
  );
}

/** Something only the terminal can show: `auni doctor` says what's wrong, `--fix` mends it. */
export function DoctorSteps() {
  return (
    <Steps>
      <Step n={1} title="In your terminal">
        <CopyLine value="auni doctor" command className="mt-2" />
        <Detail className="mt-1.5">
          Then <span className="font-mono">--fix</span>
        </Detail>
      </Step>
    </Steps>
  );
}

/**
 * Always on, Auni opens only at its tailnet address (`at`, as core said it), to the owner's
 * Tailscale login, from another of their devices: never from the machine it runs on.
 */
export function TailnetSteps({ at }: { readonly at: string | null }) {
  return (
    <Steps>
      <Step n={1} title="Open it on another device">
        {at ? <CopyLine value={at} className="mt-2" /> : null}
      </Step>
      <Step n={2} title="Signed in to your Tailscale">
        <Detail>That login is you, so nothing to pair</Detail>
      </Step>
    </Steps>
  );
}
