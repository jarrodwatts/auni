// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ChatHeader.tsx, WorkspaceBreadcrumb.tsx and chat/PanelLayoutControls.tsx, commit 50a1a636).
// MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronLeft, Info } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { backPlace } from "./back-place";
import { PlaceLink } from "./open-place";
import { Hint, shortcut } from "./sidebar-rows";

/** The details card's toggle, as the header shows it: open or not, and how to flip it. */
export interface DetailsToggle {
  readonly open: boolean;
  readonly onToggle: () => void;
}

/**
 * The page's bar: 52px (taller on a phone only for a title on two lines), no rule under it, the
 * place's name as its title (Halo's `text-heading`, 16/24 600; `icon` its marks), and its
 * controls at the end. On a wide screen it starts at the shell's
 * `--header-start`: clear of the fixed sidebar toggle while the sidebar is hidden. On a phone a chat is pushed over the list it came from, so it leads
 * with the way back; a `root` place is one the tab bar reaches, so it has none. `details` puts
 * the details card's toggle in the corner, as the (i) that means "about this" on a phone (a
 * document glyph there read as nothing in particular, 2026-12-02 council).
 */
export function PlaceHeader({
  icon,
  title,
  actions,
  root = false,
  details,
  preview = false,
  phoneActions = false,
  className,
}: {
  /** What the place holds, before its name; a page has none. */
  readonly icon?: ReactNode;
  readonly title: ReactNode;
  readonly actions?: ReactNode;
  /** A place of its own, not a chat: on a phone the tab bar is the way on, so no back. */
  readonly root?: boolean;
  readonly details?: DetailsToggle;
  /** A stand-in drawn during a handoff: same footprint, nothing live. */
  readonly preview?: boolean;
  /**
   * Actions that stand for the place on a phone (Money's money out and in): there its title is
   * said to a screen reader alone, as the tab bar's selected tab already names it, and the
   * actions take the bar's whole width.
   */
  readonly phoneActions?: boolean;
  readonly className?: string;
}) {
  return (
    <header
      className={cn(
        "relative z-20 flex min-h-[52px] flex-none items-center bg-paper pr-3 max-md:py-1 md:h-[52px] md:gap-3 md:pl-(--header-start,20px)",
        root ? "gap-3 pl-4" : "gap-1 pl-2",
        className,
      )}
    >
      {root ? null : <BackToChats preview={preview} />}
      <nav
        aria-label="Breadcrumb"
        className={cn(
          "flex min-w-0 items-center gap-2 text-heading",
          phoneActions && "max-md:sr-only",
        )}
      >
        {icon ? <span className="flex flex-none items-center">{icon}</span> : null}
        <h1 className="flex min-w-0 text-ink">
          {typeof title === "string" ? <span className="truncate">{title}</span> : title}
        </h1>
      </nav>
      <div
        className={cn(
          "ml-auto flex min-w-0 flex-none items-center gap-0.5",
          phoneActions && "max-md:ml-0 max-md:flex-1",
        )}
      >
        {actions}
        {details && !preview ? (
          <Hint label="Details" keys={shortcut({ mod: true, shift: true, key: "B" })}>
            <button
              type="button"
              aria-label={details.open ? "Hide details" : "Show details"}
              aria-pressed={details.open}
              aria-keyshortcuts="Shift+Meta+B Shift+Control+B"
              data-details-opener
              onClick={details.onToggle}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                // It comes with the chat's name, as the name does (chat-place.tsx).
                "ml-1 animate-in duration-200 fade-in-0 aria-pressed:bg-hover motion-reduce:animate-none [&_svg]:opacity-80",
              )}
            >
              <Info aria-hidden />
            </button>
          </Hint>
        ) : null}
      </div>
    </header>
  );
}

const BACK_CLASS_NAME = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "flex-none md:hidden [&_svg]:size-5",
);

/**
 * A phone's one tap from a chat back to the list it came from (see backPlace); a wide screen has
 * the sidebar instead. The preview draws outside the app's providers, which PlaceLink reads, so
 * it gets a bare chevron.
 */
function BackToChats({ preview }: { readonly preview: boolean }) {
  if (preview)
    return (
      <span aria-hidden className={BACK_CLASS_NAME}>
        <ChevronLeft />
      </span>
    );
  const back = backPlace();
  return (
    <PlaceLink href={back.href} aria-label={back.label} className={BACK_CLASS_NAME}>
      <ChevronLeft aria-hidden />
    </PlaceLink>
  );
}
