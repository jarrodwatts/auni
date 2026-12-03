"use client";

import "./star.css";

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
// window, and never again once they answer, on any device. The ask is the Apps page's foot,
// under its apps (StarAsk), never a banner over a page: it waits there from then until it's
// answered or the tab closes. Star, Dismiss and opening GitHub all answer, and core
// keeps the answer. Core stars Auni in place with the owner's own GitHub CLI; when it can't,
// GitHub opens in a new tab.

/** Where the ask stands: asked, starring, waiting on a tap to open GitHub, or thanking them. */
export type StarAskState = "ask" | "starring" | "open" | "thanks";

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
 * The ask, the Apps page's foot, under its apps and on their left edge, set apart from its
 * sections (apps-screen.tsx): part of the page, neither a banner floating over it nor a passing
 * note. One quiet wash pill holds the ask itself,
 * Star on GitHub with GitHub's mark, and its close (a maintainer's request never weighs what an
 * owner's own task does). The ask comes once, so closing it is the answer "no", read out as
 * Dismiss. Starred, Auni is glad beside the thanks in the same place for a moment, and then the
 * whole line goes.
 *
 *   ( (gh) Star on GitHub  (x) )          then          (o) Thanks for the star
 */
export function StarAsk({ className }: { readonly className?: string }) {
  const ask = useSyncExternalStore(starAsk.subscribe, starAsk.now, () => null);
  if (!ask) return null;
  return (
    <section
      aria-label="Star Auni"
      aria-live="polite"
      data-star-ask={ask}
      className={cn("flex min-w-0", className)}
    >
      {ask === "thanks" ? (
        <p className="auni-star-thanks flex h-11 items-center gap-2.5 text-body text-ink-2 sm:h-10 sm:text-ui">
          <Auni mood="glad" size={24} />
          Thanks for the star
        </p>
      ) : (
        <span className="flex flex-none items-center gap-0.5 rounded-full bg-wash p-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={ask === "starring"}
            onClick={ask === "open" ? openGitHub : () => void star()}
            className="pr-2 pl-3 hover:bg-ink/6 sm:pr-1.5 sm:pl-2.5"
          >
            <GitHubMark />
            {ask === "starring" ? "Starring" : ask === "open" ? "Open GitHub" : "Star on GitHub"}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss"
            onClick={dismissStar}
            className="text-ink-3 hover:bg-ink/6 hover:text-ink"
          >
            <X aria-hidden />
          </Button>
        </span>
      )}
    </section>
  );
}

/** GitHub's own mark (Octicons' mark-github), in the words' colour. */
function GitHubMark() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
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
