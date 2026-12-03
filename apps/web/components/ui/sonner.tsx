// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toast.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import "./sonner.css";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import { Toaster as Sonner, type ExternalToast, type ToasterProps } from "sonner";

import { Auni } from "@/components/brand/auni";
import { chatHref } from "@/lib/app-links";
import { useMediaQuery } from "@/lib/use-viewport";

/**
 * Toasts, Halo's: one at a time, a paper pill on the float shadow, as wide as its words and 52px
 * tall, centred over the column the owner reads (a chat's words, else the page), standing where
 * it covers nothing the owner is working with:
 *
 * - **In a chat it hangs from the bar**, 12px under it. A chat's foot is the owner's: their newest
 *   words, the box, and any card docked on it with its hold. A toast there covers what was just
 *   said, or stands on the card, where a sorry face reads as the move failing. A chat's top is
 *   its oldest words, already passing under the bar.
 * - **On a page it rises from the foot**, 12px over what stands there (the tab bar on a phone,
 *   else the page's own foot), where Undo is under the thumb.
 * - A toast that comes as the owner leaves a chat (archived or deleted from its own bar) belongs
 *   to the page they go to, so it rises from that page's foot (LEAVING_A_CHAT).
 *
 *   in a chat                                  on a page (phone)
 *   +-----------------------------------+      +----------------------+
 *   | Solana                        (=) |      | Chats                |
 *   |  ((o) Couldn’t pin  (Try again))  |      |  ...  (fades away)   |
 *   |                                   |      | ((o) Chat archived (Undo))
 *   |  ( Ask Auni                 (^) ) |      | ( tabs ........ ) (+)
 *
 * It rests on paper: whatever scrolls behind its row (old words under a chat's bar, a list's rows
 * at a page's foot) fades out across the column for as long as it shows (sonner.css), so its
 * words never run into the page's. It closes after five seconds unless it's pointed at, or
 * swiped back to the edge it came from. No close button: it goes by itself, or by its action.
 *
 * Every toast is one shape: Auni at 24px, its face what the words say (glad, once, for something
 * done; at work for something under way; sorry for something that didn't happen), the words, and
 * at most one action at its end, a pill nested inside the toast's own curve, 44px to tap: on a
 * failure it's the fix ("Try again"), and a failure says "Try again" only as that pill. It is
 * ink, unless a card's hold is on screen: then it's a wash one, as the hold is the one ink pill
 * in view (sonner.css). No other mark stands before the words (a status icon is not Halo's).
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const phone = useMediaQuery(PHONE);
  const page = usePathname();
  const shelf = useRef<HTMLElement>(null);
  useEdges(shelf, page);
  const edge = {
    top: `var(--auni-toast-top, ${BAR + CLEAR}px)`,
    bottom: `var(--auni-toast-foot, ${phone ? 86 : CLEAR * 2}px)`,
  };
  return (
    <Sonner
      ref={shelf}
      theme="light"
      className="toaster auni-toaster group"
      position={page.startsWith(CHAT_ADDRESS) ? "top-center" : "bottom-center"}
      offset={edge}
      mobileOffset={{ ...edge, right: 16, left: 16 }}
      gap={8}
      visibleToasts={1}
      duration={5_000}
      containerAriaLabel="Notifications"
      icons={{
        success: <Auni mood="glad" size={24} />,
        loading: <Auni mood="working" size={24} />,
        error: <Auni mood="sorry" size={24} />,
      }}
      style={
        {
          "--width": "440px",
          "--normal-bg": "var(--sheet)",
          "--normal-text": "var(--ink)",
          "--normal-border": "transparent",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

/**
 * For a toast that comes as the owner leaves a chat (it was archived or deleted from its own
 * bar): it shows on the page they go to, so it rises from that page's foot, as every page's
 * does, never from the bar of the chat that's going (and never moves as the page changes).
 */
export const LEAVING_A_CHAT = { position: "bottom-center" } as const satisfies ExternalToast;

/** Under this width the shell is a phone's: a tab bar, and a chat pushed over it. */
const PHONE = "(max-width: 767px)";
/** Where every chat's address starts: there a toast hangs from the bar. */
const CHAT_ADDRESS = chatHref("");
/** A place's bar (PlaceHeader), for the first frame, before the chat's words are measured. */
const BAR = 52;
/** The room a toast keeps from the bar it hangs from, or from what stands at the foot. */
const CLEAR = 12;
/** How near the window's foot something must end to be what a toast stands over. */
const AT_FOOT = 160;

/**
 * Where a toast stands, from the window's top or foot, at every width. In a chat, 12px under
 * its bar (`--auni-toast-top`), where its words' column starts. At the foot (`--auni-toast-foot`),
 * 12px over the lowest of what stands there, the tab bar (`data-tab-bar`) or a chat's box
 * (`data-slot="composer"`, and over a card docked on it, the room it takes, `--money-dock`). Read
 * as a toast comes, as the page changes (an archive leaves the chat for the list, whose tab bar
 * stands where the box did) and as the window does.
 */
function useEdges(shelf: RefObject<HTMLElement | null>, page: string) {
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const style = shelf.current?.style;
      if (!style) return;
      const words = document
        .querySelector('[role="log"]:has([data-slot="conversation-content"])')
        ?.getBoundingClientRect();
      if (words && words.height > 0)
        style.setProperty("--auni-toast-top", `${Math.round(words.top + CLEAR)}px`);
      else style.removeProperty("--auni-toast-top");
      const foot = [
        ...document.querySelectorAll<HTMLElement>('[data-tab-bar], [data-slot="composer"]'),
      ]
        .map((el) => ({ el, box: el.getBoundingClientRect() }))
        // Only what stands at the foot: a new take's box in the middle of a computer's page is
        // no foot, and a toast over it would cover the question.
        .filter(({ box }) => box.height > 0 && window.innerHeight - box.bottom < AT_FOOT)
        .toSorted((a, b) => b.box.bottom - a.box.bottom)[0];
      if (!foot) return style.removeProperty("--auni-toast-foot");
      const docked = Number.parseFloat(getComputedStyle(foot.el).getPropertyValue("--money-dock"));
      const top = foot.box.top - (Number.isFinite(docked) ? docked : 0);
      style.setProperty("--auni-toast-foot", `${Math.round(window.innerHeight - top + CLEAR)}px`);
    };
    const soon = () => {
      frame ||= requestAnimationFrame(measure);
    };
    const watch = new MutationObserver(soon);
    if (shelf.current) watch.observe(shelf.current, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    soon();
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", soon);
      cancelAnimationFrame(frame);
    };
  }, [shelf, page]);
}

export { Toaster };
