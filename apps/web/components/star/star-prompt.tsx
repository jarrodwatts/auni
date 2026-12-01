"use client";

import { AUNI_REPO_URL } from "@auni/shared";
import { useEffect } from "react";
import { toast } from "sonner";

import { Auni } from "@/components/brand/auni";
import { useMe, useRefreshMe } from "@/components/personalization/use-me";
import { answerStarPrompt, checkStar, getMe, starOnGitHub } from "@/lib/data/me";
import { watchThreadRows } from "@/lib/data/threads";

// Asks the owner for a star on Auni's GitHub: once a move of theirs has landed (core's
// `starPrompt`), at most once a browser session, after 30 seconds without input in a focused
// window, and never again once they answer, on any device. Star, Dismiss and closing it all
// answer, and core keeps the answer. Core stars Auni in place with the owner's own GitHub CLI;
// when it can't, GitHub opens in a new tab.

const ID = "star-prompt";
/** The toast's look as an ask: Auni before the words, the answers at its end (sonner.css). */
const ASK_CLASS = "auni-ask-toast";
const ASK = "Star Auni on GitHub?";
const IDLE_MS = 30_000;
const THANKS_MS = 5_000;
/** Kept while the tab lives, so a reload doesn't ask again. */
const ASKED_KEY = "auni:star-prompt:asked";
// What the owner's hand starts: a click or tap, a key, a scroll, coming back to the window.
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "focus"] as const;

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
  // One pill: Auni looking up at the owner, the question, and its two answers (sonner.css's
  // `auni-ask-toast`).
  toast(ASK, {
    id: ID,
    duration: Number.POSITIVE_INFINITY,
    className: ASK_CLASS,
    icon: <Auni state="idle" size={24} />,
    action: <StarActions onStar={() => void star()} />,
    // Dismiss, a swipe and opening GitHub all close it through here, and each is an answer.
    onDismiss: () => void answerStarPrompt().catch(() => undefined),
  });
}

async function star() {
  toast(ASK, { id: ID, action: <StarActions starring /> });
  if (await starOnGitHub().catch(() => false)) return thank();
  // A browser opens a tab only while the tap that asked is fresh; after it, one more tap does.
  if (navigator.userActivation?.isActive !== false) return openGitHub();
  toast(ASK, { id: ID, action: <StarActions label="Open GitHub" onStar={openGitHub} /> });
}

function openGitHub() {
  window.open(AUNI_REPO_URL, "_blank", "noopener,noreferrer");
  toast.dismiss(ID);
}

/** Thanks them in the same pill, Auni still beside the words, which closes itself a moment later. */
function thank() {
  toast("Thanks for the star", {
    id: ID,
    duration: THANKS_MS,
    action: undefined,
  });
}

/**
 * Dismiss, then Star as the main action, at the pill's end: the toast's own two pills
 * (sonner.css's `data-button`), so an ask's answers look like any toast's action. The ask comes
 * once, so its way out says what it does, not "Not now".
 */
function StarActions({
  onStar,
  starring = false,
  label = "Star",
}: {
  readonly onStar?: () => void;
  readonly starring?: boolean;
  readonly label?: string;
}) {
  return (
    <div className="flex flex-none">
      <button type="button" data-button="" data-cancel="" onClick={() => toast.dismiss(ID)}>
        Dismiss
      </button>
      <button type="button" data-button="" disabled={starring} onClick={onStar}>
        {starring ? "Starring" : label}
      </button>
    </div>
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
