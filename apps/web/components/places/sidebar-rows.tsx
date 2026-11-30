// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/sidebar.tsx
// and ui/collapsible-section-header.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3
// Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { useStoredFlag } from "./stored-state";

/**
 * T3's small square sidebar button (the New take pen, the footer's icons): 28px, or 32px in the
 * footer, a grey glyph that turns ink on a hover fill; a current one sits on the open row's fill.
 */
export const ICON_BUTTON_CLASS_NAME =
  "auni-touch-target inline-grid size-7 flex-none place-items-center rounded-control text-icon hover:bg-row-hover hover:text-sidebar-foreground focus-ring-inset data-[state=open]:bg-row-hover data-[state=open]:text-sidebar-foreground aria-[current=page]:bg-row-active aria-[current=page]:text-sidebar-foreground aria-[current=page]:ring-1 aria-[current=page]:ring-row-ring aria-[current=page]:ring-inset [&_svg]:size-4";

/** The shortcut's own words on this computer: "⌘K" on a Mac, "Ctrl+K" elsewhere. */
export function shortcut(keys: {
  readonly mod?: boolean;
  readonly shift?: boolean;
  readonly key: string;
}) {
  const mac = typeof navigator !== "undefined" && /Mac|iP(hone|ad)/u.test(navigator.platform);
  if (mac) return `${keys.shift ? "⇧" : ""}${keys.mod ? "⌘" : ""}${keys.key}`;
  return [keys.mod ? "Ctrl" : null, keys.shift ? "Shift" : null, keys.key]
    .filter(Boolean)
    .join("+");
}

/** A control's name, and its key, in T3's light tooltip after the pointer rests. */
export function Hint({
  label,
  keys,
  side = "bottom",
  children,
}: {
  readonly label: ReactNode;
  readonly keys?: string;
  readonly side?: "top" | "bottom" | "right" | "left";
  readonly children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>
        {label}
        {keys ? <span className="text-muted-foreground">{keys}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * T3's nav row (`SidebarMenuButton`): Money, with its total at the end. Grey until pointed at;
 * the open place sits on the white row fill with its hairline ring.
 */
export function NavRow({
  active,
  icon,
  title,
  end,
  ...link
}: Omit<ComponentProps<typeof PlaceLink>, "title"> & {
  readonly active: boolean;
  readonly icon: ReactNode;
  readonly title: string;
  readonly end?: ReactNode;
}) {
  return (
    <PlaceLink
      {...link}
      aria-current={active ? "page" : undefined}
      className="group/nav flex h-8 w-full items-center gap-2 rounded-control px-2.5 text-ui font-medium text-sidebar-muted-foreground hover:bg-row-hover hover:text-sidebar-foreground focus-ring-inset aria-[current=page]:bg-row-active aria-[current=page]:text-sidebar-foreground aria-[current=page]:ring-1 aria-[current=page]:ring-row-ring aria-[current=page]:ring-inset max-md:h-11 max-md:text-touch"
    >
      <span className="flex text-icon group-hover/nav:text-sidebar-foreground group-aria-[current=page]/nav:text-sidebar-foreground [&_svg]:size-4">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {end ? (
        <span className="flex-none text-caption font-normal text-secondary-label tabular-nums lining-nums">
          {end}
        </span>
      ) : null}
    </PlaceLink>
  );
}

/** Whether a section of the list is open, kept on this device; `fallback` until it's chosen. */
export function useSection(id: string, fallback = true) {
  return useStoredFlag(`auni:section:${id}`, fallback);
}

/**
 * A group's heading (T3's `CollapsibleSectionHeader`): its name and how many, in grey, with a
 * chevron when it folds. `emphasis` is Needs you: its name in ink and its count in amber.
 */
export function SectionHeader({
  label,
  count,
  open,
  onToggle,
  emphasis = false,
  className,
}: {
  readonly label: string;
  readonly count: number;
  /** Undefined when it doesn't fold. */
  readonly open?: boolean;
  readonly onToggle?: () => void;
  readonly emphasis?: boolean;
  readonly className?: string;
}) {
  const inner = (
    <>
      <span className="truncate">{label}</span>
      <span
        className={cn(
          "ml-auto tabular-nums",
          emphasis ? "font-medium text-waiting" : "font-normal",
        )}
      >
        {count}
      </span>
      {onToggle ? (
        <ChevronDown
          aria-hidden
          className={cn(
            "size-3 flex-none transition-transform duration-150 ease-standard motion-reduce:transition-none",
            !open && "-rotate-90",
          )}
        />
      ) : null}
    </>
  );
  const look = cn(
    "flex h-8 w-full items-center gap-2 rounded-compact px-2 text-left text-caption font-medium max-md:h-10 max-md:text-ui",
    emphasis ? "text-sidebar-foreground" : "text-sidebar-muted-foreground",
  );
  return (
    <li className={cn("mx-0.5 list-none", className)}>
      {onToggle ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className={cn(look, "hover:text-sidebar-foreground focus-ring-inset")}
        >
          {inner}
        </button>
      ) : (
        <h2 className={look}>{inner}</h2>
      )}
    </li>
  );
}

/**
 * How long since a thread last moved, in T3's words: "now", "12m", "2h", "3d"; days never roll
 * into weeks, so the newest reads first down the list.
 */
export function chatAge(at: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / (24 * 60))}d`;
}
