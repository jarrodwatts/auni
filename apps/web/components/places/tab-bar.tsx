"use client";

import { Ellipsis, LayoutGrid, MessageCircle, Plus, Search, Settings2 } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useRef } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useThreads } from "@/components/app/use-threads";
import { useStartNew } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { dialogOverlayClass } from "@/components/ui/dialog";
import { APPS_HREF, CHATS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";
import { reducedMotion, springs, springTo } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { moneyProgress } from "./attention";
import { PlaceLink } from "./open-place";
import { PortfolioMark } from "./place-marks";
import { useSearch } from "./search-palette";
import { usePlaceRoute, usePlaces } from "./use-places";

/**
 * What the bar and New take are made of: Halo's floating sheet, paper on the one float shadow,
 * nothing else (no blur, no edge of its own).
 */
const FLOAT = "bg-sheet shadow-float";

const TAB =
  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-full text-caption font-medium text-ink-2 transition-[background-color,color,scale] duration-150 ease-standard focus-ring-inset active:scale-[0.96] aria-[current=page]:bg-wash aria-[current=page]:text-ink motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]";

/**
 * A phone's way around, at the thumb: a floating pill of Chats, Money, Needs you and More, with
 * a round New take beside it, the two centred as one at the screen's foot wherever the owner is.
 * Needs you is Auni itself: asking, with how many wait at its shoulder, or asleep when nothing
 * does. It floats over the lists and steps aside in a chat, which is a screen pushed over them,
 * and while the owner types.
 */
export function TabBar({
  moreOpen,
  onMore,
}: {
  readonly moreOpen: boolean;
  readonly onMore: () => void;
}) {
  const route = usePlaceRoute();
  const { waitingCount } = usePlaces();
  const { threads } = useThreads();
  const startNew = useStartNew();
  if (route.kind === "chat") return null;
  const moving = threads.some((thread) => moneyProgress(thread.moving)?.status === "now");
  // While More is open it is the one tab lit.
  const at = (here: boolean) => (here && !moreOpen ? "page" : undefined);
  const chats = route.kind === "chats" || route.kind === "new";

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] flex justify-center gap-3 md:hidden pointer-coarse:group-has-[textarea:focus]/shell:hidden",
        // Over More's veil while it is open, so the bar stays in sight under its menu.
        moreOpen ? "z-[60]" : "z-40",
      )}
    >
      <nav
        aria-label="Places"
        className={cn(
          "pointer-events-auto flex h-[62px] max-w-[24rem] min-w-0 flex-1 rounded-full p-[5px]",
          FLOAT,
        )}
      >
        <PlaceLink href={CHATS_HREF} aria-current={at(chats)} className={TAB}>
          <MessageCircle aria-hidden className="size-6" strokeWidth={1.75} />
          Chats
        </PlaceLink>
        <PlaceLink
          href="/app"
          aria-current={at(route.kind === "portfolio" || route.kind === "activity")}
          className={TAB}
        >
          <span className="relative flex size-6 items-center justify-center">
            <PortfolioMark size={24} />
            {moving ? <ArrivingRing /> : null}
          </span>
          Money
          {moving ? <span className="sr-only">, a move is arriving</span> : null}
        </PlaceLink>
        <PlaceLink
          href={NEEDS_YOU_HREF}
          aria-current={at(route.kind === "needs-you")}
          className={TAB}
        >
          <span className="relative flex size-6 items-center justify-center">
            <Auni state={waitingCount > 0 ? "needs-you" : "asleep"} size={24} />
            <WaitingCount count={waitingCount} />
          </span>
          Needs you
        </PlaceLink>
        <button
          type="button"
          data-more=""
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-current={moreOpen || route.kind === "apps" ? "page" : undefined}
          onClick={onMore}
          className={TAB}
        >
          <Ellipsis aria-hidden className="size-6" strokeWidth={1.75} />
          More
        </button>
      </nav>
      <PlaceLink
        href="/app/new"
        onClick={startNew}
        aria-label="New take"
        className={cn(
          "pointer-events-auto grid size-[62px] flex-none place-items-center rounded-full text-ink transition-[scale] duration-150 ease-standard focus-ring active:scale-95 motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]",
          FLOAT,
        )}
      >
        <Plus aria-hidden className="size-6" strokeWidth={1.75} />
      </PlaceLink>
    </div>
  );
}

/**
 * How many wait on the owner, on a small ink badge beside Auni. Each time it changes it
 * springs up once from a little smaller (`quick`), so a new card is noticed, not announced.
 */
function WaitingCount({ count }: { readonly count: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef(count);
  useEffect(() => {
    const el = ref.current;
    if (count === was.current) return;
    was.current = count;
    if (el && count > 0 && !reducedMotion())
      void springTo(el, { scale: 0.6 }, { scale: 1 }, springs.quick);
  }, [count]);
  if (count === 0) return null;
  return (
    <>
      <span
        ref={ref}
        aria-hidden
        className="absolute -top-1 left-[25px] grid h-[18px] min-w-[18px] origin-bottom-left place-items-center rounded-full bg-ink px-[5px] text-caption leading-none font-medium text-paper tabular-nums"
      >
        {count}
      </span>
      <span className="sr-only">, {count} waiting</span>
    </>
  );
}

/** A thin ring turning round Money while a move is still on its way in; gone once it lands. */
function ArrivingRing() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 34 34"
      className="absolute -inset-[5px] size-[34px] animate-spin text-auni motion-reduce:animate-none"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
    >
      <path d="M31 17A14 14 0 1 1 21.2 3.6" />
    </svg>
  );
}

/** One of More's rows: a glyph and its name. */
const MORE_ROW =
  "flex h-12 w-full items-center gap-3 rounded-inner px-3 text-left text-body font-medium text-ink outline-none transition-colors duration-150 ease-standard hover:bg-hover focus-visible:bg-hover active:bg-hover [-webkit-tap-highlight-color:transparent] [&>svg]:size-5 [&>svg]:text-ink-2";

/**
 * More: what the tab bar has no room for, as a small menu rising from the bar, its right edge
 * over More's, the bar still in sight under it (More shows as the open tab): Search (the
 * palette, which a phone has no keys to open), Apps and Settings. Money in and out live on Money,
 * one tap away. A tap anywhere else closes it; a tap on More again too.
 */
export function MoreMenu({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { openSettings } = useAppDialogs();
  const { openSearch } = useSearch();
  const menu = useRef<HTMLDivElement>(null);
  const run = (then: () => void) => () => {
    onOpenChange(false);
    then();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={cn(dialogOverlayClass, "opacity-50 md:hidden")} />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // Focus lands on the menu itself, not its first row, which would look picked.
          ref={menu}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            menu.current?.focus();
          }}
          // More itself toggles it: a press there is not a tap outside.
          onInteractOutside={(event) => {
            if ((event.target as Element | null)?.closest("[data-more]")) event.preventDefault();
          }}
          className="fixed right-[max(86px,calc((100vw-458px)/2+74px))] bottom-[calc(82px+env(safe-area-inset-bottom))] z-50 w-56 origin-bottom-right rounded-field bg-sheet p-1.5 text-ink shadow-float outline-none duration-200 ease-standard data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 md:hidden motion-reduce:animate-none"
        >
          <DialogPrimitive.Title className="sr-only">More</DialogPrimitive.Title>
          <button type="button" onClick={run(openSearch)} className={MORE_ROW}>
            <Search aria-hidden strokeWidth={1.75} />
            Search
          </button>
          <PlaceLink href={APPS_HREF} onClick={() => onOpenChange(false)} className={MORE_ROW}>
            <LayoutGrid aria-hidden strokeWidth={1.75} />
            Apps
          </PlaceLink>
          <button type="button" onClick={run(() => openSettings())} className={MORE_ROW}>
            <Settings2 aria-hidden strokeWidth={1.75} />
            Settings
          </button>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
