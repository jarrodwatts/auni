"use client";

import "./sidebar.css";

import { LayoutGrid, Plus, Search, Settings2 } from "lucide-react";
import { useRef, type PointerEvent, type Ref } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartNew } from "@/components/app/use-start-conversation";
import { Wordmark } from "@/components/brand/wordmark";
import { useMoney } from "@/components/money/money-provider";
import { ListMoney } from "@/components/ui/money";
import { APPS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { NeedsYouAuni } from "./needs-you-auni";
import { PlaceList } from "./place-list";
import { PortfolioMark } from "./place-marks";
import { useSearch } from "./search-palette";
import {
  Hint,
  ICON_BUTTON_CLASS_NAME,
  NavRow,
  shortcut,
  SIDE_MARK_CLASS_NAME,
  SIDE_ROW_CLASS_NAME,
} from "./sidebar-rows";
import { usePlaceRoute, usePlaces } from "./use-places";

/** 264px unless dragged, never under 208px, always leaving the page 640px. */
const SIDEBAR_WIDTH = { default: 264, min: 208, page: 640 } as const;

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
 * The sidebar's glyph, its hide and its show alike: a soft window and its narrow left pane, drawn
 * as lines of 1.5px, the weight of the search glyph beside it, so the sidebar's head is one
 * weight and one ink (2026-12-02 shell council: a filled pane beside an outline read as two
 * kinds of thing). Its name says which way it goes.
 */
export function SidebarGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" fill="none" className="size-5">
      <rect
        x="2.25"
        y="3.75"
        width="15.5"
        height="12.5"
        rx="3.25"
        stroke="currentColor"
        strokeWidth={1.5}
      />
      <path d="M7.75 4v12" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}

/**
 * A wide screen's way around, Halo's sidebar on the wash: the wordmark, with search (the
 * palette, Mod+K) and the hide quietly at its end; New take and Needs you (Auni waiting on the
 * owner, and how many); then every chat (PlaceList); and at the foot Apps, Settings and Money with its total.
 * Its edge drags to resize, double-clicks back to its width, and dragged nearly shut hides it.
 */
export function Sidebar({
  open,
  hideRef,
  onResize,
  onResized,
  onReset,
  onHide,
}: {
  readonly open: boolean;
  /** The hide button, which the shell hands focus to as the sidebar comes back. */
  readonly hideRef?: Ref<HTMLButtonElement>;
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
  const { openSettings } = useAppDialogs();
  const { openSearch } = useSearch();
  const { needsYou, waitingCount } = usePlaces();
  // A chat that waits on the owner lives under Needs you, not in the list: open, that is the row
  // lifted, so the sidebar always says where the owner is.
  const inNeedsYou = route.kind === "chat" && needsYou.some(({ thread }) => thread.id === route.id);
  const onMoney = route.kind === "portfolio" || route.kind === "activity";

  return (
    <aside
      aria-label="Sidebar"
      inert={!open}
      className={cn(
        "group/aside relative z-40 flex h-full w-(--sidebar-width) flex-none flex-col bg-wash text-ink [--mark-ring:var(--wash)]",
        !open && "ml-[calc(var(--sidebar-width)*-1)]",
      )}
    >
      <div className="flex h-[60px] flex-none items-center justify-between pr-2 pl-6">
        <PlaceLink
          href="/app/new"
          onClick={startNew}
          aria-label="New take"
          className="-mx-1 flex h-8 items-center rounded-inner px-1 focus-ring"
        >
          <Wordmark size={24} />
        </PlaceLink>
        <div className="flex items-center gap-1">
          <Hint label="Search" keys={shortcut({ mod: true, key: "K" })}>
            <button
              type="button"
              aria-label="Search"
              aria-keyshortcuts="Meta+K Control+K"
              onClick={openSearch}
              className={cn(ICON_BUTTON_CLASS_NAME, "size-10 text-ink-2 [&_svg]:size-[18px]")}
            >
              <Search aria-hidden />
            </button>
          </Hint>
          <Hint label="Hide sidebar" keys={shortcut({ mod: true, key: "B" })}>
            <button
              ref={hideRef}
              type="button"
              aria-label="Hide sidebar"
              aria-expanded={open}
              aria-keyshortcuts="Meta+B Control+B"
              onClick={onHide}
              className={cn(ICON_BUTTON_CLASS_NAME, "size-10 text-ink-2 [&_svg]:size-5")}
            >
              <SidebarGlyph />
            </button>
          </Hint>
        </div>
      </div>

      <div className="flex flex-none flex-col gap-px px-3 pt-1">
        <PlaceLink
          href="/app/new"
          onClick={startNew}
          aria-keyshortcuts="Shift+Meta+O Shift+Control+O"
          className={cn(SIDE_ROW_CLASS_NAME, "font-medium text-ink")}
        >
          <span className={cn(SIDE_MARK_CLASS_NAME, "text-ink")}>
            <Plus aria-hidden />
          </span>
          New take
        </PlaceLink>
        {/* Everything that waits, as one counted way to it; the page holds each. A place, as the
            tab bar's Needs you is: always here, in ink with its count while anything waits, so
            it never comes and goes under the pointer (as the last card is answered, or as the
            chats are first read). */}
        <NavRow
          href={NEEDS_YOU_HREF}
          active={route.kind === "needs-you" || inNeedsYou}
          // Needs you's own face, as a phone's tab wears it: Auni waiting on the owner while
          // anything waits, asleep while nothing does.
          icon={<NeedsYouAuni count={waitingCount} size={16} />}
          title="Needs you"
          end={
            waitingCount > 0 ? (
              <span className="animate-in font-medium text-ink duration-300 fade-in-0 motion-reduce:animate-none">
                {waitingCount}
              </span>
            ) : null
          }
          className={waitingCount > 0 ? "text-ink" : undefined}
        />
      </div>

      <nav
        aria-label="Chats"
        className="auni-list-fade auni-scrollbar-none min-h-0 flex-1 overflow-y-auto px-3 pt-6 pb-3 [overflow-anchor:none]"
      >
        <PlaceList />
      </nav>

      <div className="flex flex-none flex-col gap-px px-3 pt-1 pb-3">
        <NavRow
          href={APPS_HREF}
          active={route.kind === "apps"}
          icon={<LayoutGrid strokeWidth={1.75} />}
          title="Apps"
        />
        <button type="button" onClick={() => openSettings()} className={SIDE_ROW_CLASS_NAME}>
          <span className={SIDE_MARK_CLASS_NAME}>
            <Settings2 aria-hidden strokeWidth={1.75} />
          </span>
          Settings
        </button>
        {/* The total, except while Money itself shows it: one number once. Its name is set as
            Apps' and Settings' are, the figure carrying the weight. It fades in as soon as it's
            read, whatever the list above is doing (what's known stays in place); set solid (its
            half-size cents would otherwise deepen the row), so nothing moves as it lands. */}
        <NavRow
          href="/app"
          active={onMoney}
          icon={<PortfolioMark size={16} />}
          title="Money"
          end={
            portfolio && !onMoney ? (
              <span className="animate-in leading-none duration-300 fade-in-0 motion-reduce:animate-none">
                <ListMoney value={formatUsdcBalance(BigInt(portfolio.totalUsd.baseUnits))} />
              </span>
            ) : null
          }
        />
      </div>

      <SidebarRail onResize={onResize} onResized={onResized} onReset={onReset} onHide={onHide} />
    </aside>
  );
}

/**
 * The sidebar's edge: a 16px strip over where its wash meets the page that shows a 2px line when
 * pointed at. Dragging resizes (each move straight onto the page, kept once let go), a double
 * click resets the width, and letting go nearly shut hides the sidebar, its width kept for next
 * time.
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
