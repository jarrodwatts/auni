"use client";

import { listed, type ActivityItemWire, type ThreadId } from "@auni/shared";
import { useEffect, useRef, useState } from "react";

import { ItemMark } from "@/components/activity/activity-receipt";
import { useActivity } from "@/components/activity/use-activity";
import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { Skeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import type { Take } from "@/lib/data/takes";
import { formatUsdcBalance } from "@/lib/money";

import { sameFigure, takeTimeline } from "./money-groups";
import { FoldingRow, Line, LogoStack } from "./money-rows";
import { TakeChange } from "./take-change";
import { stampAt } from "./value-chart-scale";

/**
 * Each take as a row of Money's list, as plain as Cash's: its logos, its name and what it's worth
 * (its day is the sidebar's to say, the account's period the chart's). A row opens in place to
 * what it holds, or for a take of one holding the moves that built it, and its chat. A take
 * linked to (from its chat) leads the list, open, under the chart.
 */
export function TakeRows({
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
  if (failed)
    return (
      <p className="px-2 py-3 text-ui text-ink-2 sm:px-3">
        Couldn&apos;t load your takes. Your money is untouched.
      </p>
    );
  if (takes === null) return <SkeletonRows count={3} />;
  return leading(takes, openTake).map((take) => (
    <TakeRow
      key={take.threadId}
      take={take}
      initiallyOpen={take.threadId === openTake}
      onOpenMove={onOpenMove}
    />
  ));
}

/** The takes, largest first, but the one linked to first of all. */
function leading(takes: readonly Take[], first: ThreadId | null): readonly Take[] {
  const linked = takes.find(({ threadId }) => threadId === first);
  return linked ? [linked, ...takes.filter((take) => take !== linked)] : takes;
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
    // Leading the list, it shows under the chart; a page already scrolled away brings it back,
    // through its own scroller, never the layout around it.
    const node = row.current;
    const scroller = node?.closest("[data-page-scroller]");
    if (!initiallyOpen || !node || !scroller) return;
    const top = node.getBoundingClientRect().top;
    const view = scroller.getBoundingClientRect();
    if (top >= view.top && top <= view.bottom - 120) return;
    scroller.scrollTop += top - view.top - 16;
  }, [initiallyOpen]);
  return (
    <div ref={row} className="scroll-mt-4">
      <FoldingRow
        id={`take-${take.threadId}`}
        open={open}
        onOpenChange={setOpen}
        mark={
          <Tip tip={listed(take.holdings.map(({ name }) => name))}>
            <span className="flex">
              <LogoStack holdings={take.holdings} />
            </span>
          </Tip>
        }
        name={take.title}
        value={formatUsdcBalance(take.value)}
      >
        {opened ? <TakeInside take={take} onOpenMove={onOpenMove} /> : null}
      </FoldingRow>
    </div>
  );
}

/**
 * Inside a take, each line carrying its own mark: what it holds, each with its worth; or, for a
 * take of one holding (which the row already is), what savings have earned and the moves that
 * built it, oldest first, each with its day and opening its receipt. Then a quiet way to its chat.
 * Its moves are core's read of this take (not the latest of all, which newer moves elsewhere
 * would push its first ones out of).
 */
function TakeInside({
  take,
  onOpenMove,
}: {
  readonly take: Take;
  readonly onOpenMove: (move: ActivityItemWire) => void;
}) {
  const [only] = take.holdings;
  return (
    <>
      {take.holdings.length > 1 || !only ? (
        take.holdings.map((holding) => <Holding key={holding.id} holding={holding} />)
      ) : (
        <>
          {only.savings && only.change && only.change.amount > 0n ? (
            <Line name="Earned" value={<TakeChange change={only.change} />} />
          ) : null}
          <Moves take={take.threadId} onOpenMove={onOpenMove} />
        </>
      )}
      <PlaceLink
        href={chatHref(take.threadId)}
        thread={take.threadId}
        className="ms-[68px] inline-flex min-h-11 items-center self-start rounded-full text-ui font-medium text-ink-2 transition-colors duration-150 ease-standard focus-ring hover:text-ink sm:ms-[70px]"
      >
        Open chat
      </PlaceLink>
    </>
  );
}

/** The moves that built a take, the latest few oldest first, each by its own mark and its day. */
function Moves({
  take,
  onOpenMove,
}: {
  readonly take: ThreadId;
  readonly onOpenMove: (move: ActivityItemWire) => void;
}) {
  const [all, setAll] = useState(false);
  const moves = useActivity(take).data?.items ?? [];
  const timeline = takeTimeline(moves);
  const shown = all ? moves.toReversed() : timeline.moves;
  return (
    <>
      {!all && timeline.earlier > 0 ? (
        <Line
          quiet
          name={timeline.earlier === 1 ? "1 earlier move" : `${timeline.earlier} earlier moves`}
          onClick={() => setAll(true)}
        />
      ) : null}
      {shown.map((move) => (
        <Line
          key={move.id}
          mark={<ItemMark item={move} size={24} />}
          name={move.title}
          // What nothing confirmed of it, under its name, as every list of moves says it.
          sub={move.kind === "move" && move.unconfirmed ? move.unconfirmed : undefined}
          // Its day where a holding's worth stands: what it cost is its receipt's to say.
          value={<span className="text-ink-2">{stampAt(Date.parse(move.at), "day")}</span>}
          onClick={() => onOpenMove(move)}
        />
      ))}
    </>
  );
}

/** How much of a holding there is, unless that's just its worth again ("4,000 USDC" worth $4,000). */
function unsaid(holding: Take["holdings"][number]): string | undefined {
  const detail = holding.detail;
  return detail && !sameFigure(detail, Number(holding.value.baseUnits) / 1e6) ? detail : undefined;
}

/**
 * One of a take's several holdings: its logo, name and worth, how much of it there is one hover
 * or tap away (or a keyboard's focus), and what savings have earned under its name.
 */
function Holding({ holding }: { readonly holding: Take["holdings"][number] }) {
  const detail = unsaid(holding);
  const line = (
    <Line
      mark={<AssetLogo holding={holding} size={24} />}
      name={
        <>
          {holding.name}
          {detail ? <span className="sr-only">, {detail}</span> : null}
        </>
      }
      sub={
        holding.savings && holding.change && holding.change.amount > 0n ? (
          <TakeChange change={holding.change} savings />
        ) : undefined
      }
      value={formatUsdcBalance(BigInt(holding.value.baseUnits))}
    />
  );
  return detail ? (
    <Tip tip={detail}>
      <div tabIndex={0} className="rounded-field focus-ring-inset">
        {line}
      </div>
    </Tip>
  ) : (
    line
  );
}

/** Rows in the list's shape while what goes in them is read. */
export function SkeletonRows({ count }: { readonly count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex min-h-14 items-center gap-3 px-2 py-2.5 sm:px-3">
          <span className="flex w-[52px] flex-none justify-center">
            <Skeleton className="size-8 rounded-full" />
          </span>
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="ms-auto h-3.5 w-16" />
        </div>
      ))}
    </>
  );
}
