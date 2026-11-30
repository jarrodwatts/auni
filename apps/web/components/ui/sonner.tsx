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
 * Toasts, T3 Code's: glass cards top right, under the header, 360px wide, newest in front with
 * older ones peeking behind; a 16px icon says what kind (`sonner.css`). A done thing is an ink
 * check, never green, since green is money's; a failure is red, a warning amber.
 */
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="light"
    className="toaster auni-toaster group"
    position="top-right"
    offset={{ top: 84, right: 32 }}
    mobileOffset={{ top: 68, right: 16, left: 16 }}
    gap={12}
    closeButton
    icons={{
      success: <CircleCheckIcon aria-hidden className="text-ink" />,
      info: <InfoIcon aria-hidden className="text-muted-foreground" />,
      warning: <TriangleAlertIcon aria-hidden className="text-waiting-mark" />,
      error: <CircleAlertIcon aria-hidden className="text-negative" />,
      loading: <LoaderCircleIcon aria-hidden className="animate-spin text-muted-foreground" />,
    }}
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
