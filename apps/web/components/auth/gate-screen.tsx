// The boot shell's idea adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/
// index.html's boot shell, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The pages themselves are Auni's own (Halo).
"use client";

import { Check, Copy } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { type AuniState } from "@/components/brand/auni";
import { Opening } from "@/components/brand/opening";
import { STATE_TITLE, StateAuni, StateWayOn } from "@/components/page/state-page";
import { buttonVariants } from "@/components/ui/button";
import { reducedMotion, springTo } from "@/lib/motion";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Every page before the app is one moment on the paper, its group (Auni, a title, the way on)
 * centred as one. When what's in it changes (the boot shell's words arriving under Auni, or a
 * gate taking over from the boot shell), the group's middle stays put and its top moves by half
 * the change: it rises (or sinks) there on the `settle` spring from where it stood, so Auni
 * glides rather than jumps. A page taller than the window scrolls from its top.
 */
export function GateFrame({
  children,
  ...main
}: {
  readonly children: ReactNode;
  readonly role?: "status";
  readonly "aria-label"?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  useRiseFromLast(group);
  return (
    <main
      id="main-content"
      {...main}
      className="flex min-h-dvh flex-col items-center justify-center bg-paper px-4 py-10 text-center text-ink sm:px-6"
    >
      <div ref={group} className="flex w-full flex-col items-center">
        {children}
      </div>
    </main>
  );
}

/** How tall the group of the page that just left was, for the page taking over to rise from. */
let leftBehind: number | null = null;

/**
 * Springs a centred group from where it stood to where it stands now, whenever its height
 * changes: in place, or as one page before the app takes over from another in the same commit.
 */
function useRiseFromLast(group: RefObject<HTMLDivElement | null>): void {
  const height = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = group.current;
    if (!el) return;
    const was = height.current ?? leftBehind;
    const now = el.offsetHeight;
    height.current = now;
    if (was === null || was === now || reducedMotion()) return;
    // Centred, a group grown by d stands d/2 higher: it starts that far down, where it was.
    void springTo(el, { y: (now - was) / 2 }, { y: 0 });
  });
  useLayoutEffect(
    () => () => {
      // Read by the next page only if it takes over in this same commit.
      leftBehind = height.current;
      queueMicrotask(() => {
        leftBehind = null;
      });
    },
    [],
  );
}

/** Auni at the head of a page before the app: every whole-page moment's (state-page.tsx). */
export function GateAuni({
  state,
  follows = false,
  className,
}: {
  readonly state: AuniState;
  readonly follows?: boolean;
  readonly className?: string;
}) {
  return <StateAuni state={state} follows={follows} {...(className ? { className } : {})} />;
}

/** A gate's title: every whole-page moment's, balanced over two lines when it needs them. */
export function GateTitle({ children }: { readonly children: ReactNode }) {
  return <h1 className={cn(STATE_TITLE, "max-w-md")}>{children}</h1>;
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
      <GateAuni state={mascot} follows />
      <GateTitle>{title}</GateTitle>
      {description ? (
        // Its words as far from the title's as the way on is from them: one block, evenly spaced.
        <p className="mt-3 max-w-sm text-ui text-pretty text-ink-2">{description}</p>
      ) : null}
      {children ? <GateWayOn>{children}</GateWayOn> : null}
    </GateFrame>
  );
}

/** The way on under a gate's words: every whole-page moment's (state-page.tsx). */
export function GateWayOn({ children }: { readonly children: ReactNode }) {
  return <StateWayOn>{children}</StateWayOn>;
}

/**
 * The first blink of a page while it asks who this browser is, or waits for Auni to answer:
 * Auni alone in the middle of the paper, with no words either way (what it waits for is
 * `label`, read aloud), so the two waits read as one moment: the opening, or Auni at work while
 * it starts. Nothing shows for the first 150ms, so a quick open draws nothing. `pose="opening"`
 * is the opening: the wordmark becoming Tittle, which ends where GateAuni stands, at its size.
 */
export function BootShell({
  pose,
  label,
}: {
  readonly pose: AuniState | "opening";
  /** What a screen reader hears for the whole page. */
  readonly label: string;
}) {
  return (
    <GateFrame role="status" aria-label={label}>
      <div className="flex flex-col items-center auni-appear-late">
        {pose === "opening" ? (
          // Tittle ends at 8/7 of the word's size: 56px, GateAuni's.
          <span className="flex">
            <Opening size={49} />
          </span>
        ) : (
          <GateAuni state={pose} />
        )}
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
 * Something the owner takes elsewhere, as one button, the whole of it the copy, drawn the one
 * way Auni copies anything (CopyButton's look): the copy's mark first, then what is copied, a
 * command for the terminal where Auni runs (`value` itself, in Geist Mono, which says it's typed
 * somewhere) or a link said in words (`label`, "Copy link"); a tick and "Copied" once copied. As
 * the page's way on (`main`) it is Halo's ink pill, the column's width; `quiet` is a wash pill,
 * for a copy beside a sheet's own main act. Under it, one quiet line that never moves the page as
 * it comes or changes: `hint` (where to run it), and once copied `then`, the next step, when the
 * owner needs it. Auni never runs a command for the owner: a fresh pairing link is theirs to make.
 */
export function CopyPill({
  value,
  label,
  look = "main",
  hint,
  then,
  className,
}: {
  readonly value: string;
  /** A link's words ("Copy link"), drawn instead of `value`, which is then a link. */
  readonly label?: string;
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
  return (
    <div className={cn("relative flex max-w-full flex-col items-stretch gap-2", className)}>
      <button
        type="button"
        onClick={() => clipboard.copy(value)}
        aria-label={copied ? "Copied" : label ? `${label}: ${value}` : `Copy ${value}`}
        className={cn(
          buttonVariants({ variant: main ? "primary" : "secondary", size: "lg" }),
          "h-auto min-h-13 max-w-full gap-2 py-2.5 whitespace-normal",
          !main && "bg-well",
        )}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? (
          "Copied"
        ) : label ? (
          label
        ) : (
          <span className="min-w-0 font-mono text-ui font-normal wrap-break-word">{value}</span>
        )}
      </button>
      {clipboard.blocked ? (
        <p role="alert" className="text-center text-caption text-ink-2">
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
