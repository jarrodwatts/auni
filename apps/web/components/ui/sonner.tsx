// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toast.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import "./sonner.css";

import { CircleAlertIcon, CircleCheckIcon, InfoIcon, LoaderCircleIcon } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Toasts, Halo's: one at a time, a paper sheet on the float shadow, top and centre over the
 * page's header band, so it covers no words being read, the composer or a money sheet. 360px
 * wide (the window's width less 16px each side on a phone), it drops in from above and closes
 * after five seconds unless it's pointed at, or swiped up (`sonner.css`). No close button: it
 * goes by itself, or by its action.
 *
 * A 16px icon says what kind: done is an ink check, never green (green isn't Halo's), a failure
 * red, anything else ink-2. An action sits at its end as a small ink pill: on a failure it's the
 * fix ("Try again").
 */
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="light"
    className="toaster auni-toaster group"
    position="top-center"
    offset={{ top: 8 }}
    mobileOffset={{ top: "calc(env(safe-area-inset-top) + 8px)", right: 16, left: 16 }}
    gap={8}
    visibleToasts={1}
    duration={5_000}
    swipeDirections={["top"]}
    containerAriaLabel="Notifications"
    icons={{
      success: <CircleCheckIcon aria-hidden className="text-ink" />,
      info: <InfoIcon aria-hidden className="text-ink-2" />,
      warning: <CircleAlertIcon aria-hidden className="text-ink" />,
      error: <CircleAlertIcon aria-hidden className="text-danger" />,
      loading: <LoaderCircleIcon aria-hidden className="animate-spin text-ink-2" />,
    }}
    style={
      {
        "--width": "360px",
        "--border-radius": "var(--radius-field)",
        "--normal-bg": "var(--sheet)",
        "--normal-text": "var(--ink)",
        "--normal-border": "transparent",
      } as React.CSSProperties
    }
    {...props}
  />
);

export { Toaster };
