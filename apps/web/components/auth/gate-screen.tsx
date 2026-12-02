// The boot shell's idea adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/
// index.html's boot shell, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The pages themselves are Auni's own (Halo).
"use client";

import { useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";

import { type AuniLook, type AuniMood, type AuniSize } from "@/components/brand/auni";
import { Opening } from "@/components/brand/opening";
import { STATE_TITLE, StateAuni, StateWayOn } from "@/components/page/state-page";
import { CopyButton } from "@/components/ui/copy-button";
import { durations, easings, reducedMotion, springTo } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Every page before the app is one moment on the paper, its group (Auni, a title, the way on)
 * centred as one. When what's in it changes (the boot shell's words arriving under Auni, or a
 * gate taking over from the boot shell), the group's middle stays put and its top moves by half
 * the change: it rises (or sinks) there on the `settle` spring from where it stood, and a gate's
 * Auni comes from where the boot shell's stood, at its size, so Auni glides rather than jumps. A
 * page taller than the window scrolls from its top.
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

/**
 * What the page that just left drew, for the page taking over to rise from: how tall its group
 * was, and where its Auni stood on the screen, if it showed.
 */
let leftBehind: { readonly height: number | null; readonly auni: DOMRect | null } | null = null;

/** The group's Auni, when it has one. */
const auniIn = (group: HTMLElement) => group.querySelector<SVGSVGElement>("svg.auni");

/**
 * Springs a centred group from where it stood to where it stands now, whenever its height
 * changes: in place, or as one page before the app takes over from another in the same commit,
 * when its Auni comes from where the last page's stood, at that one's size (the opening's 96 to a
 * gate's 64), on the same spring.
 */
function useRiseFromLast(group: RefObject<HTMLDivElement | null>): void {
  const height = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = group.current;
    if (!el) return;
    const before = height.current === null ? leftBehind : null;
    const was = height.current ?? before?.height ?? null;
    const now = el.offsetHeight;
    height.current = now;
    if (was === null || reducedMotion()) return;
    // Centred, a group grown by d stands d/2 higher: it starts that far down, where it was.
    const down = (now - was) / 2;
    const from = before?.auni;
    const auni = from ? auniIn(el) : null;
    const at = auni?.getBoundingClientRect();
    if (from && auni && at?.width) {
      void springTo(
        auni,
        {
          x: from.x + from.width / 2 - (at.x + at.width / 2),
          y: from.y + from.height / 2 - (at.y + at.height / 2 + down),
          scale: from.width / at.width,
        },
        { x: 0, y: 0, scale: 1 },
      );
      // The page's own words arrive as Auni settles in over them.
      for (const part of el.children)
        if (part !== auni)
          part.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: durations.standard,
            delay: durations.instant,
            easing: easings.standard,
            fill: "backwards",
          });
    }
    if (down !== 0) void springTo(el, { y: down }, { y: 0 });
  });
  useLayoutEffect(() => {
    const el = group.current;
    return () => {
      // Read by the next page only if it takes over in this same commit, when this one's DOM is
      // still on the page. An Auni not yet faded in (a boot shell's first 150ms) left nothing.
      const auni = el ? auniIn(el) : null;
      const shown = auni?.checkVisibility({ opacityProperty: true }) ?? false;
      leftBehind = {
        height: height.current,
        auni: auni && shown ? auni.getBoundingClientRect() : null,
      };
      queueMicrotask(() => {
        leftBehind = null;
      });
    };
  }, [group]);
}

/**
 * Auni's size on a gate: a step up from a first-run step's (state-page.tsx), a step down from
 * the opening's 96, which is Auni's own moment.
 */
const GATE_AUNI: AuniSize = 64;

/**
 * Auni at the head of a gate, in the state of the moment: idle wherever Auni itself is fine and
 * the owner has a step to take, sorry only when something is wrong at Auni's end. Its eyes are on
 * the way on (`lookAt`), the one thing to do; a mood with a look of its own (sorry's, down) keeps
 * that.
 */
export function GateAuni({
  mood,
  lookAt,
}: {
  readonly mood: AuniMood;
  readonly lookAt?: AuniLook | null;
}) {
  return <StateAuni mood={mood} size={GATE_AUNI} follows lookAt={lookAt} />;
}

/** A gate's title: every whole-page moment's, balanced over two lines when it needs them. */
export function GateTitle({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return <h1 className={cn(STATE_TITLE, "max-w-md", className)}>{children}</h1>;
}

/**
 * A whole page before the app: Auni (`mascot`, its state now) with its eyes on the way on, the
 * title, at most one short line under it (`description`, only where it changes what the owner
 * does), and the way on (`children`): a command to copy, a link, a button.
 */
export function StandalonePage({
  title,
  mascot = "idle",
  description,
  children,
}: {
  readonly title: ReactNode;
  readonly mascot?: AuniMood;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
}) {
  const [wayOn, setWayOn] = useState<HTMLDivElement | null>(null);
  return (
    <GateFrame>
      <GateAuni mood={mascot} lookAt={wayOn} />
      <GateTitle>{title}</GateTitle>
      {description ? (
        // Its words as far from the title's as the way on is from them: one block, evenly spaced.
        <p className="mt-3 max-w-sm text-ui text-pretty text-ink-2">{description}</p>
      ) : null}
      {children ? <GateWayOn ref={setWayOn}>{children}</GateWayOn> : null}
    </GateFrame>
  );
}

/** The way on under a gate's words: every whole-page moment's (state-page.tsx). */
export function GateWayOn({
  children,
  ref,
}: {
  readonly children: ReactNode;
  readonly ref?: Ref<HTMLDivElement>;
}) {
  return <StateWayOn ref={ref}>{children}</StateWayOn>;
}

/**
 * The first blink of a page while it asks who this browser is, or waits for Auni to answer:
 * Auni in the middle of the paper, waking for the owner, then thinking gently until Auni
 * answers, one Auni through both waits, so the one becomes the other. Asking who this is takes a
 * blink, so it has no words; a start takes longer, so it says so (`title`), as every gate's
 * title does, fading in under Auni as the group rises to keep it centred. What either waits for
 * is `label`, read aloud. Nothing shows for the first 150ms, so a quick open draws nothing.
 *
 *         (o_o)          96, the opening
 *     Starting Auni      starting only
 */
export function BootShell({
  label,
  title,
}: {
  /** What a screen reader hears for the whole page. */
  readonly label: string;
  readonly title?: string;
}) {
  return (
    <GateFrame role="status" aria-label={label}>
      <div className="flex flex-col items-center auni-appear-late">
        <Opening />
        {title ? (
          <GateTitle className="mt-4 [animation:auni-fade-in_240ms_ease-out_both]">
            {title}
          </GateTitle>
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
 * A command the owner runs in the terminal where Auni runs, as a gate's way on, drawn the way
 * Auni shows anything to take elsewhere (Add money's address, a sign-in code): the thing itself,
 * then the page's ink Copy. The command sits in a wash row as a terminal shows it, after its
 * `$`, in Geist Mono, selectable by hand. Under the Copy, one quiet line that never moves the
 * page as it comes or changes: `hint` (where to run it), and once copied `then`, the next step.
 * Auni never runs a command for the owner: a fresh pairing link is theirs to make.
 *
 *   [        $ auni pair         ]     the command, as the terminal shows it
 *   (         ⧉  Copy            )     the page's one ink pill
 *          Then open the link here     where to run it; once copied, what's next
 */
export function CommandToCopy({
  command,
  hint,
  then,
}: {
  readonly command: string;
  readonly hint?: string;
  readonly then?: string;
}) {
  // Copied once is enough: the next step stays once it came.
  const [done, setDone] = useState(false);
  return (
    <>
      <p className="flex h-14 items-center justify-center gap-2.5 rounded-field bg-well px-5 font-mono text-code">
        <span aria-hidden className="text-ink-3 select-none">
          $
        </span>
        <code className="min-w-0 truncate text-ink select-all">{command}</code>
      </p>
      <div className="relative mt-2 flex flex-col items-stretch gap-2">
        <CopyButton value={command} named={command} onCopied={() => setDone(true)} />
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
    </>
  );
}
