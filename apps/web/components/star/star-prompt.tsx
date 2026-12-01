"use client";

import { AUNI_REPO_URL } from "@auni/shared";
import { X } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import { Auni } from "@/components/brand/auni";
import { useMe, useRefreshMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import { answerStarPrompt, checkStar, getMe, starOnGitHub } from "@/lib/data/me";
import { watchThreadRows } from "@/lib/data/threads";
import { cn } from "@/lib/utils";

// Asks the owner for a star on Auni's GitHub: once a move of theirs has landed (core's
// `starPrompt`), at most once a browser session, after 30 seconds without input in a focused
// window, and never again once they answer, on any device. The ask is a row in the Apps page's
// own flow, under its apps (StarAsk), never a banner over a page: it waits there from then until
// it's answered or the tab closes. Star, Dismiss and opening GitHub all answer, and core keeps
// the answer. Core stars Auni in place with the owner's own GitHub CLI; when it can't, GitHub
// opens in a new tab.

/** Where the ask stands: asked, starring, waiting on a tap to open GitHub, or thanking them. */
export type StarAskState = "ask" | "starring" | "open" | "thanks";

const ASK = "Star Auni on GitHub?";
const IDLE_MS = 30_000;
const THANKS_MS = 5_000;
/** Kept while the tab lives, so a reload doesn't ask again. */
const ASKED_KEY = "auni:star-prompt:asked";
// What the owner's hand starts: a click or tap, a key, a scroll, coming back to the window.
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "focus"] as const;

/** The ask, as this page load has it; null when there's none. */
let shown: StarAskState | null = null;
const listeners = new Set<() => void>();

function show(next: StarAskState | null) {
  shown = next;
  for (const listener of listeners) listener();
}

/** The ask now, and word when it changes: what StarAsk draws. */
export const starAsk = {
  now: (): StarAskState | null => shown,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

/** One page load asks at most once, even when sessionStorage is unavailable. */
const askedInWindow = new WeakSet<object>();

function firstAskThisSession(): boolean {
  if (askedInWindow.has(window)) return false;
  askedInWindow.add(window);
  try {
    if (sessionStorage.getItem(ASKED_KEY)) return false;
    sessionStorage.setItem(ASKED_KEY, "1");
  } catch {
    // Without the tab's storage a reload may ask once more; the answer is core's either way.
  }
  return true;
}

/** Resolves after IDLE_MS without input while this window has focus. */
function waitForIdle(): Promise<void> {
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // Input in another app or a frame never reaches this page; the next focus starts again.
        if (!document.hasFocus() || document.activeElement?.matches("iframe")) return;
        for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, restart, true);
        resolve();
      }, IDLE_MS);
    };
    for (const type of ACTIVITY_EVENTS)
      window.addEventListener(type, restart, { capture: true, passive: true });
    restart();
  });
}

/**
 * Asks once this session, when the owner is idle, unless their GitHub account starred Auni
 * already (core records that as their answer) or they answered on another device meanwhile.
 */
export async function askForStarOnce(): Promise<void> {
  if (!firstAskThisSession()) return;
  // Core out of reach records nothing and asks nothing. A check gh couldn't make (null) still
  // asks: Star then opens GitHub.
  const starred = await checkStar().catch(() => undefined);
  if (starred !== false && starred !== null) return;
  await waitForIdle();
  if ((await getMe().catch(() => null))?.starPrompt !== "ask") return;
  show("ask");
}

/** Stars Auni here, saying Starring meanwhile; GitHub opens instead when core can't. */
export async function star(): Promise<void> {
  show("starring");
  if (await starOnGitHub().catch(() => false)) {
    show("thanks");
    setTimeout(() => show(null), THANKS_MS);
    return;
  }
  // A browser opens a tab only while the tap that asked is fresh; after it, one more tap does.
  if (navigator.userActivation?.isActive !== false) return openGitHub();
  show("open");
}

/** Opens Auni on GitHub, which answers the ask. */
export function openGitHub(): void {
  window.open(AUNI_REPO_URL, "_blank", "noopener,noreferrer");
  dismissStar();
}

/** Closes the ask for good: its answer, kept by core for every device. */
export function dismissStar(): void {
  show(null);
  void answerStarPrompt().catch(() => undefined);
}

/**
 * The ask, in the Apps page's flow under its apps: a wash row like the one above it, Auni idle
 * at its start (it hops once they've starred), the question, Star as the ink pill, and a quiet
 * close. The ask comes once, so closing it is the answer "no", read out as Dismiss.
 *
 *   ( i  Star Auni on GitHub?                     (Star)  x )
 */
export function StarAsk({ className }: { readonly className?: string }) {
  const ask = useSyncExternalStore(starAsk.subscribe, starAsk.now, () => null);
  if (!ask) return null;
  return (
    <section
      aria-label="Star Auni"
      aria-live="polite"
      data-star-ask={ask}
      className={cn(
        "flex min-h-16 min-w-0 items-center gap-3.5 rounded-stage wash-surface py-3 pr-3 pl-4",
        className,
      )}
    >
      <Auni state={ask === "thanks" ? "done" : "idle"} size={24} />
      <p className="min-w-0 flex-1 text-body font-medium text-balance text-ink sm:text-ui">
        {ask === "thanks" ? "Thanks for the star" : ASK}
      </p>
      {ask === "thanks" ? null : (
        <span className="flex flex-none items-center gap-1">
          <Button
            size="sm"
            disabled={ask === "starring"}
            onClick={ask === "open" ? openGitHub : () => void star()}
          >
            {ask === "starring" ? "Starring" : ask === "open" ? "Open GitHub" : "Star"}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss"
            onClick={dismissStar}
            className="text-ink-2 hover:text-ink"
          >
            <X aria-hidden />
          </Button>
        </span>
      )}
    </section>
  );
}

/**
 * Asks for a star once core says it's time (see askForStarOnce). Until a move lands, the owner is
 * read again whenever a chat's row changes, since a move that lands changes its chat's row: so
 * the first one asks in the session it lands in, not only at the next page load.
 */
export function StarPrompt() {
  const { starPrompt } = useMe();
  const refreshMe = useRefreshMe();
  useEffect(() => {
    if (starPrompt === "ask") void askForStarOnce();
    if (starPrompt !== "waiting") return;
    return watchThreadRows(refreshMe, () => {}, refreshMe);
  }, [starPrompt, refreshMe]);
  return null;
}
