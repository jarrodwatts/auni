"use client";

import type { ThreadId } from "@auni/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Thread } from "@/lib/data/views";
import type { CarriedTake } from "@/lib/first-message";
import { reducedMotion, springs } from "@/lib/motion";

/**
 * The stage stays up until the box (and the question over it) has ridden into the dock on the
 * settle spring (springs.settle, 500ms): handed over earlier, the chat beneath showed them where
 * they end up, a jump.
 */
const COMPOSER_FLIP_HOLD_MS = springs.settle.duration + 40;
const HANDOFF_DURATION_MS = 140;
const CANCEL_DURATION_MS = 140;

type ConversationLaunchPhase = "creating" | "navigating" | "settled" | "cancelled";

interface ConversationLaunch {
  readonly id: string;
  readonly messageId: string;
  readonly phase: ConversationLaunchPhase;
  readonly prompt: string;
  readonly startedAt: number;
  /** Viewport Y of the centered hero composer on `/app/new`, for the FLIP glide into the dock. */
  readonly composerFromTop: number | null;
  /** Where the take's Auni stood on `/app/new` (viewport px), to fly from into the turn mark. */
  readonly heroFrom: HeroRect | null;
  /** Where Auni placed it, once it has. */
  readonly thread: Thread | null;
  /** The owner's first take, flown in from the landing, which draws its entrance. */
  readonly carried: CarriedTake | null;
}

/** A place on the screen, in viewport px. */
export interface HeroRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface ConversationLaunchContextValue {
  readonly launch: ConversationLaunch | null;
  readonly begin: (
    prompt: string,
    messageId: string,
    carried?: CarriedTake,
    composerFromTop?: number | null,
    heroFrom?: HeroRect | null,
  ) => ConversationLaunch | null;
  readonly cancel: (launchId: string) => void;
  /** The place is known: its thread, which the stage's header now names. */
  readonly continueToThread: (launchId: string, thread: Thread) => void;
  /**
   * The chat beneath can take over. `moved`: it already shows more than the stage does (its
   * answer, or how its turn failed), so the stage goes at once rather than fading over it.
   */
  readonly settle: (threadId: ThreadId, moved?: boolean) => void;
}

const ConversationLaunchContext = createContext<ConversationLaunchContextValue | null>(null);

export function useConversationLaunch(): ConversationLaunchContextValue {
  const value = useContext(ConversationLaunchContext);
  if (!value) {
    throw new Error("useConversationLaunch must be used inside ConversationLaunchProvider");
  }
  return value;
}

/** Keeps the first prompt alive while the App Router swaps conversation pages. */
export function ConversationLaunchProvider({ children }: { readonly children: ReactNode }) {
  const [launch, setLaunch] = useState<ConversationLaunch | null>(null);
  const launchRef = useRef<ConversationLaunch | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const replaceLaunch = useCallback((next: ConversationLaunch | null) => {
    launchRef.current = next;
    setLaunch(next);
  }, []);

  const begin = useCallback(
    (
      prompt: string,
      messageId: string,
      carried?: CarriedTake,
      composerFromTop: number | null = null,
      heroFrom: HeroRect | null = null,
    ) => {
      const content = prompt.trim();
      if (!content || launchRef.current) return null;

      const next: ConversationLaunch = {
        id: crypto.randomUUID(),
        messageId,
        phase: "creating",
        prompt: content,
        startedAt: Date.now(),
        composerFromTop: carried ? null : composerFromTop,
        heroFrom: carried ? null : heroFrom,
        thread: null,
        carried: carried ?? null,
      };
      replaceLaunch(next);
      return next;
    },
    [replaceLaunch],
  );

  const continueToThread = useCallback(
    (launchId: string, thread: Thread) => {
      const current = launchRef.current;
      if (!current || current.id !== launchId) return;
      replaceLaunch({ ...current, phase: "navigating", thread });
    },
    [replaceLaunch],
  );

  const cancel = useCallback(
    (launchId: string) => {
      const current = launchRef.current;
      if (!current || current.id !== launchId) return;
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      replaceLaunch({ ...current, phase: "cancelled" });
    },
    [replaceLaunch],
  );

  const settle = useCallback(
    (threadId: ThreadId, moved = false) => {
      const current = launchRef.current;
      if (!current || current.thread?.id !== threadId) return;
      // The chat beneath has moved on from what the stage draws (a turn that ended before the
      // chat's page came, say): a fade would show the stage's question and its "Thinking" over
      // the chat's own answer (2026-12-03 council). The chat takes over in one render.
      if (moved) {
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        replaceLaunch(null);
        return;
      }
      if (current.phase === "settled") return;
      // Already on its way to settling: asked again (each word the chat streams asks), it keeps
      // the time it has, so a chat whose words come quicker than the hold still settles.
      if (settleTimerRef.current !== null) return;

      const holdMs =
        current.composerFromTop !== null && !current.carried && !reducedMotion()
          ? Math.max(0, COMPOSER_FLIP_HOLD_MS - (Date.now() - current.startedAt))
          : 0;

      if (holdMs === 0) {
        replaceLaunch({ ...current, phase: "settled" });
        return;
      }
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        const active = launchRef.current;
        if (!active || active.thread?.id !== threadId) return;
        replaceLaunch({ ...active, phase: "settled" });
      }, holdMs);
    },
    [replaceLaunch],
  );

  useEffect(() => {
    if (launch?.phase !== "settled" && launch?.phase !== "cancelled") return;
    const duration = launch.phase === "settled" ? HANDOFF_DURATION_MS : CANCEL_DURATION_MS;
    const launchId = launch.id;
    const timer = window.setTimeout(() => {
      if (launchRef.current?.id === launchId) replaceLaunch(null);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [launch, replaceLaunch]);

  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    },
    [],
  );

  const value = useMemo<ConversationLaunchContextValue>(
    () => ({ begin, cancel, continueToThread, launch, settle }),
    [begin, cancel, continueToThread, launch, settle],
  );

  return <ConversationLaunchContext value={value}>{children}</ConversationLaunchContext>;
}
