"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronRight,
  Ellipsis,
  Hand,
  LayoutGrid,
  MessagesSquare,
  Settings,
  SquarePen,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useThreads } from "@/components/app/use-threads";
import { useStartNew } from "@/components/app/use-start-conversation";
import { VaultArt } from "@/components/brand/vault-art";
import { useMe } from "@/components/personalization/use-me";
import { AuniSheet } from "@/components/ui/auni-sheet";
import { UNNAMED_OWNER } from "@/lib/account-display";
import { APPS_HREF, CHATS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";
import { reducedMotion, springs, springTo } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { moneyProgress } from "./attention";
import { PlaceLink } from "./open-place";
import { PortfolioMark } from "./place-marks";
import { useSearch } from "./search-palette";
import { usePlaceRoute, usePlaces } from "./use-places";

/**
 * The floating glass the bar and New take are made of (direction.md 4): a strong blur, a 1px
 * inner hairline and a lifted shadow. The money sheet is never glass; the bar is.
 */
const GLASS =
  "bg-popover/72 shadow-popup ring-1 ring-glass-edge ring-inset backdrop-blur-[20px] backdrop-saturate-[1.6]";

const TAB =
  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-full text-micro font-semibold text-muted-foreground transition-[background-color,color,scale] duration-150 ease-standard focus-ring-inset active:scale-[0.96] aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]";

/**
 * A phone's way around, at the thumb: a glass pill of Chats, Money, Needs you (its count in
 * amber, never a dot) and More, with a round New take beside it. It floats over the lists and
 * steps aside in a chat, which is a screen pushed over them, and while the owner types.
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
  const chats = route.kind === "chats" || route.kind === "new";

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-40 flex gap-3 md:hidden pointer-coarse:group-has-[textarea:focus]/shell:hidden">
      <nav
        aria-label="Places"
        className={cn(
          "pointer-events-auto flex h-[62px] min-w-0 flex-1 rounded-full p-[5px]",
          GLASS,
        )}
      >
        <PlaceLink href={CHATS_HREF} aria-current={chats ? "page" : undefined} className={TAB}>
          <MessagesSquare aria-hidden className="size-6" />
          Chats
        </PlaceLink>
        <PlaceLink
          href="/app"
          aria-current={
            route.kind === "portfolio" || route.kind === "activity" ? "page" : undefined
          }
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
          aria-current={route.kind === "needs-you" ? "page" : undefined}
          className={TAB}
        >
          <span className="relative flex size-6 items-center justify-center">
            <Hand aria-hidden className="size-6" />
            <WaitingCount count={waitingCount} />
          </span>
          Needs you
        </PlaceLink>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-current={route.kind === "apps" ? "page" : undefined}
          onClick={onMore}
          className={TAB}
        >
          <Ellipsis aria-hidden className="size-6" />
          More
        </button>
      </nav>
      <PlaceLink
        href="/app/new"
        onClick={startNew}
        aria-label="New take"
        className={cn(
          "pointer-events-auto grid size-[62px] flex-none place-items-center rounded-full text-foreground transition-[scale] duration-150 ease-standard focus-ring active:scale-95 motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]",
          GLASS,
          route.kind === "new" && "invisible",
        )}
      >
        <SquarePen aria-hidden className="size-6" />
      </PlaceLink>
    </div>
  );
}

/**
 * How many wait on the owner, as an amber number at the hand's shoulder. Each time it changes
 * it springs up once from a little smaller (`quick`), so a new card is noticed, not announced.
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
        className="absolute -top-1.5 left-[21px] origin-bottom-left text-caption font-bold tracking-tight text-waiting tabular-nums"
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
      className="absolute -inset-[5px] size-[34px] animate-spin text-working motion-reduce:animate-none"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
    >
      <path d="M31 17A14 14 0 1 1 21.2 3.6" />
    </svg>
  );
}

const MORE_ROW =
  "flex min-h-11 w-full items-center gap-3 rounded-control px-2.5 text-left text-touch text-foreground outline-none hover:bg-accent focus-visible:bg-accent [&>svg:first-child]:size-[18px] [&>svg:first-child]:text-muted-foreground";

/** More, as T3's square bottom sheet: the owner, then Apps, money in and out, and Settings. */
export function MoreSheet({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const me = useMe();
  const { openAddMoney, openSettings } = useAppDialogs();
  const { withdraw } = useSearch();
  const run = (then: () => void) => () => {
    onOpenChange(false);
    then();
  };
  const chevron = <ChevronRight aria-hidden className="ml-auto size-4 text-icon" />;
  const row = (icon: ReactNode, label: string) => (
    <>
      {icon}
      {label}
      {chevron}
    </>
  );

  return (
    <AuniSheet open={open} onOpenChange={onOpenChange} side="bottom" title="More">
      <div className="flex flex-col px-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3 px-2.5 pt-2.5 pb-3">
          <VaultArt className="size-9 flex-none" />
          <span className="min-w-0 text-touch">
            <span className="block truncate font-medium text-foreground">
              {me.name ?? UNNAMED_OWNER}
            </span>
            <span className="block truncate text-ui text-muted-foreground">
              On {me.reach.machine}
            </span>
          </span>
        </div>
        <PlaceLink href={APPS_HREF} onClick={() => onOpenChange(false)} className={MORE_ROW}>
          {row(<LayoutGrid aria-hidden />, "Apps")}
        </PlaceLink>
        <button type="button" onClick={run(openAddMoney)} className={MORE_ROW}>
          {row(<ArrowDownToLine aria-hidden />, "Add money")}
        </button>
        <button type="button" onClick={run(withdraw)} className={MORE_ROW}>
          {row(<ArrowUpFromLine aria-hidden />, "Withdraw")}
        </button>
        <button type="button" onClick={run(() => openSettings())} className={MORE_ROW}>
          {row(<Settings aria-hidden />, "Settings")}
        </button>
      </div>
    </AuniSheet>
  );
}
