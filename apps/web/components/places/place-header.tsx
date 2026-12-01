// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ChatHeader.tsx, WorkspaceBreadcrumb.tsx and chat/PanelLayoutControls.tsx, commit 50a1a636).
// MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronLeft, SquareMenu } from "lucide-react";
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
 * The page's bar: 52px, no rule under it, the place's name as its title (Halo's `text-heading`,
 * 16/24 600; `icon` its marks), and its figures and controls at the end. On a wide screen it starts at the shell's
 * `--header-start`: clear of the fixed sidebar toggle while the sidebar is hidden. On a phone a chat is pushed over the list it came from, so it leads
 * with the way back; a `root` place is one the tab bar reaches, so it has none. `details` puts
 * the details card's toggle in the corner, where T3 keeps its panel toggles.
 */
export function PlaceHeader({
  icon,
  title,
  money,
  actions,
  root = false,
  details,
  preview = false,
  className,
}: {
  /** What the place holds, before its name; a page has none. */
  readonly icon?: ReactNode;
  readonly title: ReactNode;
  /** A chat's figures: its take's worth, what Auto has left. */
  readonly money?: ReactNode;
  readonly actions?: ReactNode;
  /** A place of its own, not a chat: on a phone the tab bar is the way on, so no back. */
  readonly root?: boolean;
  readonly details?: DetailsToggle;
  /** A stand-in drawn during a handoff: same footprint, nothing live. */
  readonly preview?: boolean;
  readonly className?: string;
}) {
  return (
    <header
      className={cn(
        "relative z-20 flex h-[52px] flex-none items-center bg-paper pr-3 md:gap-3 md:pl-(--header-start,20px)",
        root ? "gap-3 pl-4" : "gap-1 pl-2",
        className,
      )}
    >
      {root ? null : <BackToChats preview={preview} />}
      <nav
        aria-label="Breadcrumb"
        data-place-title=""
        className="flex min-w-0 items-center gap-2 text-heading"
      >
        {icon ? <span className="flex flex-none items-center">{icon}</span> : null}
        <h1 className="flex min-w-0 text-ink">
          {typeof title === "string" ? <span className="truncate">{title}</span> : title}
        </h1>
      </nav>
      <div className="ml-auto flex min-w-0 flex-none items-center gap-0.5">
        {money}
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
                "ml-1 aria-pressed:bg-hover [&_svg]:opacity-80",
              )}
            >
              <SquareMenu aria-hidden />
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

/**
 * A figure in the header (T3's ghost control): a take's worth, what Auto has left. Each opens
 * the details card, where it is said in full.
 */
export function HeaderFigure({
  label,
  name,
  onClick,
  children,
  className,
}: {
  /** Its tooltip. */
  readonly label: string;
  /** What a screen reader says for it, when its words don't say it all. */
  readonly name?: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <Hint label={label}>
      <button
        type="button"
        aria-label={name}
        data-details-opener
        onClick={onClick}
        className={cn(
          "flex h-7 flex-none items-center gap-1.5 rounded-field px-2 text-ui whitespace-nowrap tabular-nums hover:bg-hover focus-ring-inset max-md:h-8 [&>svg]:size-3.5 [&>svg]:text-ink-3",
          className,
        )}
      >
        {children}
      </button>
    </Hint>
  );
}
