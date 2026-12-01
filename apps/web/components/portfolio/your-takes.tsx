"use client";

import { listed, type ActivityItemWire, type ThreadId } from "@auni/shared";
import { MessageSquare, ReceiptText } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useActivity } from "@/components/activity/use-activity";
import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { Skeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import type { Take } from "@/lib/data/takes";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { sameFigure, takeTimeline } from "./money-groups";
import { FoldingRow, Glyph, Line, LogoStack, Opens, PRESSES } from "./money-rows";
import { TakeChange } from "./take-change";
import { stampAt } from "./value-chart-scale";

/**
 * Each take as a row of Money's list, as plain as Cash's: its logos, its name and what it's worth
 * (its day is the sidebar's to say, the account's period the chart's). A row opens in place to
 * what it holds, the moves that built it (each opening its receipt) and its chat.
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
  return takes.map((take) => (
    <TakeRow
      key={take.threadId}
      take={take}
      initiallyOpen={take.threadId === openTake}
      onOpenMove={onOpenMove}
    />
  ));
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
  return (
    <div ref={row} className="scroll-mt-4">
      <FoldingRow
        id={`take-${take.threadId}`}
        open={open}
        onOpenChange={setOpen}
        mark={
          <Tip tip={listed(take.holdings.map(({ name }) => name))}>
            <span className="flex">
              <LogoStack holdings={take.holdings} on={open ? "wash" : "paper"} />
            </span>
          </Tip>
        }
        name={take.title}
        openSub={take.holdings.length === 1 ? <OnlyHolding holding={take.holdings[0]!} /> : null}
        value={formatUsdcBalance(take.value)}
      >
        {opened ? <TakeInside take={take} onOpenMove={onOpenMove} /> : null}
      </FoldingRow>
    </div>
  );
}

/**
 * Inside a take: what it holds, each by its logo, with its worth (a take of one holding says it
 * under its own name instead, as its worth is the row's); then the moves that built it, oldest
 * first, each by a receipt's mark with its day where a worth would stand (what each cost is its
 * receipt's: every figure here is what's held now); then its chat. Its moves are core's read of
 * this take (not the latest of all, which newer moves elsewhere would push its first ones out of).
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
  const several = take.holdings.length > 1;
  return (
    <>
      {several
        ? take.holdings.map((holding) => (
            <Holding key={holding.id} holding={holding} detail={unsaid(holding)} />
          ))
        : null}
      {shown.length > 0 ? (
        <div className={cn("flex flex-col", several && "mt-1.5")}>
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
              mark={
                <Glyph>
                  <ReceiptText />
                </Glyph>
              }
              name={move.title}
              // What nothing confirmed of it, under its name, as every list of moves says it.
              sub={move.kind === "move" && move.unconfirmed ? move.unconfirmed : undefined}
              // Its day where a holding's worth stands: what it cost is its receipt's to say.
              value={
                <span className="font-normal text-ink-2">
                  {stampAt(Date.parse(move.at), "day")}
                </span>
              }
              onClick={() => onOpenMove(move)}
            />
          ))}
        </div>
      ) : null}
      <PlaceLink
        href={chatHref(take.threadId)}
        thread={take.threadId}
        className={cn(
          "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-field px-1 py-1.5 text-ui font-medium text-ink sm:px-1.5",
          PRESSES,
        )}
      >
        <span className="flex w-[52px] flex-none items-center justify-center">
          <Glyph>
            <MessageSquare />
          </Glyph>
        </span>
        <span className="min-w-0 flex-1">Open chat</span>
        <Opens />
      </PlaceLink>
    </>
  );
}

/** How much of a holding there is, unless that's just its worth again ("4,000 USDC" worth $4,000). */
function unsaid(holding: Take["holdings"][number]): string | undefined {
  const detail = holding.detail;
  return detail && !sameFigure(detail, Number(holding.value.baseUnits) / 1e6) ? detail : undefined;
}

/**
 * A take of one holding says it under its name while open: what it is, how much of it there is
 * one hover away, and what savings have earned.
 */
function OnlyHolding({ holding }: { readonly holding: Take["holdings"][number] }) {
  const detail = unsaid(holding);
  return (
    <>
      <Tip tip={detail}>
        <span>
          {holding.name}
          {detail ? <span className="sr-only">, {detail}</span> : null}
        </span>
      </Tip>
      {holding.savings && holding.change && holding.change.amount > 0n ? (
        <>
          {" "}
          <TakeChange change={holding.change} savings />
        </>
      ) : null}
    </>
  );
}

/**
 * One of a take's several holdings: its logo, name and worth, how much of it there is one hover
 * or tap away (or a keyboard's focus), and what savings have earned.
 */
function Holding({
  holding,
  detail,
}: {
  readonly holding: Take["holdings"][number];
  readonly detail: string | undefined;
}) {
  const line = (
    <Line
      mark={<AssetLogo holding={holding} size={24} />}
      name={
        <>
          {holding.name}
          {detail ? <span className="sr-only">, {detail}</span> : null}
        </>
      }
      value={formatUsdcBalance(BigInt(holding.value.baseUnits))}
      note={
        holding.savings && holding.change && holding.change.amount > 0n ? (
          <TakeChange change={holding.change} savings />
        ) : undefined
      }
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
