"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import type { Report } from "@/components/brand/direction";
import { useAuniReporter } from "@/components/brand/director";

import { buzz, unlockAudio } from "./feedback";
import { HoldGate } from "./hold";
import type { PillMotion } from "./pill-motion";

const now = () => performance.now();
/** An event's own time, kept within the last two frames so a stale stamp can't skip the fill. */
const eventTime = (stamp: number) => Math.min(now(), Math.max(stamp, now() - 32));

/**
 * The hold on a pill that sends money (direction.md 2): a press that fills for 500ms, then a
 * release that sends, once. One finger, one mouse button, or Space or Enter on the focused pill;
 * a screen reader's or a switch's two activations within 4s. Every rule of when it never sends
 * is HoldGate's (hold.ts); this wires the pill's events to it and its motion. A card's sheet, a
 * receipt's Try again and Withdraw all hold through it, so every money-out commit is one act.
 * While a press is down it tells Auni's director (in a chat), which leans Auni in toward the
 * pill as the pill's own fill rises; it never decides anything.
 */
export function useHold({
  pill,
  live,
  onSend,
  onAssist,
}: {
  /** The pill's motion, once it is drawn. */
  readonly pill: () => PillMotion | null;
  /** Whether a press can count now: the pill is waiting to be held, not sending. */
  readonly live: boolean;
  /** An armed release, or an assistive second activation: send it, once. */
  readonly onSend: () => void;
  /** An assistive first activation filled the pill: tell the owner to activate again. */
  readonly onAssist: () => void;
}) {
  const latest = useRef({ pill, live, onSend, onAssist });
  useLayoutEffect(() => {
    latest.current = { pill, live, onSend, onAssist };
  });
  const [gate] = useState(() => new HoldGate());
  const holder = useRef<number | string | null>(null);
  const armTimer = useRef(0);
  const assistTimer = useRef(0);
  /** Sent by a hand on this device: the only send its sound and taps may follow. */
  const gestured = useRef(false);

  /** Stops listening for what lets go of a press (a wheel, the page losing the owner). */
  const offWheel = useRef<(() => void) | null>(null);

  // The press as Auni watches it: the pill's own fill, read each frame, and where the pill is.
  const tell = useAuniReporter();
  const [watched] = useState<Extract<Report, { kind: "hold" }>["hold"]>(() => ({
    progress: () => latest.current.pill()?.filled() ?? 0,
    pill: () => latest.current.pill()?.hold.getBoundingClientRect() ?? null,
  }));
  // Gone mid-press (its sheet sank, its row's Try again went away): the press ends there, with
  // no buzz to come and nothing left listening.
  useEffect(
    () => () => {
      window.clearTimeout(armTimer.current);
      window.clearTimeout(assistTimer.current);
      offWheel.current?.();
    },
    [],
  );
  const drain = useCallback(
    (at?: number) => {
      window.clearTimeout(armTimer.current);
      offWheel.current?.();
      holder.current = null;
      tell(null);
      latest.current.pill()?.release(at);
    },
    [tell],
  );

  // It stopped being one to hold mid-press: the press lets go at once, before any buzz says armed.
  useLayoutEffect(() => {
    if (!live && gate.cancel().kind === "drain") drain();
  }, [drain, gate, live]);

  const send = () => {
    window.clearTimeout(armTimer.current);
    window.clearTimeout(assistTimer.current);
    offWheel.current?.();
    gestured.current = true;
    holder.current = null;
    tell(null);
    latest.current.onSend();
  };

  const pressDown = (source: "pointer" | "key", who: number | string, at: number): boolean => {
    const motion = latest.current.pill();
    if (!motion || !latest.current.live) return false;
    const press = gate.down(source, who, at, motion.filled());
    if (!press) return false;
    holder.current = who;
    tell({ kind: "hold", hold: watched });
    motion.pressDown(press.armAt - press.startedAt, at, source);
    window.clearTimeout(armTimer.current);
    armTimer.current = window.setTimeout(
      () => {
        if (gate.press?.holder === who) buzz(5);
      },
      Math.max(0, press.armAt - now()),
    );
    // A scroll while it is held lets go of it, the wheel's too: a touch's scroll cancels the
    // pointer by itself, but a mouse's wheel scrolls under a pointer that stays down. So does the
    // page losing the owner (another tab, another window): a press they left can't send when they
    // come back and let go. Escape, however far the fill has got, lets go of the press alone: it
    // goes no further, so it never also declines the card the pill is on.
    offWheel.current?.();
    const letGo = () => {
      if (gate.cancel().kind === "drain") drain();
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") letGo();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      letGo();
    };
    window.addEventListener("wheel", letGo, { capture: true, passive: true });
    window.addEventListener("blur", letGo);
    window.addEventListener("keydown", escape, { capture: true });
    document.addEventListener("visibilitychange", hidden);
    offWheel.current = () => {
      window.removeEventListener("wheel", letGo, { capture: true });
      window.removeEventListener("blur", letGo);
      window.removeEventListener("keydown", escape, { capture: true });
      document.removeEventListener("visibilitychange", hidden);
      offWheel.current = null;
    };
    return true;
  };

  const pressUp = (who: number | string, at: number) => {
    // No longer one to hold (its way on took its place): the press ends there, unsent.
    if (!latest.current.live) {
      if (gate.cancel().kind === "drain") drain(at);
      return;
    }
    const outcome = gate.up(who, at);
    if (outcome.kind === "send") send();
    else if (outcome.kind === "drain") drain(at);
  };

  const lose = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (holder.current !== event.pointerId) return;
    if (gate.cancel().kind === "drain") drain();
  };

  const handlers = {
    onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
      // No focus and no text selection, by any button: the pill never takes the keyboard from the
      // composer, so a right-click can't leave it focused for an Escape to decline.
      event.preventDefault();
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!pressDown("pointer", event.pointerId, eventTime(event.timeStamp))) return;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // A synthetic pointer can't be captured; its own events still reach the pill.
      }
    },
    onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
      if (holder.current !== event.pointerId) return;
      // Another mouse button pressed, or the left let go while another is down, comes only as a
      // move (a pointer's up waits for its last button): either way the hold ends here.
      if (event.pointerType === "mouse" && event.buttons !== 1) return lose(event);
      const box = event.currentTarget.getBoundingClientRect();
      const off = Math.max(
        box.left - event.clientX,
        event.clientX - box.right,
        box.top - event.clientY,
        event.clientY - box.bottom,
      );
      if (gate.move(event.pointerId, off).kind === "drain") drain();
    },
    onPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
      pressUp(event.pointerId, eventTime(event.timeStamp));
      unlockAudio();
    },
    onPointerCancel: lose,
    onLostPointerCapture: lose,
    onContextMenu(event: ReactMouseEvent<HTMLButtonElement>) {
      event.preventDefault();
    },
    onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      if (event.repeat || holder.current !== null) return;
      pressDown("key", event.key, eventTime(event.timeStamp));
    },
    onKeyUp(event: ReactKeyboardEvent<HTMLButtonElement>) {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      if (event.key !== holder.current) return;
      pressUp(event.key, eventTime(event.timeStamp));
      unlockAudio();
    },
    onBlur() {
      if (typeof holder.current === "string" && gate.cancel().kind === "drain") drain();
      if (gate.disarm()) drain();
    },
    // A click no pointer or key made is a screen reader's or a switch's: the first fills and
    // asks again, a second within 4s sends.
    onClick(event: ReactMouseEvent<HTMLButtonElement>) {
      event.preventDefault();
      if (!latest.current.live) return;
      const outcome = gate.click(now());
      if (outcome.kind === "fill") {
        latest.current.pill()?.assistFill();
        latest.current.onAssist();
        window.clearTimeout(assistTimer.current);
        assistTimer.current = window.setTimeout(() => {
          if (gate.disarm()) drain();
        }, 4_000);
      } else if (outcome.kind === "send") send();
    },
  };

  return { gate, gestured, drain, handlers };
}
