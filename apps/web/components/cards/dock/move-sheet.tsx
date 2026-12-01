"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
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
  type ReactNode,
} from "react";

import { AppMark } from "@/components/apps/app-mark";
import { PairAgain } from "@/components/auth/pair-again";
import { NetworkQuestion } from "@/components/withdraw/network-question";
import { Address } from "@/components/ui/address";
import { Money } from "@/components/ui/money";
import { cn } from "@/lib/utils";

import { MarkFace } from "../money/money-card-parts";
import { buzz, chime } from "./feedback";
import { HOLD_PILL_CLASS, PILL_SHADE_CLASS, PillBloom, PillLight, PillWords } from "./hold-pill";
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
import { useHold } from "./use-hold";

/**
 * One money move's sheet, docked above the composer while it waits (direction.md 1): a caption,
 * one big number, the other side in its own unit, and the one strong act, an ink pill the owner
 * holds until Auni's light fills it and lets go to send, with Decline as quiet words under it.
 * Its details open on a tap of the caption. Once sent the pill becomes the status, which settles
 * back to ink with its tick, and the dock folds the sheet into its receipt.
 *
 *          (N)(T) Buy Nvidia and Tesla v
 *                  $2,700
 *            (N) $1,800   (T) $900
 *   ( ============ Hold to buy ============ )
 *                  Decline
 *   ---------------------------------------- 8px, then the composer
 *
 * What the owner allows is what this draws: every word comes from the card core sealed (see
 * sheet-model.ts), and the hold's rules (hold.ts) make allowing it a deliberate act.
 */

export type AllowResult =
  | { readonly kind: "sent" }
  | { readonly kind: "refused"; readonly reason: string; readonly pairAgain?: boolean }
  /** It was decided elsewhere, replaced or taken back before the allow got there: nothing went. */
  | { readonly kind: "gone" };

/** How the owner's moment with a sheet ended, for the dock to fold it. */
export type SheetEnd = "landed" | "later" | "unsure" | "gone";

/** "rest" waits for the hold; "flight" is sent; "retry" offers it again after a failure. */
type Step = "rest" | "flight" | "retry" | "closed";

export interface MoveSheetProps {
  readonly model: SheetModel;
  readonly standing: Standing;
  /** In front: it can be held. Behind: whole but inert, showing only its top edge. */
  readonly front: boolean;
  /** Waiting behind the front: its edge brings it forward. */
  readonly edge: boolean;
  /** Shrunk to one line (a phone scrolled far up): it can't be allowed in that form. */
  readonly compact?: boolean;
  /**
   * It can't be allowed yet, and this is the way on, in place of the pill: Add money for what a
   * plan is short of, or Check again for a withdrawal's address that couldn't be checked. The
   * reason line says why.
   */
  readonly instead?: Instead | null;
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

/** What a sheet offers in place of its hold while it can't be allowed, and why. */
export interface Instead {
  readonly label: string;
  readonly reason: string;
  readonly act: () => void;
}

const now = () => performance.now();

export function MoveSheet(props: MoveSheetProps) {
  const { model, standing, front, edge, compact = false } = props;
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const root = useRef<HTMLElement>(null);
  const motion = useRef<SheetMotion | null>(null);
  const releasedAt = useRef(0);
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
  }, [model, pairAgain, reason]);

  // It can't go yet: the way on stands in the pill's place, and the pill can't be held.
  const instead = step === "rest" && !reason ? (props.instead ?? null) : null;

  const { gate, gestured, drain, handlers } = useHold({
    pill: () => motion.current?.pill ?? null,
    live: (step === "rest" || step === "retry") && !instead,
    onSend: () => void send(step === "retry"),
    onAssist: () => props.say(`Activate again to ${model.verb} ${model.hero.value}`),
  });

  // In front and whole, presses open 500ms after it came there; behind or shrunk, none count.
  // A sheet comes to the front built and measured, and rises from the next frame, so the
  // earliest allow is a little over a second after it starts to arrive.
  useLayoutEffect(() => {
    if (step !== "rest") return undefined;
    if (gate.close()) drain();
    if (!front || compact) return undefined;
    // The 500ms count from the frame it starts to rise in, never from the commit a frame before.
    const frame = requestAnimationFrame((time) => gate.arrive(time));
    return () => cancelAnimationFrame(frame);
  }, [compact, drain, front, gate, step]);

  // Core took it back or replaced it mid-press: the press ends, and nothing is sent.
  useEffect(() => {
    if (standing.kind === "gone" && step === "rest" && gate.close()) drain();
  }, [drain, gate, standing.kind, step]);

  // ------------------------------------------------------------------ the hold

  // Until core answers the allow (or the retry), where the card stood is the attempt before:
  // a retry's old failure is never drawn again for the attempt still on its way.
  const asking = useRef(false);
  const [answers, setAnswers] = useState(0);
  const send = useCallback(
    async (retry: boolean) => {
      const sheet = motion.current;
      if (!sheet) return;
      releasedAt.current = now();
      setReason(null);
      setPairAgain(false);
      setClosing(false);
      setStep("flight");
      sheet.flight();
      sheet.setWord("doing");
      latest.current.say(latest.current.model.doing);
      if (gestured.current) buzz(10);
      asking.current = true;
      const answer = await (retry ? latest.current.onRetry() : latest.current.onAllow());
      asking.current = false;
      setAnswers((count) => count + 1);
      if (answer.kind === "sent") return;
      // Decided elsewhere before the allow got there: nothing went, and it sinks as it came.
      if (answer.kind === "gone") {
        latest.current.onEnd("gone");
        return;
      }
      // Core refused the allow itself: back to the full pill, which drains, and why.
      await sheet.refused();
      setReason(answer.reason);
      setPairAgain(answer.pairAgain === true);
      setClosing(retry);
      setStep(retry ? "retry" : "rest");
      latest.current.say(answer.reason);
      gate.reopen(now());
    },
    [gate, gestured],
  );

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
    if (asking.current) return undefined;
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
      } else if (kind === "closed" || (kind === "failed" && said.kind === "failed" && said.maybe)) {
        // Core gave up, but part of it may have gone out, or the owner closed it held elsewhere:
        // never "Not sent", never a tick. Its row says so.
        sheet.setWord("unconfirmed");
        latest.current.say("Not confirmed");
        later(1_500, () => end("unsure"));
      } else if (kind === "failed") {
        const why = said.kind === "failed" ? said.reason : null;
        // A plan that partly went says so: some of its money moved.
        const partly = said.kind === "failed" && (said.landed?.length ?? 0) > 0;
        const drawn = sheet.drawMark("cross", partly ? "partly" : "failed");
        // The bar turns quiet on the frame its word does, when the ring closes.
        later(sheet.reduced ? 0 : RING_MS, () => sheet.quietBar());
        later(drawn / 2, () => setReason(why));
        latest.current.say(
          `${partly ? partlyWord(latest.current.model) : "Not sent"}. ${why ?? ""}`,
        );
        const retry = said.kind === "failed" && said.retry;
        setCanRetry(retry);
        // It stays a moment, then the bar shrinks back to its half and Decline returns as Close.
        later(drawn + FAILED_HOLD_MS, () => {
          setClosing(true);
          void sheet.shrinkBack(retry).then(() => {
            if (!live) return;
            gate.reopen(now());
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
  }, [answers, gate, gestured, standing.kind, step]);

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
    if (gate.close()) drain();
    props.say("Declined");
    props.onDecline();
  };

  const holds = model.commit === "hold" || closing;
  // A simulation's check rides the sub line ("60 sMON in simulation"); anything the owner must
  // weigh has a line of its own.
  const checked = model.warning?.icon === "shield" && model.legs.length === 0 && model.sub !== null;
  // Opened, the details say the sub line's figures exactly, so it fades and they take its place,
  // when nothing else stands under it.
  const folds = model.to.length === 0 && (!model.warning || checked) && !reason;
  const pillWords = closing ? "Hold to retry" : holds ? `Hold to ${model.verb}` : model.tapLabel;
  const letGo = `Let go to ${closing ? "retry" : model.verb}`;
  const onlyClose = closing && !canRetry;

  return (
    <>
      <section
        ref={root}
        role="group"
        aria-label={model.aria}
        aria-hidden={!front || compact || undefined}
        inert={!front || compact}
        data-sheet={model.id}
        className="relative origin-top px-4 pt-5 pb-[30px] text-center"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !front) return;
          // The innermost thing first: open details shut, and only then does Escape decline.
          if (open) {
            event.preventDefault();
            toggle();
            return;
          }
          if (step !== "rest") return;
          event.preventDefault();
          decline();
        }}
      >
        {/* The surface: solid, so money reads crisply. Whole, every corner round, it stands 8px
            clear of the composer: the section runs on 18px under the box's top edge (where the
            dock is clipped), so its foot is 26px up. It grows upward when details open, by
            transform alone, so it is two pieces meeting 40px above its foot, each cut there:
            the top edge, which rises (`bg`), and the round foot, which stays. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [clip-path:inset(-100vh_-64px_66px_-64px)]"
        >
          <div
            data-part="bg"
            className={cn(
              "absolute inset-x-0 top-[calc(-1*var(--details,0px))] bottom-[26px] rounded-t-sheet shadow-float transition-colors duration-200",
              edge ? "bg-wash" : "bg-sheet",
            )}
          />
        </div>
        {/* The foot is the whole resting sheet, cut to its last 40px, so its shadow at the cut is
            the same as the top piece's and no seam shows. A card waiting behind the front wears
            the wash, so the edge it shows over the front reads as another card. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 bottom-[26px] rounded-sheet shadow-float transition-colors duration-200 [clip-path:inset(calc(100%-40px)_-64px_-64px_-64px)]",
            edge ? "bg-wash" : "bg-sheet",
          )}
        />
        <div data-part="top" className="relative z-[2]">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={toggle}
            className="group/face flex w-full touch-manipulation flex-col items-center rounded-stage focus-ring"
          >
            <span className="sr-only">{open ? "Hide details" : "Details"}</span>
            <span
              aria-hidden
              className="flex h-6 max-w-full items-center justify-center gap-2 text-heading text-ink"
            >
              <Marks marks={telling(model.marks)} size={20} on="sheet" />
              <span className="min-w-0 truncate">{model.caption}</span>
              <span
                data-part="chevron"
                className="-ml-0.5 flex size-3.5 flex-none text-ink-3 transition-colors group-hover/face:text-ink"
              >
                <ChevronDown className="size-3.5" strokeWidth={2.25} />
              </span>
            </span>
            <span
              aria-hidden
              className="mt-2 flex h-[52px] items-baseline justify-center whitespace-nowrap"
            >
              {/* An estimate's "about", drawn as the cents are: small, light, before the $. */}
              {model.hero.qualifier && model.hero.money ? (
                <span className="relative -top-2.5 mr-0.5 text-money">
                  <span className="cents">~</span>
                </span>
              ) : model.hero.qualifier ? (
                <span className="mr-1.5 text-body font-medium text-ink-2">
                  {model.hero.qualifier}
                </span>
              ) : null}
              <span
                data-part="hero"
                className={cn(
                  "inline-block origin-top-left text-ink",
                  model.hero.money ? "text-money" : "max-w-[18ch] truncate text-title tabular-nums",
                )}
              >
                {model.hero.money ? <Money value={model.hero.value} /> : model.hero.value}
              </span>
            </span>
            <span
              aria-hidden
              data-part="sub"
              data-folds={folds || undefined}
              className="mt-1 flex min-h-5 max-w-full items-center justify-center gap-4 text-ui whitespace-nowrap text-ink-2 tabular-nums"
            >
              {model.legs.length > 0 ? (
                model.legs.slice(0, 3).map((leg) => (
                  <span key={leg.key} className="inline-flex items-center gap-2">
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
                <span className="min-w-0 truncate">
                  {approx(model.sub)}
                  {/* What a simulation saw, which nothing else vouches for, says so. */}
                  {checked ? " in simulation" : null}
                </span>
              )}
              {model.legs.length > 3 ? <span>+{model.legs.length - 3}</span> : null}
            </span>
          </button>
          {/* Where its money goes, whole: its ends alone are what a planted address copies. */}
          {model.to.length > 0 ? (
            <p
              aria-hidden
              data-part="to"
              className="mx-auto mt-2 flex max-w-[20rem] flex-col gap-1 text-ui text-ink tabular-nums"
            >
              {model.to.map((address) => (
                <Address key={address} value={address} />
              ))}
            </p>
          ) : null}
          {model.warning?.icon === "network" ? (
            <NetworkQuestion aria-hidden text={model.warning.text} className="mx-auto mt-2" />
          ) : model.warning && !checked ? (
            <p
              aria-hidden
              className="mt-2 flex min-h-4 items-center justify-center gap-1.5 text-caption font-medium text-balance text-ink"
            >
              <WarningIcon icon={model.warning.icon} />
              <span>{model.warning.text}</span>
            </p>
          ) : null}
          {/* Why it can't go, or why it didn't: under the words, in the gap over the pill, so
              nothing moves for it, and none is kept empty at rest. */}
          <p
            aria-live="polite"
            className="absolute inset-x-0 top-full -mx-2 mt-0.5 flex h-4 items-center justify-center text-caption text-ink"
          >
            {pairAgain && reason ? (
              // The steps to pair again are long, so they wait one tap away, under this.
              <button
                type="button"
                aria-expanded={open}
                aria-controls={detailsId}
                onClick={toggle}
                className="min-w-0 truncate rounded-inner text-auni underline-offset-2 hover:underline focus-ring"
              >
                {reason}
              </button>
            ) : (
              <span className="min-w-0 truncate">{reason ?? instead?.reason ?? null}</span>
            )}
          </p>
        </div>

        {/* Uncovered by the sheet's own top edge as it rises, never drawn over the words above:
            a wash stage of rows, 16px over the pill. */}
        <div
          data-part="details"
          id={detailsId}
          aria-hidden={!open}
          className="invisible absolute inset-x-0 bottom-[142px] z-[1] mx-auto w-[min(456px,calc(100%-32px))] overflow-hidden text-left"
        >
          <div
            data-part="details-in"
            className="max-h-[min(22rem,45dvh)] overflow-y-auto overscroll-contain opacity-0"
          >
            <Details
              rows={model.details}
              context={model.context}
              onResize={() => {
                motion.current?.measureDetails();
                props.onResize();
              }}
              lead={
                pairAgain ? (
                  <PairAgain className="mx-4 my-3" then="Then hold again. Nothing was sent." />
                ) : null
              }
            />
          </div>
        </div>

        <div data-part="acts" className="relative z-[1] mx-auto mt-6 h-13 w-full max-w-[456px]">
          <div
            data-part="bar"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1] opacity-0 data-off:[&>i]:bg-wash"
          >
            <i className="absolute top-0 left-0 block h-full w-13 rounded-full bg-auni" />
            <i className="absolute inset-y-0 right-[26px] left-[26px] block origin-right bg-auni" />
            <i className="absolute top-0 right-0 block h-full w-13 rounded-full bg-auni" />
            {/* Sent: Auni's light goes out as the tick draws, and the pill is ink again. */}
            <span data-part="settled" className="absolute inset-0 rounded-full bg-ink opacity-0" />
          </div>
          {instead || onlyClose ? (
            // Nothing to hold: the way on is the one action, so it is the ink pill.
            <button
              type="button"
              onClick={instead ? instead.act : decline}
              className="relative z-[3] size-full rounded-full bg-ink text-body font-medium text-paper hover:bg-ink/88 focus-ring sm:text-ui"
            >
              {instead ? instead.label : "Close"}
            </button>
          ) : null}
          <div
            data-part="hold"
            className={cn("relative z-[2] h-13", (onlyClose || instead) && "hidden")}
          >
            <PillBloom />
            <button
              type="button"
              data-pill=""
              aria-describedby={holds ? howId : undefined}
              aria-disabled={step === "flight" || undefined}
              {...(holds ? handlers : {})}
              onContextMenu={handlers.onContextMenu}
              onClick={
                holds
                  ? handlers.onClick
                  : () => {
                      // An ask that moves no money is one tap, still never in its first 500ms.
                      if (!front || step !== "rest" || !gate.ready(now())) return;
                      gate.close();
                      void send(false);
                    }
              }
              className={cn(HOLD_PILL_CLASS, "text-body sm:text-ui", !holds && "hover:bg-ink/88")}
            >
              <i data-part="dark" aria-hidden className={PILL_SHADE_CLASS} />
              <PillLight />
              <PillWords words={pillWords} armed={holds ? letGo : null} />
            </button>
            <span hidden id={howId}>
              press and hold, then release
            </span>
          </div>
          <div
            data-part="status"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[3] text-body font-medium sm:text-ui"
          >
            <span
              data-part="unit"
              className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap text-paper opacity-0 data-off:text-ink"
            >
              <DoneMark />
              <span className="relative inline-grid justify-items-start">
                {(
                  [
                    ["doing", model.doing],
                    ["done", model.done],
                    ["later", "Sent"],
                    ["failed", "Not sent"],
                    ["partly", partlyWord(model)],
                    ["checking", "Checking"],
                    ["unconfirmed", "Not confirmed"],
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
        {/* Declining is never the strong act: quiet words under the pill, 44px tall to tap. */}
        <button
          type="button"
          data-part="decline"
          className={cn(
            "relative z-[1] mx-auto flex h-11 min-w-32 touch-manipulation items-center justify-center rounded-full px-6 text-body font-medium text-ink-2 transition-colors hover:text-ink focus-ring data-pressed:text-ink data-pressed:transition-none sm:text-ui",
            onlyClose && "invisible",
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
            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-shade/8 opacity-0"
          />
        </button>
      </section>

      {/* Phone, scrolled far up: one line, which opens the sheet again. */}
      <button
        type="button"
        data-part="compact"
        tabIndex={compact ? 0 : -1}
        aria-hidden={!compact}
        onClick={props.onExpand}
        className={cn(
          "absolute inset-x-0 top-0 z-[3] flex h-[52px] items-center gap-2.5 px-4 text-left text-body font-medium text-ink transition-opacity duration-150",
          compact ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <Marks marks={model.marks} size={22} on="sheet" />
        <span className="min-w-0 flex-1 truncate">{model.caption}</span>
        <span className="tabular-nums">
          {model.hero.qualifier ? (
            <span className="text-ink-2">
              {model.hero.money ? "~" : `${model.hero.qualifier} `}
            </span>
          ) : null}
          {model.hero.value}
        </span>
        <ChevronDown aria-hidden className="size-4 rotate-180 text-ink-2" />
      </button>

      {/* Behind the front: its edge, which says what it is (its marks and caption, as a pass in a
          wallet shows its name), and a button to bring it forward. */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-8 top-0 z-[3] flex h-5 items-center justify-center gap-1.5 text-caption font-medium text-ink-2 transition-opacity duration-200",
          edge ? "opacity-100" : "opacity-0",
        )}
      >
        <Marks marks={model.marks} size={12} on="wash" />
        <span className="min-w-0 truncate">{model.caption}</span>
        <ChevronUp className="size-3 flex-none text-ink-3" strokeWidth={2.5} />
      </span>
      {edge ? (
        <button
          type="button"
          aria-label={`Bring forward: ${model.aria}`}
          onClick={props.onBringForward}
          className="auni-touch-target absolute inset-x-0 top-0 z-[4] h-5 rounded-t-sheet focus-ring-inset"
        />
      ) : null}
    </>
  );
}

/** What a plan that partly went says on its bar: "Partly bought", or of a mix, "Partly done". */
function partlyWord(model: SheetModel): string {
  return `Partly ${model.done.toLowerCase()}`;
}

/**
 * Logos side by side, each tucked under the one before it, cut out of the surface they sit on
 * (`on`): a sheet, the page, or the wash.
 */
export function Marks({
  marks,
  size,
  on = "paper",
}: {
  readonly marks: readonly SheetMark[];
  readonly size: number;
  readonly on?: "sheet" | "paper" | "wash";
}) {
  return (
    <span aria-hidden className="flex flex-none items-center">
      {marks.map((mark, index) => (
        <span
          key={index}
          className={cn(
            "flex rounded-full",
            index > 0 && "-ml-1.5 ring-2",
            index > 0 && { sheet: "ring-sheet", paper: "ring-paper", wash: "ring-wash" }[on],
          )}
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
        className="flex items-center justify-center rounded-full bg-wash text-ink"
        style={{ width: size, height: size }}
      >
        <Icon className="size-3" strokeWidth={2.25} />
      </span>
    );
  }
  return <MarkFace mark={mark} size={size} />;
}

/**
 * A plan leg's mark once it finished: a check where it landed, a cross where it didn't, on the
 * logo's lower corner, cut out of the sheet and clear of the amount beside it.
 */
function LegBadge({ ok }: { readonly ok: boolean }) {
  const Icon = ok ? Check : X;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute -right-1 -bottom-1 flex size-3 items-center justify-center rounded-full text-paper ring-[1.5px] ring-sheet",
        ok ? "bg-ink" : "bg-danger",
      )}
    >
      <Icon className="size-2" strokeWidth={3.5} />
    </span>
  );
}

/**
 * The marks worth drawing over a centred caption: a sheet whose only marks are the blank coin
 * that stands in for a missing logo draws none, which would say nothing the caption doesn't.
 */
function telling(marks: readonly SheetMark[]): readonly SheetMark[] {
  return marks.every((mark) => mark.kind === "initials") ? [] : marks;
}

/**
 * Whether a detail's value reads under its label rather than beside it: words too long to share
 * a phone's line with their label, or a value with a condition under it. An address stays beside
 * its label, in its column of groups; a leg keeps its mark.
 */
function stacks(row: DetailRow): boolean {
  if (row.address || row.mark) return false;
  return Boolean(row.note) || row.label.length + row.value.length > 34;
}

/** A sub line's "about" as the hero draws it: "about 1.43 NVDA" reads "~1.43 NVDA". */
function approx(sub: string | null): string | null {
  return sub?.replace(/^about\s+(?=[\d$])/u, "~") ?? null;
}

function WarningIcon({ icon }: { readonly icon: "key" | "alert" | "shield" }) {
  const Icon = icon === "key" ? KeyRound : icon === "alert" ? TriangleAlert : ShieldCheck;
  return <Icon aria-hidden className="size-3.5 flex-none text-ink-2" />;
}

/**
 * A sheet's details: a wash stage of rows, each label on the left and its value on the right in
 * one column of figures (a long value under its label), spaced rather than ruled (a short list
 * needs no lines); a sentence (a warning, the market) reads across its
 * row under its label, and a value's own condition under the value. The card's fine print waits
 * on the last row, a tap away, so the stage holds only what the owner weighs.
 */
function Details({
  rows,
  context,
  lead,
  onResize,
}: {
  readonly rows: readonly DetailRow[];
  /** Where it runs, atop the rows. */
  readonly context: string | null;
  readonly lead: ReactNode;
  /** The fine print opened or shut: the sheet's open height follows. */
  readonly onResize: () => void;
}) {
  const fine = rows.filter((row) => row.prose && row.label === "Note");
  const terms = rows.filter((row) => !fine.includes(row));
  const [reading, setReading] = useState(false);
  const fineId = useId();
  const resize = useRef(onResize);
  useLayoutEffect(() => {
    resize.current = onResize;
  });
  // Opened or shut, never as it first draws: the sheet measures its details again.
  const drawn = useRef(false);
  useLayoutEffect(() => {
    if (drawn.current) resize.current();
    drawn.current = true;
  }, [reading]);
  if (!lead && !context && terms.length === 0 && fine.length === 0) return null;
  return (
    <div className="rounded-stage bg-wash">
      {lead}
      {context ? <p className="-mb-1 px-4 pt-3 text-caption text-ink-2">{context}</p> : null}
      <dl className="flex flex-col px-4 py-2">
        {terms.map((row, index) =>
          row.prose ? (
            <div key={index} className="py-2">
              <dt className="text-caption text-ink-2">{row.label}</dt>
              <dd
                className={cn(
                  "mt-0.5 text-caption text-pretty break-words",
                  row.strong ? "font-medium text-ink" : "text-ink-2",
                )}
              >
                {row.value}
              </dd>
            </div>
          ) : stacks(row) ? (
            // A value that wouldn't fit beside its label reads under it, from the same edge,
            // never as a ragged block pushed against the right.
            <div key={index} className="py-2 text-ui">
              <dt className="text-caption text-ink-2">{row.label}</dt>
              <dd
                className={cn(
                  "mt-0.5 text-pretty break-words text-ink tabular-nums",
                  row.strong && "font-medium",
                )}
              >
                {row.value}
                {row.note ? (
                  <span className="block text-caption text-ink-2">{row.note}</span>
                ) : null}
              </dd>
            </div>
          ) : (
            <div
              key={index}
              className={cn(
                "flex min-h-9 justify-between gap-4 py-2 text-ui",
                row.address ? "items-start" : "items-center",
              )}
            >
              <dt className="flex flex-none items-center gap-2 text-ink-2">
                {row.mark ? <MarkFace mark={row.mark} size={16} /> : null}
                {row.label}
              </dt>
              <dd
                className={cn(
                  "min-w-0 text-right break-words text-ink tabular-nums",
                  row.address && "max-w-[17em] font-mono",
                  row.strong && "font-medium",
                )}
              >
                {row.address ? <Address value={row.value} className="justify-end" /> : row.value}
                {row.note ? (
                  <span className="block text-caption text-ink-2">{row.note}</span>
                ) : null}
              </dd>
            </div>
          ),
        )}
        {fine.length > 0 ? (
          <div>
            <dt>
              <button
                type="button"
                aria-expanded={reading}
                aria-controls={fineId}
                onClick={() => setReading(!reading)}
                className="-mx-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-between rounded-inner px-2 text-ui text-ink-2 hover:text-ink focus-ring-inset"
              >
                Fine print
                <ChevronDown
                  aria-hidden
                  strokeWidth={2.25}
                  className={cn(
                    "size-3.5 text-ink-3 transition-transform",
                    reading && "rotate-180",
                  )}
                />
              </button>
            </dt>
            <dd id={fineId} hidden={!reading} className="pb-3">
              {fine.map((row, index) => (
                <p key={index} className="text-caption text-pretty text-ink-2 not-first:mt-1">
                  {row.value}
                </p>
              ))}
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

/** The status's one mark: a spinner that closes into a ring and draws a tick, or a cross. */
function DoneMark() {
  const stroke =
    "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.2]";
  const drawn = { pathLength: 100, strokeDasharray: "100 100", strokeDashoffset: 100 } as const;
  return (
    <span className="relative size-[18px] flex-none [[data-off]_&]:text-ink">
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
