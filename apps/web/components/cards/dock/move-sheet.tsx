"use client";

import {
  Check,
  ChevronDown,
  KeyRound,
  NotebookPen,
  ShieldCheck,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { AppMark } from "@/components/apps/app-mark";
import { PairAgain } from "@/components/auth/pair-again";
import { cn } from "@/lib/utils";

import { MarkFace } from "../money/money-card-parts";
import { audioSoon, buzz, chime, unlockAudio } from "./feedback";
import { HoldGate } from "./hold";
import {
  FAILED_HOLD_MS,
  HOLD_DONE_MS,
  markStartsAt,
  RING_MS,
  TICK_MS,
  type Standing,
} from "./settle";
import type { DetailRow, SheetMark, SheetModel } from "./sheet-model";
import { ringFrom, SheetMotion } from "./sheet-motion";

/**
 * One money move's sheet, docked above the composer while it waits (direction.md 1): a caption,
 * one big number, the other side in its own unit, and two equal halves, Decline and a hollow pill
 * the owner holds until it fills and lets go to send. Its details open on a tap of the caption.
 * Once sent the pill becomes the status, and the dock folds the sheet into its receipt.
 *
 * What the owner allows is what this draws: every word comes from the card core sealed (see
 * sheet-model.ts), and the hold's rules (hold.ts) make allowing it a deliberate act.
 */

export type AllowResult =
  | { readonly kind: "sent" }
  | { readonly kind: "refused"; readonly reason: string; readonly pairAgain?: boolean };

/** How the owner's moment with a sheet ended, for the dock to fold it. */
export type SheetEnd = "landed" | "later" | "unsure" | "gone";

/** "rest" waits for the hold; "flight" is sent; "retry" offers it again after a failure. */
type Step = "rest" | "flight" | "retry" | "closed";

export interface MoveSheetProps {
  readonly model: SheetModel;
  readonly standing: Standing;
  /** In front: it can be held. Behind: whole but inert, showing only its top edge. */
  readonly front: boolean;
  /** Waiting behind the front: its 6px edge brings it forward. */
  readonly edge: boolean;
  /** Shrunk to one line (a phone scrolled far up): it can't be allowed in that form. */
  readonly compact?: boolean;
  /**
   * A plan short of cash where its buys run: the pill is Add money for what's missing until
   * enough lands, and the reason line says how much.
   */
  readonly short?: { readonly usd: string; readonly network: string } | null;
  readonly onAddMoney?: () => void;
  /** A plan's legs that have finished, by their moves: each logo takes its check or cross. */
  readonly legsDone?: ReadonlyMap<string, "done" | "failed">;
  readonly onMotion: (motion: SheetMotion | null) => void;
  readonly onAllow: () => Promise<AllowResult>;
  readonly onRetry: () => Promise<AllowResult>;
  readonly onDecline: () => void;
  readonly onClose: () => void;
  readonly onEnd: (end: SheetEnd) => void;
  /** Its height changed (details opened or shut): the thread follows. */
  readonly onResize: () => void;
  readonly onBringForward: () => void;
  readonly onExpand: () => void;
  /** Says something to a screen reader. */
  readonly say: (words: string) => void;
}

const now = () => performance.now();
/** An event's own time, kept within the last two frames so a stale stamp can't skip the fill. */
const eventTime = (stamp: number) => Math.min(now(), Math.max(stamp, now() - 32));

export function MoveSheet(props: MoveSheetProps) {
  const { model, standing, front, edge, compact = false } = props;
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const root = useRef<HTMLElement>(null);
  const motion = useRef<SheetMotion | null>(null);
  const gate = useRef(new HoldGate());
  const holder = useRef<number | string | null>(null);
  const armTimer = useRef(0);
  const assistTimer = useRef(0);
  const releasedAt = useRef(0);
  const gestured = useRef(false);
  const [step, setStep] = useState<Step>("rest");
  const [reason, setReason] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);
  const [open, setOpen] = useState(false);
  const [canRetry, setCanRetry] = useState(true);
  // After a failure, Decline's slot is Close and the pill is Hold to retry.
  const [closing, setClosing] = useState(false);
  const detailsId = useId();
  const howId = useId();

  useLayoutEffect(() => {
    if (!root.current) return undefined;
    const made = new SheetMotion(root.current);
    made.measureDetails();
    motion.current = made;
    latest.current.onMotion(made);
    return () => {
      motion.current = null;
      latest.current.onMotion(null);
    };
  }, []);

  // Its details can change (a withdrawal's review reads in later): the open height follows.
  useLayoutEffect(() => {
    motion.current?.measureDetails();
  }, [model, pairAgain]);

  const drain = useCallback((at?: number) => {
    window.clearTimeout(armTimer.current);
    holder.current = null;
    motion.current?.release(at);
  }, []);

  // In front and whole, presses open 500ms after it came there; behind or shrunk, none count.
  // A sheet comes to the front built and measured, and rises from the next frame, so the
  // earliest allow is a little over a second after it starts to arrive.
  useLayoutEffect(() => {
    if (step !== "rest") return;
    if (front && !compact) gate.current.arrive(now());
    else if (gate.current.close()) drain();
  }, [compact, drain, front, step]);

  // Core took it back or replaced it mid-press: the press ends, and nothing is sent.
  useEffect(() => {
    if (standing.kind === "gone" && step === "rest" && gate.current.close()) drain();
  }, [drain, standing.kind, step]);

  // ------------------------------------------------------------------ the hold

  const send = useCallback(async (retry: boolean) => {
    const sheet = motion.current;
    if (!sheet) return;
    window.clearTimeout(armTimer.current);
    window.clearTimeout(assistTimer.current);
    releasedAt.current = now();
    setReason(null);
    setPairAgain(false);
    setClosing(false);
    setStep("flight");
    sheet.flight();
    sheet.setWord("doing");
    latest.current.say(latest.current.model.doing);
    if (gestured.current) buzz(10);
    const answer = await (retry ? latest.current.onRetry() : latest.current.onAllow());
    if (answer.kind === "sent") return;
    // Core refused the allow itself: back to the full pill, which drains, and why.
    await sheet.refused();
    setReason(answer.reason);
    setPairAgain(answer.pairAgain === true);
    setClosing(retry);
    setStep(retry ? "retry" : "rest");
    latest.current.say(answer.reason);
    gate.current.reopen(now());
  }, []);

  const pressDown = (source: "pointer" | "key", who: number | string, at: number): boolean => {
    const sheet = motion.current;
    if (!sheet || (step !== "rest" && step !== "retry")) return false;
    const press = gate.current.down(source, who, at, sheet.fill.state().value);
    if (!press) return false;
    holder.current = who;
    sheet.pressDown(press.armAt - press.startedAt, at);
    audioSoon();
    window.clearTimeout(armTimer.current);
    armTimer.current = window.setTimeout(
      () => {
        if (gate.current.press?.holder === who) buzz(5);
      },
      Math.max(0, press.armAt - now()),
    );
    return true;
  };

  const pressUp = (who: number | string, at: number) => {
    const outcome = gate.current.up(who, at);
    if (outcome.kind === "send") {
      gestured.current = true;
      holder.current = null;
      void send(step === "retry");
    } else if (outcome.kind === "drain") drain(at);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // No focus and no text selection: the sheet never takes the keyboard from the composer.
    event.preventDefault();
    if (!pressDown("pointer", event.pointerId, eventTime(event.timeStamp))) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer can't be captured; its own events still reach the pill.
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (holder.current !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    const off = Math.max(
      box.left - event.clientX,
      event.clientX - box.right,
      box.top - event.clientY,
      event.clientY - box.bottom,
    );
    if (gate.current.move(event.pointerId, off).kind === "drain") drain();
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    pressUp(event.pointerId, eventTime(event.timeStamp));
    unlockAudio();
  };

  const lose = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (holder.current !== event.pointerId) return;
    if (gate.current.cancel().kind === "drain") drain();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (event.repeat || holder.current !== null) return;
    pressDown("key", event.key, eventTime(event.timeStamp));
  };

  const onKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (event.key !== holder.current) return;
    pressUp(event.key, eventTime(event.timeStamp));
    unlockAudio();
  };

  const onBlur = () => {
    if (typeof holder.current === "string" && gate.current.cancel().kind === "drain") drain();
    if (gate.current.disarm()) drain();
  };

  // A click no pointer or key made is a screen reader's or a switch's: the first fills and
  // asks again, a second within 4s sends.
  const onClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (step !== "rest" && step !== "retry") return;
    const outcome = gate.current.click(now());
    if (outcome.kind === "fill") {
      motion.current?.assistFill();
      props.say(`Activate again to ${model.verb} ${model.hero.value}`);
      window.clearTimeout(assistTimer.current);
      assistTimer.current = window.setTimeout(() => {
        if (gate.current.disarm()) drain();
      }, 4_000);
    } else if (outcome.kind === "send") {
      gestured.current = true;
      void send(step === "retry");
    }
  };

  // ------------------------------------------------------------------ after the release

  // Core answers: the mark draws within a frame, but never so early that it lands sooner than
  // 600ms after the release, and "Bought" stays a moment, or less once the owner moves on.
  const answered = useRef<Standing["kind"] | null>(null);
  useEffect(() => {
    if (step !== "flight") {
      answered.current = null;
      return undefined;
    }
    const kind = standing.kind;
    if (kind === "waiting" || kind === "sending" || answered.current === kind) return undefined;
    answered.current = kind;
    const sheet = motion.current;
    if (!sheet) return undefined;
    let live = true;
    const timers: number[] = [];
    const offs: (() => void)[] = [];
    const later = (ms: number, then: () => void) => {
      timers.push(window.setTimeout(then, ms));
    };
    const end = (how: SheetEnd) => {
      if (live) latest.current.onEnd(how);
    };
    // Once the tick has landed, any typing, scrolling or press folds it at once.
    const foldAfter = (drawn: number, how: SheetEnd) => {
      const landedAt = now() + drawn;
      let done = false;
      const types = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
      const off = () => {
        for (const type of types) document.removeEventListener(type, hurry, true);
      };
      const finish = () => {
        if (done) return;
        done = true;
        off();
        end(how);
      };
      function hurry() {
        if (now() >= landedAt) finish();
      }
      for (const type of types)
        document.addEventListener(type, hurry, { capture: true, passive: true });
      offs.push(off);
      later(drawn + HOLD_DONE_MS, finish);
    };
    later(Math.max(0, markStartsAt(releasedAt.current, now()) - now()), () => {
      const said = latest.current.standing;
      if (kind === "landed" || kind === "later") {
        if (gestured.current)
          chime(sheet.reduced ? 0 : RING_MS + TICK_MS, releasedAt.current, now());
        const drawn = sheet.drawMark("check", kind === "later" ? "later" : "done");
        later(drawn, () => {
          latest.current.say(kind === "later" ? "Sent" : latest.current.model.done);
          if (gestured.current) buzz([8, 70, 8]);
        });
        foldAfter(drawn, kind);
      } else if (kind === "unsure") {
        sheet.setWord("checking");
        latest.current.say("Checking");
        later(1_500, () => end("unsure"));
      } else if (kind === "failed") {
        const why = said.kind === "failed" ? said.reason : null;
        sheet.quietBar();
        const drawn = sheet.drawMark("cross", "failed");
        later(drawn / 2, () => setReason(why));
        latest.current.say(`Not sent. ${why ?? ""}`);
        setCanRetry(said.kind === "failed" && said.retry);
        // It stays a moment, then the bar shrinks back to its half and Decline returns as Close.
        later(drawn + FAILED_HOLD_MS, () => {
          setClosing(true);
          void sheet.shrinkBack().then(() => {
            if (!live) return;
            gate.current.reopen(now());
            setStep("retry");
          });
        });
      } else if (kind === "gone") {
        end("gone");
      }
    });
    return () => {
      live = false;
      for (const timer of timers) window.clearTimeout(timer);
      for (const off of offs) off();
    };
  }, [standing.kind, step]);

  // ------------------------------------------------------------------ the rest of the sheet

  const toggle = () => {
    const sheet = motion.current;
    if (!sheet || !front || compact) return;
    sheet.measureDetails();
    sheet.setReview(!sheet.open);
    setOpen(sheet.open);
    props.onResize();
  };

  const decline = () => {
    if (step === "retry") {
      setStep("closed");
      props.say("Not sent");
      props.onClose();
      return;
    }
    if (step !== "rest" || !front) return;
    if (gate.current.close()) drain();
    props.say("Declined");
    props.onDecline();
  };

  const holds = model.commit === "hold" || closing;
  const pillWords = closing ? "Hold to retry" : holds ? `Hold to ${model.verb}` : model.tapLabel;
  const onlyClose = closing && !canRetry;
  // Short of cash, it can't go yet: the way on is adding what's missing.
  const short = step === "rest" && !reason ? (props.short ?? null) : null;

  return (
    <>
      <section
        ref={root}
        role="group"
        aria-label={model.aria}
        aria-hidden={!front || compact || undefined}
        inert={!front || compact}
        data-sheet={model.id}
        className="relative origin-top px-4 pt-5 pb-8 text-center"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || step !== "rest" || !front) return;
          event.preventDefault();
          decline();
        }}
      >
        {/* The surface: solid, so money reads crisply; it grows upward when details open. */}
        <div
          data-part="bg"
          aria-hidden
          className="absolute inset-x-0 top-[calc(-1*var(--details,0px))] bottom-0 rounded-t-sheet bg-card shadow-(--dock-lift) ring-1 ring-border"
        />
        <div data-part="top" className="relative z-[2]">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={toggle}
            className="group/face flex w-full touch-manipulation flex-col items-center rounded-card focus-ring"
          >
            <span className="sr-only">{open ? "Hide details" : "Details"}</span>
            <span
              aria-hidden
              className="flex h-6 max-w-full items-center justify-center gap-2 text-ui font-medium text-ink"
            >
              <Marks marks={model.marks} size={20} />
              <span className="min-w-0 truncate">{model.caption}</span>
              <span
                data-part="chevron"
                className="flex size-3.5 flex-none text-muted-foreground transition-colors group-hover/face:text-ink"
              >
                <ChevronDown className="size-3.5" strokeWidth={2.25} />
              </span>
            </span>
            <span
              aria-hidden
              className="mt-2.5 flex h-[52px] items-baseline justify-center gap-1.5 whitespace-nowrap"
            >
              {model.hero.qualifier ? (
                <span className="text-touch font-medium text-muted-foreground">
                  {model.hero.qualifier}
                </span>
              ) : null}
              <span
                data-part="hero"
                className={cn(
                  "inline-block origin-top-left text-ink tabular-nums",
                  model.hero.money ? "text-hero-money" : "max-w-[18ch] truncate text-title",
                )}
              >
                {model.hero.value}
              </span>
            </span>
            <span
              aria-hidden
              className="mt-1.5 flex h-5 max-w-full items-center justify-center gap-2.5 text-ui whitespace-nowrap text-muted-foreground tabular-nums"
            >
              {model.legs.length > 0 ? (
                model.legs.slice(0, 3).map((leg) => (
                  <span key={leg.key} className="inline-flex items-center gap-1.5">
                    <span className="relative flex">
                      <MarkFace mark={leg.mark} size={16} />
                      {/* In flight, each leg's logo takes a small check (or cross) as it finishes. */}
                      {step !== "rest" && props.legsDone?.get(leg.key) ? (
                        <LegBadge ok={props.legsDone.get(leg.key) === "done"} />
                      ) : null}
                    </span>
                    {leg.amount}
                  </span>
                ))
              ) : (
                <span className="min-w-0 truncate">{model.sub}</span>
              )}
              {model.legs.length > 3 ? <span>+{model.legs.length - 3}</span> : null}
            </span>
          </button>
          {model.warning ? (
            <p
              aria-hidden
              className="mt-2 flex min-h-[18px] items-center justify-center gap-1.5 text-caption font-medium text-balance text-ink"
            >
              <WarningIcon icon={model.warning.icon} />
              <span>{model.warning.text}</span>
            </p>
          ) : null}
          {/* Held empty at rest: where a reason appears, so nothing moves for one. */}
          <p
            aria-live="polite"
            className="-mx-2 mt-2 flex h-[18px] items-center justify-center text-caption text-ink/80"
          >
            <span className="min-w-0 truncate">
              {reason ?? (short ? `${short.usd} short on ${short.network}` : null)}
            </span>
          </p>
        </div>

        {/* Uncovered by the sheet's own top edge as it rises, never drawn over the words above. */}
        <div
          data-part="details"
          id={detailsId}
          aria-hidden={!open}
          className="invisible absolute inset-x-0 bottom-[94px] z-[1] mx-auto w-[min(456px,calc(100%-32px))] overflow-hidden text-left"
        >
          <div data-part="details-in" className="border-t border-hairline pt-1.5 opacity-0">
            {pairAgain ? (
              <PairAgain className="my-2" then="Then hold again. Nothing was sent." />
            ) : null}
            {model.context ? (
              <p className="py-1.5 text-caption text-muted-foreground">{model.context}</p>
            ) : null}
            <Details rows={model.details} />
          </div>
        </div>

        <div
          data-part="acts"
          className="relative z-[1] mx-auto mt-3.5 grid h-12 w-full max-w-[456px] grid-cols-2 gap-2.5"
        >
          <button
            type="button"
            data-part="decline"
            className={cn(
              "relative h-12 touch-manipulation rounded-full bg-accent text-touch font-semibold text-ink transition-colors hover:bg-surface focus-ring data-pressed:bg-surface data-pressed:transition-none sm:text-ui",
              onlyClose && "col-span-2",
            )}
            onPointerDown={(event) => {
              if (event.pointerType === "mouse" && event.button !== 0) return;
              if (step === "flight") return;
              motion.current?.declineDown(true);
              const up = () => {
                motion.current?.declineDown(false);
                window.removeEventListener("pointerup", up);
                window.removeEventListener("pointercancel", up);
              };
              window.addEventListener("pointerup", up);
              window.addEventListener("pointercancel", up);
            }}
            onClick={decline}
            aria-disabled={step === "flight" || undefined}
          >
            {closing ? "Close" : "Decline"}
            <i
              data-part="decline-dark"
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-[inherit] bg-shade/14 opacity-0"
            />
          </button>
          <div
            data-part="bar"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1] opacity-0 data-off:[&>i]:bg-surface"
          >
            <i className="absolute top-0 left-0 block h-full w-12 rounded-full bg-primary" />
            <i className="absolute inset-y-0 right-6 left-6 block origin-right bg-primary" />
            <i className="absolute top-0 right-0 block h-full w-12 rounded-full bg-primary" />
          </div>
          {short ? (
            <button
              type="button"
              onClick={props.onAddMoney}
              className="relative z-[3] h-12 rounded-full bg-primary text-touch font-semibold text-primary-foreground hover:bg-primary/90 focus-ring sm:text-ui"
            >
              Add {short.usd}
            </button>
          ) : null}
          <div
            data-part="hold"
            className={cn("relative z-[2] h-12", (onlyClose || short) && "hidden")}
          >
            <button
              type="button"
              data-pill=""
              aria-describedby={holds ? howId : undefined}
              aria-disabled={step === "flight" || undefined}
              onPointerDown={holds ? onPointerDown : undefined}
              onPointerMove={holds ? onPointerMove : undefined}
              onPointerUp={holds ? onPointerUp : undefined}
              onPointerCancel={holds ? lose : undefined}
              onLostPointerCapture={holds ? lose : undefined}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={holds ? onKeyDown : undefined}
              onKeyUp={holds ? onKeyUp : undefined}
              onBlur={holds ? onBlur : undefined}
              onClick={
                holds
                  ? onClick
                  : () => {
                      // An ask that moves no money is one tap, still never in its first 500ms.
                      if (!front || step !== "rest" || !gate.current.ready(now())) return;
                      gate.current.close();
                      void send(false);
                    }
              }
              className={cn(
                "relative isolate block size-full touch-pan-y rounded-full text-touch font-semibold select-none [-webkit-touch-callout:none] focus-ring sm:text-ui",
                holds
                  ? "text-link before:absolute before:inset-0 before:rounded-[inherit] before:shadow-[inset_0_0_0_1.5px_var(--primary)] hover:before:bg-primary/6 data-pressed:before:bg-primary/12"
                  : "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap">
                {pillWords}
              </span>
              <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[inherit]">
                <span
                  data-part="fill"
                  className="absolute inset-0 -translate-x-full overflow-hidden bg-primary"
                >
                  <span
                    data-part="fill-label"
                    className="absolute inset-0 flex translate-x-full items-center justify-center whitespace-nowrap text-primary-foreground"
                  >
                    {pillWords}
                  </span>
                </span>
              </span>
              <i
                data-part="dark"
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[inherit] bg-shade/14 opacity-0"
              />
            </button>
            <span hidden id={howId}>
              press and hold, then release
            </span>
          </div>
          <div
            data-part="status"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[3] text-touch font-semibold sm:text-ui"
          >
            <span
              data-part="unit"
              className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap text-primary-foreground opacity-0 data-off:text-ink"
            >
              <DoneMark />
              <span className="relative inline-grid justify-items-start">
                {(
                  [
                    ["doing", model.doing],
                    ["done", model.done],
                    ["later", "Sent"],
                    ["failed", "Not sent"],
                    ["checking", "Checking"],
                  ] as const
                ).map(([word, said]) => (
                  <span key={word} data-word={word} className="invisible col-start-1 row-start-1">
                    {said}
                  </span>
                ))}
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* Phone, scrolled far up: one line, which opens the sheet again. */}
      <button
        type="button"
        data-part="compact"
        tabIndex={compact ? 0 : -1}
        aria-hidden={!compact}
        onClick={props.onExpand}
        className={cn(
          "absolute inset-x-0 top-0 z-[3] flex h-[52px] items-center gap-2.5 px-4 text-left text-touch font-medium text-ink transition-opacity duration-150",
          compact ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <Marks marks={model.marks} size={22} />
        <span className="min-w-0 flex-1 truncate">{model.caption}</span>
        <span className="font-semibold tabular-nums">{model.hero.value}</span>
        <ChevronDown aria-hidden className="size-4 rotate-180 text-muted-foreground" />
      </button>

      {/* Behind the front: a 6px edge to see, a button to bring it forward. */}
      {edge ? (
        <button
          type="button"
          aria-label={`Bring forward: ${model.aria}`}
          onClick={props.onBringForward}
          className="auni-touch-target absolute inset-x-0 -top-2.5 z-[4] h-4 rounded-t-sheet focus-ring-inset"
        />
      ) : null}
    </>
  );
}

/** Logos side by side, each tucked under the one before it. */
export function Marks({
  marks,
  size,
}: {
  readonly marks: readonly SheetMark[];
  readonly size: number;
}) {
  return (
    <span aria-hidden className="flex flex-none items-center">
      {marks.map((mark, index) => (
        <span
          key={index}
          className={cn("flex rounded-full", index > 0 && "-ml-1.5 ring-2 ring-card")}
        >
          <SheetMarkFace mark={mark} size={size} />
        </span>
      ))}
    </span>
  );
}

/** One mark a sheet wears: a money card's, an app's, or one of Auni's own glyphs. */
export function SheetMarkFace({ mark, size }: { readonly mark: SheetMark; readonly size: number }) {
  if (mark.kind === "app") return <AppMark id={mark.app} name={mark.name} size={size} />;
  if (mark.kind === "glyph") {
    const Icon = mark.glyph === "auto" ? Zap : NotebookPen;
    return (
      <span
        className="flex items-center justify-center rounded-full bg-glyph-plate text-glyph-ink"
        style={{ width: size, height: size }}
      >
        <Icon className="size-3" strokeWidth={2.25} />
      </span>
    );
  }
  return <MarkFace mark={mark} size={size} />;
}

/** A plan leg's mark once it finished: a check where it landed, a cross where it didn't. */
function LegBadge({ ok }: { readonly ok: boolean }) {
  const Icon = ok ? Check : X;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute -top-1 -right-1.5 flex size-3 items-center justify-center rounded-full text-paper ring-[1.5px] ring-card",
        ok ? "bg-success" : "bg-destructive",
      )}
    >
      <Icon className="size-2" strokeWidth={3.5} />
    </span>
  );
}

function WarningIcon({ icon }: { readonly icon: "key" | "alert" | "shield" }) {
  const Icon = icon === "key" ? KeyRound : icon === "alert" ? TriangleAlert : ShieldCheck;
  return <Icon aria-hidden className="size-3.5 flex-none text-muted-foreground" />;
}

/** An address in groups of four, as people check one: "0x7a3F 9c2E 41b8 ...". */
function groupsOfFour(address: string): string {
  const evm = address.startsWith("0x");
  const groups = (evm ? address.slice(2) : address).match(/.{1,4}/gu) ?? [];
  return `${evm ? "0x" : ""}${groups.join(" ")}`;
}

function Details({ rows }: { readonly rows: readonly DetailRow[] }) {
  return (
    <dl className="flex flex-col">
      {rows.map((row, index) =>
        row.prose ? (
          <div key={index} className="py-1.5">
            <dt className="text-caption text-muted-foreground">{row.label}</dt>
            <dd
              className={cn(
                "mt-0.5 text-caption text-pretty break-words",
                row.strong ? "font-medium text-ink" : "text-ink/80",
              )}
            >
              {row.value}
            </dd>
          </div>
        ) : (
          <div
            key={index}
            className={cn(
              "flex min-h-[30px] justify-between gap-4 text-caption sm:text-ui",
              row.address ? "items-start py-1.5" : "items-center",
            )}
          >
            <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
              {row.mark ? <MarkFace mark={row.mark} size={16} /> : null}
              {row.label}
            </dt>
            <dd
              className={cn(
                "min-w-0 text-right break-words tabular-nums",
                row.address && "max-w-[17em] font-mono text-code break-words",
                row.tone === "gain"
                  ? "text-positive"
                  : row.tone === "loss"
                    ? "text-negative"
                    : "text-ink",
                row.strong && "font-medium",
              )}
            >
              {row.address ? groupsOfFour(row.value) : row.value}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}

/** The status's one mark: a spinner that closes into a ring and draws a tick, or a cross. */
function DoneMark() {
  const stroke =
    "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.2]";
  const drawn = { pathLength: 100, strokeDasharray: "100 100", strokeDashoffset: 100 } as const;
  return (
    <span className="relative size-[18px] flex-none [[data-off]_&]:text-negative">
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className={cn("absolute inset-0 size-[18px] overflow-visible", stroke)}
      >
        <circle cx="10" cy="10" r="8" className="opacity-30" />
        <path data-stroke="ring" d={ringFrom(0)} {...drawn} />
        <path data-stroke="check" d="M6 10.4l2.8 2.8 5.2-5.5" {...drawn} />
        <path data-stroke="cross" d="M7.6 7.6l4.8 4.8" {...drawn} />
        <path data-stroke="cross" d="M12.4 7.6l-4.8 4.8" {...drawn} />
      </svg>
      <svg
        aria-hidden
        data-part="spin"
        viewBox="0 0 20 20"
        className={cn("auni-dock-spin absolute inset-0 size-[18px] overflow-visible", stroke)}
      >
        <path d="M10 2a8 8 0 0 1 8 8" />
      </svg>
    </span>
  );
}
