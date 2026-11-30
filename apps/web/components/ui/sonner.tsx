// The look adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// toast.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import "./sonner.css";

import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Toasts, T3 Code's: glass cards top right, under the header, 360px wide (the window's width
 * less 16px each side on a phone), sliding in from the right edge. The newest is in front; up
 * to two older ones peek 12px under it, each a tenth smaller, until a pointer or focus spreads
 * the stack. Each closes after five seconds unless it's pointed at, from its corner orb, or by
 * a swipe up or right (`sonner.css`).
 *
 * A 16px icon says what kind: a done thing is an ink check, never green, since green is
 * money's, and money landing is never a toast (direction.md 3); a failure is red, a warning
 * amber. An action sits at the end as an xs outline button, or a primary one on a failure,
 * where it's the fix ("Try again").
 */
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="light"
    className="toaster auni-toaster group"
    position="top-right"
    offset={{ top: 84, right: 32 }}
    mobileOffset={{ top: 68, right: 16, left: 16 }}
    gap={12}
    visibleToasts={3}
    duration={5_000}
    swipeDirections={["top", "right"]}
    closeButton
    containerAriaLabel="Notifications"
    icons={{
      success: <CircleCheckIcon aria-hidden className="text-ink" />,
      info: <InfoIcon aria-hidden className="text-muted-foreground" />,
      warning: <TriangleAlertIcon aria-hidden className="text-waiting-mark" />,
      error: <CircleAlertIcon aria-hidden className="text-negative" />,
      loading: <LoaderCircleIcon aria-hidden className="animate-spin text-muted-foreground" />,
    }}
    toastOptions={{ closeButtonAriaLabel: "Dismiss notification" }}
    style={
      {
        "--width": "360px",
        "--border-radius": "var(--radius-control)",
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--color-popover-foreground)",
        "--normal-border": "var(--glass-edge)",
      } as React.CSSProperties
    }
    {...props}
  />
);

export { Toaster };
