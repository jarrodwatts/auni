// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toast.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import "./sonner.css";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { Auni } from "@/components/brand/auni";

/**
 * Toasts, Halo's: one at a time, a paper pill on the float shadow, as wide as its words and 44px
 * tall, centred over the column the owner reads (a chat's messages, else the page) in the bar's
 * band, its middle on the bar's, at every width (`sonner.css`). A bar title it would cross gives
 * way while it shows (useTitleClearance); one it clears stays. It drops in from above and closes
 * after five seconds unless it's pointed at, or swiped up. No close button: it goes by itself,
 * or by its action.
 *
 *   (  Chat archived   ( Undo ) )
 *
 * Its words say what happened, with no icon in front of them (a status icon before words is
 * not Halo's); only something under way shows Auni working. An action sits at its end as an ink
 * pill nested inside the toast's own curve, 44px to tap on a phone: on a failure it's the fix
 * ("Try again"), and a failure says "Try again" only as that pill.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const shelf = useRef<HTMLElement>(null);
  useTitleClearance(shelf);
  return (
    <Sonner
      ref={shelf}
      theme="light"
      className="toaster auni-toaster group"
      position="top-center"
      offset={{ top: TOP }}
      mobileOffset={{ top: `calc(env(safe-area-inset-top) + ${TOP}px)`, right: 16, left: 16 }}
      gap={8}
      visibleToasts={1}
      duration={5_000}
      swipeDirections={["top"]}
      containerAriaLabel="Notifications"
      icons={{ loading: <Auni state="working" size={24} /> }}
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

/** The pill's top: 44px tall in the bar's 52, it sits on the bar's middle line, as its title does. */
const TOP = 4;
/** How far a title must stay from the pill to keep showing beside it. */
const CLEAR = 16;

/**
 * Hides a bar's title while the toast showing would cross it (`data-under-toast`, sonner.css), and
 * only then: on a phone the pill spans the bar, so a title gives way; on a desktop a short one
 * stays beside it. Read again as toasts come and go, as the page changes and as the window does.
 */
function useTitleClearance(shelf: RefObject<HTMLElement | null>) {
  const page = usePathname();
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const pill = document
        .querySelector(
          '.auni-toaster [data-sonner-toast][data-front="true"]:not([data-removed="true"])',
        )
        ?.getBoundingClientRect();
      for (const title of document.querySelectorAll<HTMLElement>("[data-place-title]")) {
        const words = title.getBoundingClientRect();
        const crossed =
          pill !== undefined &&
          words.width > 0 &&
          words.left < pill.right + CLEAR &&
          words.right > pill.left - CLEAR &&
          words.top < pill.bottom &&
          words.bottom > pill.top;
        title.toggleAttribute("data-under-toast", crossed);
      }
    };
    const soon = () => {
      frame ||= requestAnimationFrame(check);
    };
    const watch = new MutationObserver(soon);
    if (shelf.current)
      watch.observe(shelf.current, {
        subtree: true,
        childList: true,
        attributeFilter: ["data-front", "data-removed"],
      });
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
