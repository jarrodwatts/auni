// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toast.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import "./sonner.css";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { Auni } from "@/components/brand/auni";
import { useMediaQuery } from "@/lib/use-viewport";

/**
 * Toasts, Halo's: one at a time, a paper pill on the float shadow, as wide as its words and 48px
 * tall, centred over the column the owner reads (a chat's messages, else the page), in one place
 * at every width: rising from the foot, 12px over what stands there (useFoot), where Undo is
 * under the thumb and the eye already is: the box and any card docked on it in a chat, the tab
 * bar on a phone, else the page's own foot. Never over a card's hold, and never on it: over a
 * docked sheet it rests 12px above the sheet's top.
 *
 *   computer: 12px over the box                 phone: 12px over the tab bar, or the box
 *   +-----------------------------------+       +----------------------+
 *   | New take                          |       | Chats                |
 *   |                                   |       |  ...  (fades away)   |
 *   |  ( (o) Chat archived  ( Undo ) )  |       | ((o) Chat archived (Undo))
 *   |  ( Ask Auni                 (^) ) |       | ( tabs ........ ) (+)
 *
 * It rests on paper: whatever scrolls behind its row (a chat's words, a list's rows) fades out
 * across the column for as long as it shows (sonner.css), so its words never run into the page's.
 * It closes after five seconds unless it's pointed at, or swiped back down. No close button: it
 * goes by itself, or by its action.
 *
 * Every toast is one shape: Auni at 24px, its face what the words say (glad, once, for something
 * done; at work for something under way; sorry for something that didn't happen), the words, and
 * at most one action at its end as an ink pill nested inside the toast's own curve, 44px to tap
 * on a phone: on a failure it's the fix ("Try again"), and a failure says "Try again" only as
 * that pill. No other mark stands before the words (a status icon is not Halo's).
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const phone = useMediaQuery(PHONE);
  const shelf = useRef<HTMLElement>(null);
  useFoot(shelf, phone);
  const edge = { bottom: `var(--auni-toast-foot, ${phone ? 86 : CLEAR * 2}px)` };
  return (
    <Sonner
      ref={shelf}
      theme="light"
      className="toaster auni-toaster group"
      position="bottom-center"
      offset={edge}
      mobileOffset={{ ...edge, right: 16, left: 16 }}
      gap={8}
      visibleToasts={1}
      duration={5_000}
      swipeDirections={["bottom"]}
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

/** Under this width the shell is a phone's: a tab bar, and a chat pushed over it. */
const PHONE = "(max-width: 767px)";
/** The room a toast keeps above what stands at the foot. */
const CLEAR = 12;
/** How near the window's foot something must end to be what a toast stands over. */
const AT_FOOT = 160;

/**
 * Where a toast stands (`--auni-toast-foot`, from the window's foot), at every width: 12px over
 * the lowest of what stands there, the tab bar (`data-tab-bar`) or a chat's box (`data-slot=
 * "composer"`), and over a card docked on the box (the room it takes, `--money-dock`). Read as a
 * toast comes, as the page changes (an archive leaves the chat for the list, whose tab bar
 * stands where the box did) and as the window does.
 */
function useFoot(shelf: RefObject<HTMLElement | null>, phone: boolean) {
  const page = usePathname();
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const foot = [
        ...document.querySelectorAll<HTMLElement>('[data-tab-bar], [data-slot="composer"]'),
      ]
        .map((el) => ({ el, box: el.getBoundingClientRect() }))
        // Only what stands at the foot: a new take's box in the middle of a computer's page is
        // no foot, and a toast over it would cover the question.
        .filter(({ box }) => box.height > 0 && window.innerHeight - box.bottom < AT_FOOT)
        .toSorted((a, b) => b.box.bottom - a.box.bottom)[0];
      if (!foot) return shelf.current?.style.removeProperty("--auni-toast-foot");
      const docked = Number.parseFloat(getComputedStyle(foot.el).getPropertyValue("--money-dock"));
      const top = foot.box.top - (Number.isFinite(docked) ? docked : 0);
      shelf.current?.style.setProperty(
        "--auni-toast-foot",
        `${Math.round(window.innerHeight - top + CLEAR)}px`,
      );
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
  }, [shelf, phone, page]);
}

export { Toaster };
