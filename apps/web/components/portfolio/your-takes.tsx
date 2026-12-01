"use client";

import { listed, type ActivityItemWire, type ThreadId } from "@auni/shared";
import { MessageSquare, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ItemMark, ItemValue } from "@/components/activity/activity-receipt";
import { useActivity } from "@/components/activity/use-activity";
import { useStartNew } from "@/components/app/use-start-conversation";
import { AssetLogo } from "@/components/brand/marks";
import {
  DefLine,
  Fold,
  FoldChevron,
  FoldLabel,
  Group,
  PageSection,
  Tip,
} from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import type { Take } from "@/lib/data/takes";
import { formatUsdcBalance, formatUsdcChange } from "@/lib/money";
import { cn } from "@/lib/utils";

import { takeTimeline } from "./money-groups";
import { TakeChange } from "./take-change";
import { stampAt } from "./value-chart-scale";

/**
 * Each take as one row of a settings group: its logos, its name, what it's worth and what it
 * made since entry. A row folds open to its holdings and the moves that built it, each opening
 * its receipt, and the way to its chat.
 */
export function YourTakes({
  takes,
  failed,
  openTake,
  onOpenMove,
}: {
  /** Null until read. */
  readonly takes: readonly Take[] | null;
  readonly failed: boolean;
  /** A take to open as the page loads (a link from its chat). */
  readonly openTake: ThreadId | null;
  readonly onOpenMove: (move: ActivityItemWire) => void;
}) {
  const startNew = useStartNew();
  return (
    <PageSection
      id="sec-takes"
      aria-label="Your takes"
      title="Takes"
      tip={takes && takes.length > 0 ? "Change since entry" : undefined}
      end={
        <Link
          href="/app/new"
          onClick={startNew}
          className="inline-flex items-center gap-1 rounded-inner text-ui font-medium text-ink-2 transition-colors duration-150 focus-ring hover:text-ink"
        >
          <Plus aria-hidden className="size-3.5" />
          New take
        </Link>
      }
    >
      {failed ? (
        <p className="px-4 text-ui text-ink-2">
          Couldn&apos;t load your takes. Your money is untouched. Reload to try again.
        </p>
      ) : takes === null ? (
        <Group>
          <SkeletonRows count={3} />
        </Group>
      ) : takes.length === 0 ? (
        <p className="px-4 text-ui text-ink-2">No open takes yet.</p>
      ) : (
        <Group>
          {takes.map((take) => (
            <TakeRow
              key={take.threadId}
              take={take}
              initiallyOpen={take.threadId === openTake}
              onOpenMove={onOpenMove}
            />
          ))}
        </Group>
      )}
    </PageSection>
  );
}

function TakeRow({
  take,
  initiallyOpen,
  onOpenMove,
}: {
  readonly take: Take;
  readonly initiallyOpen: boolean;
  readonly onOpenMove: (move: ActivityItemWire) => void;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  // A take's moves are read once it is first opened, and kept while it folds away.
  const [opened, setOpened] = useState(initiallyOpen);
  if (open && !opened) setOpened(true);
  // A link to this take opens it whenever it's followed, the page already open or not.
  const [asked, setAsked] = useState(initiallyOpen);
  if (asked !== initiallyOpen) {
    setAsked(initiallyOpen);
    if (initiallyOpen) setOpen(true);
  }
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The page's own scroller, never the layout around it, brings the take to the top.
    const node = row.current;
    const scroller = node?.closest("[data-page-scroller]");
    if (!initiallyOpen || !node || !scroller) return;
    const gap = node.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += gap - 16;
  }, [initiallyOpen]);
  const panel = `take-${take.threadId}`;
  const savings = take.holdings.every((holding) => holding.savings);
  return (
    <div ref={row}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className={ROW_BUTTON}
      >
        <Tip tip={listed(take.holdings.map(({ name }) => name))}>
          <span className="flex w-[34px] flex-none">
            <LogoStack holdings={take.holdings} />
          </span>
        </Tip>
        <FoldName open={open}>{take.title}</FoldName>
        <span className="flex flex-none flex-col items-end text-right">
          <span className="text-ui font-medium whitespace-nowrap text-ink tabular-nums">
            {formatUsdcBalance(take.value)}
          </span>
          {/* Savings that have earned nothing yet say so inside, not on the row. */}
          {take.change && !(savings && !formatUsdcChange(take.change.amount).startsWith("+")) ? (
            <TakeChange
              change={take.change}
              savings={savings}
              className="text-caption leading-[18px]"
            />
          ) : null}
        </span>
      </button>
      <Fold open={open} id={panel} className={FOLD_INSIDE}>
        {opened ? <TakeInside take={take} onOpenMove={onOpenMove} /> : null}
      </Fold>
    </div>
  );
}

/**
 * A row that opens: the full width of its group, 62px at least, so a take keeps one height. Its
 * logo stands 16px in, where every row's on the page does; what it opens to says so by the
 * chevron after its name, which turns as it opens.
 */
export const ROW_BUTTON =
  "flex min-h-[62px] w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover";

/** What a row opens to: on the same 16px axis as the rows' logos. */
export const FOLD_INSIDE = "flex flex-col gap-1 px-4 py-2 pb-3.5";

/** A folding row's name, its chevron just after it, kept in view however long the name. */
export function FoldName({
  open,
  children,
}: {
  readonly open: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span className="min-w-0 truncate text-ui font-medium text-ink">{children}</span>
      <FoldChevron open={open} className="size-3.5" />
    </span>
  );
}

/** Up to two holdings' logos, the largest in front, the second tucked behind it. */
function LogoStack({
  holdings,
  size = 20,
}: {
  readonly holdings: readonly { readonly id: string; readonly logoUrl: string | null }[];
  readonly size?: number;
}) {
  const shown = holdings.slice(0, 2);
  return (
    <span className="flex flex-none items-center">
      {shown.map((holding, index) => (
        <span
          key={holding.id}
          className={cn("flex rounded-full", index > 0 && "-ml-1.5 ring-[1.5px] ring-paper")}
          style={{ zIndex: shown.length - index }}
        >
          <AssetLogo holding={holding} size={size} />
        </span>
      ))}
    </span>
  );
}

/**
 * A take's holdings and its moves: every move it took part in, as core reads them for this take
 * (not the latest moves of all, which newer moves elsewhere would push its first ones out of).
 */
function TakeInside({
  take,
  onOpenMove,
}: {
  readonly take: Take;
  readonly onOpenMove: (move: ActivityItemWire) => void;
}) {
  const [all, setAll] = useState(false);
  const moves = useActivity(take.threadId).data?.items ?? [];
  const timeline = takeTimeline(moves);
  const shown = all ? moves.toReversed() : timeline.moves;
  return (
    <>
      {take.holdings.map((holding) => (
        <DefLine
          key={holding.id}
          mark={<AssetLogo holding={holding} size={20} />}
          name={holding.name}
          sub={holding.detail}
          value={formatUsdcBalance(BigInt(holding.value.baseUnits))}
          note={
            holding.change ? (
              <TakeChange change={holding.change} savings={holding.savings} hidePercent />
            ) : null
          }
        />
      ))}
      {shown.length > 0 ? (
        <>
          <FoldLabel>Moves</FoldLabel>
          {shown.map((move) => (
            <MoveLine key={move.id} move={move} onOpen={() => onOpenMove(move)} />
          ))}
        </>
      ) : null}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <PlaceLink
          href={chatHref(take.threadId)}
          thread={take.threadId}
          className={buttonVariants({ variant: "secondary", size: "xs" })}
        >
          <MessageSquare aria-hidden />
          View chat
        </PlaceLink>
        {!all && timeline.earlier > 0 ? (
          <Button variant="ghost" size="xs" onClick={() => setAll(true)}>
            {timeline.earlier === 1 ? "1 earlier move" : `${timeline.earlier} earlier moves`}
          </Button>
        ) : null}
      </div>
    </>
  );
}

/** One move in a fold: its mark, what it was and when, and what it moved; it opens its receipt. */
function MoveLine({
  move,
  onOpen,
}: {
  readonly move: ActivityItemWire;
  readonly onOpen: () => void;
}) {
  return (
    <DefLine
      mark={<ItemMark item={move} size={20} />}
      name={move.title}
      sub={stampAt(Date.parse(move.at), "day")}
      value={<ItemValue item={move} />}
      onClick={onOpen}
    />
  );
}

/** Rows in a group's shape while what goes in them is read. */
export function SkeletonRows({ count }: { readonly count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-5 rounded-full" />
          <span className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </span>
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </>
  );
}
