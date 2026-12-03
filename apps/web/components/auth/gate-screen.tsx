// The boot shell's idea adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/
// index.html's boot shell, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The pages themselves are Auni's own (Halo).
"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";

import { type AuniHandle, type AuniLook, type AuniMood } from "@/components/brand/auni";
import { Opening } from "@/components/brand/opening";
import { STATE_AUNI, STATE_TITLE, StateAuni, StateStage } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";
import { COPY_BLOCKED, CopyFace } from "@/components/ui/copy-button";
import { durations, easings, reducedMotion, springTo } from "@/lib/motion";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Every page before the app is one moment on the paper, drawn as every whole-page moment is
 * (`StateStage`): Auni and the title (`children`), then the way on (`wayOn`), one group at the
 * page's optical middle on a computer, the way on at the foot of a phone. When what's in it
 * changes (a line arriving under a title, or a gate taking over from the boot shell), the
 * group's middle stays put and its top moves by half the change: it rises (or sinks) there on
 * the `settle` spring from where it stood, and a gate's Auni comes from where the boot shell's
 * stood, at its size, so Auni glides rather than jumps. A page taller than the window scrolls
 * from its top.
 */
export function GateFrame({
  children,
  wayOn,
  wayOnRef,
  wayOnClassName,
  ...main
}: {
  readonly children: ReactNode;
  readonly wayOn?: ReactNode;
  /** For Auni to look at. */
  readonly wayOnRef?: Ref<HTMLDivElement>;
  readonly wayOnClassName?: string;
  readonly role?: "status";
  readonly "aria-label"?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  useRiseFromLast(group);
  return (
    <main
      id="main-content"
      {...main}
      className="flex min-h-dvh flex-col bg-paper px-4 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] text-ink sm:px-6 sm:py-10"
    >
      <StateStage
        group={group}
        head={children}
        wayOn={wayOn}
        wayOnRef={wayOnRef}
        wayOnClassName={wayOnClassName}
      />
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
      // The page's own words arrive as Auni settles in over them: each part of the group, and
      // each beside Auni in the part it stands in.
      const parts = [...el.children].flatMap((part) =>
        part.contains(auni) ? [...part.children] : [part],
      );
      for (const part of parts)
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
 * Auni at the head of a gate, in the state of the moment: idle wherever Auni itself is fine and
 * the owner has a step to take, sorry only when something is wrong at Auni's end. Its eyes are
 * held on the way on (`lookAt`, its Copy or its Open), squarely, and so under reduced motion too;
 * a mood with a look of its own (sorry's, down) keeps that. Where the page meets the owner with a
 * small letdown (a spent link), it sighs as it arrives and keeps a little of it (`letdown`): its
 * lids a touch lower and its curl settled, never sorry, so even a still says it.
 */
export function GateAuni({
  mood,
  lookAt,
  letdown = false,
}: {
  readonly mood: AuniMood;
  readonly lookAt?: AuniLook | null;
  readonly letdown?: boolean;
}) {
  const auni = useRef<AuniHandle>(null);
  // A beat after it shows, once its eyes are on the way on, so the sigh is seen from its start.
  useEffect(() => {
    if (!letdown) return undefined;
    const sigh = setTimeout(() => auni.current?.letdown(0.8), SIGH_AFTER_MS);
    return () => clearTimeout(sigh);
  }, [letdown]);
  return <StateAuni ref={auni} mood={mood} size={STATE_AUNI} follows lookAt={lookAt} />;
}

/** How long after a gate shows its Auni sighs, when it does. */
const SIGH_AFTER_MS = 500;

/**
 * Where a gate's Auni looks: the thing to press in its way on (Copy, Open), else the way on
 * itself, read every frame, so a resize or a line arriving under it is followed.
 */
export function useWayOnLook(wayOn: HTMLElement | null): AuniLook | null {
  return useMemo(() => {
    if (!wayOn) return null;
    return () => {
      const shown = [...wayOn.querySelectorAll("button, a")].find(
        (action) => action.getClientRects().length > 0,
      );
      const box = (shown ?? wayOn).getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
  }, [wayOn]);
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
  letdown,
  description,
  children,
}: {
  readonly title: ReactNode;
  readonly mascot?: AuniMood;
  /** Auni sighs as the page arrives and keeps a little of it (a spent link). */
  readonly letdown?: boolean;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
}) {
  const [wayOn, setWayOn] = useState<HTMLDivElement | null>(null);
  const look = useWayOnLook(wayOn);
  return (
    <GateFrame wayOn={children} wayOnRef={setWayOn}>
      <GateAuni mood={mascot} lookAt={look} letdown={letdown} />
      <GateTitle>{title}</GateTitle>
      {description ? (
        <p className="mt-3 max-w-sm text-ui text-pretty text-ink-2">{description}</p>
      ) : null}
    </GateFrame>
  );
}

/**
 * The first blink of a page while it asks who this browser is, or waits for Auni to answer:
 * Auni in the middle of the paper, waking for the owner and looking at them, one Auni through
 * both waits, so the one becomes the other. Asking who this is takes a blink, so it has no words;
 * a start (`starting`) takes longer, so Auni thinks and the page says so, as every gate's title
 * does. The title's line is kept from the first blink, so Auni stands in one place through both
 * waits and the words fade in under it. What either waits for is `label`, read aloud. Nothing
 * shows for the first 150ms, so a quick open draws nothing.
 *
 *         (o_o)          96, the opening; thinking while Auni starts
 *     Starting Auni      starting only; its line kept either way
 */
export function BootShell({
  label,
  starting = false,
}: {
  /** What a screen reader hears for the whole page. */
  readonly label: string;
  readonly starting?: boolean;
}) {
  return (
    <GateFrame role="status" aria-label={label}>
      <div className="flex flex-col items-center auni-appear-late">
        <Opening starting={starting} />
        <div className="mt-4 min-h-lh text-title">
          {starting ? (
            <GateTitle className="[animation:auni-fade-in_240ms_ease-out_both]">
              Starting Auni
            </GateTitle>
          ) : null}
        </div>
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
 * A command the owner runs in the terminal where Auni runs, as a gate's way on: one wash row, the
 * command as a terminal shows it (after its `$`, in Geist Mono, selectable by hand) and the
 * page's ink Copy at its end, its word alone. Under the row, one quiet line, kept, so it never
 * moves the page as it comes or changes: `hint` (where to run it, from another device: so at
 * every width, from a computer as from a phone), once copied `then`
 * (the next step), or, if the browser refused the clipboard, the way round it. Auni never runs a
 * command for the owner: a fresh pairing link is theirs to make.
 *
 *   [ $ auni pair        ( Copy ) ]   the command, and Copy, 44px
 *            Run on evo-t1            where to run it; once copied, what's next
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
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === command;
  // Copied once is enough: the next step stays once it came.
  const [done, setDone] = useState(false);
  if (copied && !done) setDone(true);
  return (
    <div>
      <div className="flex h-14 items-center gap-3 rounded-field bg-well ps-5 pe-1.5">
        <p className="flex min-w-0 flex-1 gap-2.5 text-left font-mono text-body">
          <span aria-hidden className="text-ink-3 select-none">
            $
          </span>
          <code className="min-w-0 truncate text-ink select-all">{command}</code>
        </p>
        <Button
          type="button"
          onClick={() => clipboard.copy(command)}
          aria-label={copied ? "Copied" : `Copy ${command}`}
          className="sm:h-11"
        >
          <CopyFace copied={copied} mark={false} />
        </Button>
      </div>
      {/* Its line kept from the first, so nothing moves as it comes or changes, and a way on at
          a phone's foot keeps it on the page. */}
      <p role="status" className="mt-3 min-h-lh text-center text-ui text-pretty text-ink-2">
        {clipboard.blocked ? (
          COPY_BLOCKED
        ) : done && then ? (
          <span key="then" className="[animation:auni-fade-in_240ms_ease-out_both]">
            {then}
          </span>
        ) : (
          hint
        )}
      </p>
    </div>
  );
}
