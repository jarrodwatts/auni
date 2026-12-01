// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/sidebar.tsx,
// sidebar/SidebarChrome.tsx, sidebar/SidebarThreadHeader.tsx and threadSidebarWidth.ts, commit
// 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import "./sidebar.css";

import { LayoutGrid, Plus, Search, Settings, SquarePen, X } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";

import { AccountMenu } from "@/components/app/account-menu";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartNew } from "@/components/app/use-start-conversation";
import { Wordmark } from "@/components/brand/wordmark";
import { useMoney } from "@/components/money/money-provider";
import { APPS_HREF } from "@/lib/app-links";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { PlaceList } from "./place-list";
import { PortfolioMark } from "./place-marks";
import { Hint, ICON_BUTTON_CLASS_NAME, NavRow, shortcut } from "./sidebar-rows";
import { usePlaceRoute } from "./use-places";

/** T3's widths: 256px unless dragged, never under 208px, always leaving the page 640px. */
const SIDEBAR_WIDTH = { default: 256, min: 208, page: 640 } as const;

/** A drag that ends this far under the narrowest width hides the sidebar instead. */
const HIDE_BELOW = SIDEBAR_WIDTH.min * 0.25;

export function clampSidebarWidth(width: number, viewport: number): number {
  const max = Math.max(SIDEBAR_WIDTH.min, viewport - SIDEBAR_WIDTH.page);
  return Math.round(Math.min(max, Math.max(SIDEBAR_WIDTH.min, width)));
}

/**
 * The width the sidebar is drawn at in a window `viewport` wide: the one the owner dragged it to
 * (kept as they left it, `stored`), fitted to this window, so a width saved on a wide screen
 * never leaves a narrower one no room for the page.
 */
export function sidebarWidthFor(stored: string | null, viewport: number): number {
  const chosen = stored ? Number(stored) || SIDEBAR_WIDTH.default : SIDEBAR_WIDTH.default;
  return clampSidebarWidth(chosen, viewport);
}

/**
 * A wide screen's way around, T3 Code's sidebar: Auni's lockup; search, which finds chats in
 * place, beside the pen for a new take; Money and its total; then every chat (PlaceList); and at
 * the foot Settings, Apps, Add money and the owner. Its edge drags to resize, double-clicks back
 * to its width, and dragged nearly shut hides it.
 */
export function Sidebar({
  open,
  onResize,
  onResized,
  onReset,
  onHide,
}: {
  readonly open: boolean;
  /** While a drag moves the edge: the width to show, not yet kept. */
  readonly onResize: (width: number) => void;
  /** The drag let go at this width: keep it. */
  readonly onResized: (width: number) => void;
  readonly onReset: () => void;
  readonly onHide: () => void;
}) {
  const startNew = useStartNew();
  const route = usePlaceRoute();
  const { portfolio } = useMoney();
  const { openAddMoney, openSettings } = useAppDialogs();
  const onMoney = route.kind === "portfolio" || route.kind === "activity";
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLElement>(null);

  return (
    <aside
      aria-label="Sidebar"
      inert={!open}
      className={cn(
        "relative z-40 flex h-full w-(--sidebar-width) flex-none flex-col bg-wash text-ink",
        !open && "ml-[calc(var(--sidebar-width)*-1)]",
      )}
    >
      <div className="flex h-[52px] flex-none items-center pr-3">
        <PlaceLink
          href="/app/new"
          onClick={startNew}
          aria-label="New take"
          className="ml-[52px] flex h-7 items-center rounded-inner focus-ring"
        >
          <Wordmark size={24} />
        </PlaceLink>
      </div>

      <div className="flex flex-none flex-col px-2 pb-1">
        <div className="flex items-center gap-1 pt-2 pb-1">
          <label className="flex h-8 min-w-0 flex-1 cursor-text items-center gap-2 rounded-inner px-2 text-ui font-medium text-ink-2 hover:bg-hover hover:text-ink focus-within:bg-hover focus-within:ring-1 focus-within:ring-auni/70 focus-within:ring-inset">
            <Search aria-hidden className="size-4 flex-none text-ink-3" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setQuery("");
                  event.currentTarget.blur();
                } else if (event.key === "ArrowDown" || event.key === "Enter") {
                  const first = listRef.current?.querySelector<HTMLElement>("a[href]");
                  if (!query || !first) return;
                  event.preventDefault();
                  if (event.key === "Enter") first.click();
                  else first.focus();
                }
              }}
              aria-label="Search chats"
              placeholder="Search"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent p-0 font-medium text-ink outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="flex size-5 flex-none items-center justify-center rounded-inner text-ink-2 hover:bg-hover hover:text-ink"
              >
                <X aria-hidden className="size-3" />
              </button>
            ) : null}
          </label>
          <Hint label="New take" keys={shortcut({ mod: true, shift: true, key: "O" })}>
            <PlaceLink
              href="/app/new"
              onClick={startNew}
              aria-label="New take"
              aria-keyshortcuts="Shift+Meta+O Shift+Control+O"
              className={ICON_BUTTON_CLASS_NAME}
            >
              <SquarePen aria-hidden />
            </PlaceLink>
          </Hint>
        </div>
        {/* The total, except while Money itself shows it: one number once. */}
        <NavRow
          href="/app"
          active={onMoney}
          icon={<PortfolioMark size={16} />}
          title="Money"
          end={
            portfolio && !onMoney ? formatUsdcBalance(BigInt(portfolio.totalUsd.baseUnits)) : null
          }
        />
      </div>

      <nav
        ref={listRef}
        aria-label="Chats"
        className="auni-list-fade auni-scrollbar-none min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-2 [overflow-anchor:none]"
      >
        <PlaceList query={query} />
      </nav>

      <div className="flex flex-none items-center gap-1 px-2 pt-1 pb-2">
        <Hint label="Settings" side="top">
          <button
            type="button"
            aria-label="Settings"
            onClick={() => openSettings()}
            className={cn(ICON_BUTTON_CLASS_NAME, "size-8")}
          >
            <Settings aria-hidden />
          </button>
        </Hint>
        <Hint label="Apps" side="top">
          <PlaceLink
            href={APPS_HREF}
            aria-label="Apps"
            aria-current={route.kind === "apps" ? "page" : undefined}
            className={cn(ICON_BUTTON_CLASS_NAME, "size-8")}
          >
            <LayoutGrid aria-hidden />
          </PlaceLink>
        </Hint>
        <Hint label="Add money" side="top">
          <button
            type="button"
            aria-label="Add money"
            onClick={() => openAddMoney()}
            className={cn(ICON_BUTTON_CLASS_NAME, "size-8")}
          >
            <Plus aria-hidden />
          </button>
        </Hint>
        <AccountMenu className="ml-auto" />
      </div>

      <SidebarRail onResize={onResize} onResized={onResized} onReset={onReset} onHide={onHide} />
    </aside>
  );
}

/**
 * The sidebar's edge, T3's rail: a 16px strip over where its wash meets the page that shows a 2px line when pointed
 * at. Dragging resizes (each move straight onto the page, kept once let go), a double click
 * resets the width, and letting go nearly shut hides the sidebar, its width kept for next time.
 */
function SidebarRail({
  onResize,
  onResized,
  onReset,
  onHide,
}: {
  readonly onResize: (width: number) => void;
  readonly onResized: (width: number) => void;
  readonly onReset: () => void;
  readonly onHide: () => void;
}) {
  const drag = useRef<{ x: number; width: number; raw: number } | null>(null);

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const from = drag.current;
    if (!from) return;
    from.raw = from.width + event.clientX - from.x;
    onResize(clampSidebarWidth(from.raw, window.innerWidth));
  };
  const end = (event: PointerEvent<HTMLButtonElement>) => {
    const from = drag.current;
    if (!from) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (from.raw < HIDE_BELOW) {
      onResize(from.width);
      onHide();
    } else if (from.raw !== from.width) onResized(clampSidebarWidth(from.raw, window.innerWidth));
  };

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label="Resize sidebar"
      title="Drag to resize, double-click to reset"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const aside = event.currentTarget.parentElement;
        if (!aside) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const width = aside.getBoundingClientRect().width;
        drag.current = { x: event.clientX, width, raw: width };
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={onReset}
      className="absolute inset-y-0 -right-2 z-20 w-4 cursor-col-resize touch-none after:absolute after:inset-y-0 after:left-[7px] after:w-0.5 hover:after:bg-hairline"
    />
  );
}
