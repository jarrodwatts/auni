// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toast.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import "./sonner.css";

import { Toaster as Sonner, type ToasterProps } from "sonner";

import { Auni } from "@/components/brand/auni";

/**
 * Toasts, Halo's: one at a time, a paper pill on the float shadow, as wide as its words and 44px
 * tall, in the page's bar where its title stands (the main column's start, beside the sidebar;
 * centred at the top on a phone: `sonner.css`). The title gives way while it shows (globals.css),
 * so no words are ever half under it, and nothing in the page is covered. It drops in from
 * above and closes after five seconds unless it's pointed at, or swiped up. No close button: it
 * goes by itself, or by its action.
 *
 *   (  Chat archived   ( Undo ) )
 *
 * Its words say what happened, with no icon in front of them (a status icon before words is
 * not Halo's); only something under way shows Auni working. An action sits at its end as an ink
 * pill nested inside the toast's own curve, 44px to tap on a phone: on a failure it's the fix
 * ("Try again"). An ask (`auni-ask-toast`, components/star) leads with Auni and ends with its two
 * answers.
 */
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="light"
    className="toaster auni-toaster group"
    position="top-center"
    offset={{ top: 4 }}
    mobileOffset={{ top: "calc(env(safe-area-inset-top) + 4px)", right: 16, left: 16 }}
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

export { Toaster };
