"use client";

import "./tab-bar.css";

import { ChevronDown, Ellipsis, LayoutGrid, MessageCircle, Plus, Settings2 } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useRef } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useThreads } from "@/components/app/use-threads";
import { useStartNew } from "@/components/app/use-start-conversation";
import { dialogOverlayClass } from "@/components/ui/dialog";
import { APPS_HREF, CHATS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";
import { reducedMotion, springs, springTo } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { moneyProgress } from "./attention";
import { NeedsYouAuni } from "./needs-you-auni";
import { PlaceLink } from "./open-place";
import { PortfolioMark } from "./place-marks";
import { usePlaceRoute, usePlaces } from "./use-places";

/**
 * A tab: its glyph over its name, lit (`data-lit`) by a wash pill and ink words while it is what
 * is open: where the owner is (More on Apps, which it leads to), or More while its sheet is.
 */
const TAB =
  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] self-stretch rounded-full text-caption font-medium text-ink-2 transition-[background-color,color,scale] duration-150 ease-standard focus-ring-inset active:scale-[0.96] data-lit:bg-wash data-lit:text-ink motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]";

/** One of More's rows: a glyph and its name, the glyph over the Chats tab's. */
const MORE_ROW =
  "flex h-12 w-full items-center gap-3 rounded-stage px-6 text-left text-body font-medium text-ink outline-none transition-colors duration-150 ease-standard hover:bg-hover focus-visible:bg-hover active:bg-hover [-webkit-tap-highlight-color:transparent] [&>svg]:size-5 [&>svg]:text-ink-2";

/**
 * A phone's way around, at the thumb: one floating pill (Halo's sheet on the one float shadow)
 * of Chats, Money, Needs you and More, ending in New take, the tab's main action, an ink circle
 * inside it, so the bar is one piece centred on the page's 16px gutters at the screen's foot
 * wherever the owner is. Needs you is Auni, waiting on the owner while anything waits (how
 * many beside it), asleep while nothing does. More grows the bar itself upward into a sheet
 * that holds Apps and Settings over the tabs: one surface, never a second card floating over
 * the first. While it's open More carries the pill, as what is open, and turns into the chevron
 * that closes it; closed, the pill goes back to the page's own tab (2026-12-02 shell council: the
 * page's pill and More's ink both read as on). What scrolls runs under the bar. It steps aside in a
 * chat, which is a screen pushed over the lists, and while the owner types. On a new take New
 * take steps aside: the page is already what it opens.
 *
 *     ╭────────────────────────────────╮
 *     │  ⊞  Apps                       │   More open: the bar, grown
 *     │  ⚙  Settings                   │
 *     │ Chats Money Needs you (⌄More) ●│
 *     ╰────────────────────────────────╯
 */
export function TabBar({
  moreOpen,
  onMoreChange,
}: {
  readonly moreOpen: boolean;
  readonly onMoreChange: (open: boolean) => void;
}) {
  const route = usePlaceRoute();
  const { waitingCount } = usePlaces();
  const { threads } = useThreads();
  const startNew = useStartNew();
  if (route.kind === "chat") return null;
  const moving = threads.some((thread) => moneyProgress(thread.moving)?.status === "now");
  // Where the owner is, for a screen reader, and what is open, lit: the page's tab, or More while
  // its sheet is open.
  const at = (here: boolean) => (here ? "page" : undefined);
  const lit = (here: boolean) => (here && !moreOpen ? "" : undefined);
  const chats = route.kind === "chats" || route.kind === "new";
  const money = route.kind === "portfolio" || route.kind === "activity";
  const needsYou = route.kind === "needs-you";
  const apps = route.kind === "apps";

  return (
    <DialogPrimitive.Root open={moreOpen} onOpenChange={onMoreChange}>
      <div
        data-tab-bar=""
        className={cn(
          "pointer-events-none fixed inset-x-4 bottom-[calc(12px+env(safe-area-inset-bottom))] flex justify-center md:hidden pointer-coarse:group-has-[textarea:focus]/shell:hidden",
          moreOpen ? "z-[60]" : "z-40",
        )}
      >
        {/* Paper under the bar to the screen's foot: what scrolls under the bar ends there,
            rather than showing in slivers below it. */}
        <div
          aria-hidden
          className="fixed inset-x-0 bottom-0 h-[calc(12px+env(safe-area-inset-bottom))] bg-paper"
        />
        {/* More's veil is every sheet's; the bar stays in sight over it. */}
        <DialogPrimitive.Overlay className={cn(dialogOverlayClass, "pointer-events-auto z-0")} />
        {/* The sheet's corners are 32px: on the 62px bar that is a whole pill, and as More
            grows it upward, the same surface's corners. */}
        <nav
          aria-label="Places"
          className="pointer-events-auto relative z-10 flex w-full max-w-[24rem] min-w-0 flex-col rounded-sheet bg-sheet shadow-float"
        >
          <MoreSheet onDone={() => onMoreChange(false)} />
          <div className="flex h-[62px] min-w-0 flex-none items-center gap-1 p-[5px]">
            <PlaceLink
              href={CHATS_HREF}
              aria-current={at(chats)}
              data-lit={lit(chats)}
              className={TAB}
            >
              <MessageCircle aria-hidden className="size-6" strokeWidth={1.75} />
              Chats
            </PlaceLink>
            <PlaceLink href="/app" aria-current={at(money)} data-lit={lit(money)} className={TAB}>
              <span className="relative flex size-6 items-center justify-center">
                <PortfolioMark size={24} />
                {moving ? <ArrivingRing /> : null}
              </span>
              Money
              {moving ? <span className="sr-only">, a move is arriving</span> : null}
            </PlaceLink>
            <PlaceLink
              href={NEEDS_YOU_HREF}
              aria-current={at(needsYou)}
              data-lit={lit(needsYou)}
              className={TAB}
            >
              <span className="flex h-6 items-center justify-center">
                <WaitingMark count={waitingCount} />
              </span>
              Needs you
            </PlaceLink>
            <button
              type="button"
              data-more=""
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              aria-current={at(apps)}
              data-lit={apps || moreOpen ? "" : undefined}
              onClick={() => onMoreChange(!moreOpen)}
              className={TAB}
            >
              {/* Open, More is the way to close it. */}
              {moreOpen ? (
                <ChevronDown aria-hidden className="size-6" strokeWidth={1.75} />
              ) : (
                <Ellipsis aria-hidden className="size-6" strokeWidth={1.75} />
              )}
              More
            </button>
            {route.kind === "new" ? null : (
              <PlaceLink
                href="/app/new"
                onClick={startNew}
                aria-label="New take"
                className="grid size-[52px] flex-none place-items-center rounded-full bg-ink text-paper transition-[scale] duration-150 ease-standard focus-ring active:scale-95 motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]"
              >
                <Plus aria-hidden className="size-6" strokeWidth={2} />
              </PlaceLink>
            )}
          </div>
        </nav>
      </div>
    </DialogPrimitive.Root>
  );
}

/**
 * Needs you's glyph: Auni itself, the director's mood for it, waiting on the owner while
 * anything waits and asleep while nothing does, so the tab says by its face whether it needs
 * them; how many wait is a small ink numeral, 12/16 at 500, beside its right edge on the eyes'
 * line, 3px clear of the body: Auni's own count, with room of its own, away from the curl above
 * it and the waiting marks across from it (2026-12-02 shell council: seated on the curl's end,
 * the count, the curl and the marks crowded each other at 24px). No disc: a black disc beside
 * the ink New take was a second focal point. Auni stays centred over its word. Each time the
 * count changes it springs up once from a little smaller (`quick`), and Auni perks (a new card
 * is noticed, not announced).
 */
function WaitingMark({ count }: { readonly count: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef(count);
  useEffect(() => {
    const el = ref.current;
    if (count === was.current) return;
    was.current = count;
    if (el && count > 0 && !reducedMotion())
      void springTo(el, { scale: 0.6 }, { scale: 1 }, springs.quick);
  }, [count]);
  return (
    <span className="relative flex">
      <NeedsYouAuni count={count} size={24} />
      {count > 0 ? (
        <>
          <span
            ref={ref}
            aria-hidden
            className="absolute start-[calc(100%+1px)] top-0.5 text-caption font-medium text-ink tabular-nums"
          >
            {count}
          </span>
          <span className="sr-only">, {count} waiting</span>
        </>
      ) : null}
    </span>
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

/**
 * More: what the tab bar has no room for, Apps and Settings, as the bar's own top: opening, it
 * grows the bar upward (tab-bar.css), the tabs staying where the thumb left them; closing, it
 * folds back down. Search is Chats' own (its head, as the sidebar's), and money in and out live
 * on Money. A tap anywhere else closes it; a tap on More again too. It stands in the bar's own
 * layer (no portal), so it is the bar, over the bar's veil.
 */
function MoreSheet({ onDone }: { readonly onDone: () => void }) {
  const { openSettings } = useAppDialogs();
  const sheet = useRef<HTMLDivElement>(null);

  return (
    <DialogPrimitive.Content
      aria-describedby={undefined}
      // Focus lands on the sheet itself, not its first row, which would look picked.
      ref={sheet}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        sheet.current?.focus();
      }}
      // More itself toggles it: a press there is not a tap outside.
      onInteractOutside={(event) => {
        if ((event.target as Element | null)?.closest("[data-more]")) event.preventDefault();
      }}
      className="auni-more flex flex-none flex-col overflow-hidden px-[5px] pt-2 pb-1 text-ink outline-none"
    >
      <DialogPrimitive.Title className="sr-only">More</DialogPrimitive.Title>
      <PlaceLink href={APPS_HREF} onClick={onDone} className={MORE_ROW}>
        <LayoutGrid aria-hidden strokeWidth={1.75} />
        Apps
      </PlaceLink>
      <button
        type="button"
        onClick={() => {
          onDone();
          openSettings();
        }}
        className={MORE_ROW}
      >
        <Settings2 aria-hidden strokeWidth={1.75} />
        Settings
      </button>
    </DialogPrimitive.Content>
  );
}
