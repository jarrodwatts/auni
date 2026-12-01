"use client";

import { listed, type ThreadId } from "@auni/shared";
import { useEffect, useRef, useState } from "react";

import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { Skeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import type { Take } from "@/lib/data/takes";
import { formatUsdcBalance } from "@/lib/money";

import { sameFigure, takeNames } from "./money-groups";
import { FoldingRow, LogoStack, MARK, ROW_LINK, RowFoot, SplitBar, SplitLine } from "./money-rows";
import { TakeChange } from "./take-change";

/**
 * Each take as a row of Money's list, as plain as Cash's: its logos, its name (`takeNames`) and
 * what it's worth (its day is the sidebar's to say, the account's period the chart's). A row opens
 * in place, where it stands in the list, to how it splits, what it made and a way to its chat. A
 * take linked to (from its chat) opens as the page does, brought into view.
 */
export function TakeRows({
  takes,
  failed,
  openTake,
}: {
  /** Null until read. */
  readonly takes: readonly Take[] | null;
  readonly failed: boolean;
  /** A take to open as the page loads (a link from its chat). */
  readonly openTake: ThreadId | null;
}) {
  if (failed)
    return (
      <p className="px-2 py-3 text-ui text-ink-2 sm:px-3">
        Couldn&apos;t load your takes. Your money is untouched.
      </p>
    );
  if (takes === null) return <SkeletonRows count={3} />;
  const names = takeNames(takes);
  return takes.map((take) => (
    <TakeRow
      key={take.threadId}
      take={take}
      named={names.get(take.threadId) ?? { name: take.title, sub: null }}
      initiallyOpen={take.threadId === openTake}
    />
  ));
}

function TakeRow({
  take,
  named,
  initiallyOpen,
}: {
  readonly take: Take;
  readonly named: { readonly name: string; readonly sub: string | null };
  readonly initiallyOpen: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  // A link to this take opens it whenever it's followed, the page already open or not.
  const [asked, setAsked] = useState(initiallyOpen);
  if (asked !== initiallyOpen) {
    setAsked(initiallyOpen);
    if (initiallyOpen) setOpen(true);
  }
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Opened by a link, it comes into view where it stands, through the page's own scroller,
    // never the layout around it: the whole card, or its top when it's taller than the view.
    const node = row.current;
    const scroller = node?.closest("[data-page-scroller]");
    if (!initiallyOpen || !node || !scroller) return;
    const box = node.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    if (box.top >= view.top && box.bottom <= view.bottom) return;
    scroller.scrollTop += Math.min(box.top - view.top - 16, box.bottom - view.bottom + 16);
  }, [initiallyOpen]);
  const several = take.holdings.length > 1;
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
        name={named.name}
        // A take named by its title says where its one holding is under it.
        sub={named.sub ?? undefined}
        value={formatUsdcBalance(take.value)}
      >
        {several ? (
          <>
            <SplitBar values={take.holdings.map(({ value }) => BigInt(value.baseUnits))} />
            {take.holdings.map((holding, index) => (
              <Holding key={holding.id} holding={holding} index={index} />
            ))}
          </>
        ) : null}
        <RowFoot made={<Made take={take} />}>
          <PlaceLink href={chatHref(take.threadId)} thread={take.threadId} className={ROW_LINK}>
            Open chat
            <span className="sr-only">: {take.title}</span>
          </PlaceLink>
        </RowFoot>
      </FoldingRow>
    </div>
  );
}

/**
 * What a take has made since Auni bought it, its one number besides its worth: "+$73.47
 * (14.7%)"; savings, what they earned. Nothing when nothing records what it cost.
 */
function Made({ take }: { readonly take: Take }) {
  const [only, second] = take.holdings;
  if (!take.change) return null;
  if (only?.savings && !second) return <TakeChange change={take.change} savings />;
  return (
    <Tip tip="Since Auni bought it">
      <span tabIndex={0} className="rounded-inner focus-ring">
        <TakeChange change={take.change} />
      </span>
    </Tip>
  );
}

/** How much of a holding there is, unless that's just its worth again ("4,000 USDC" worth $4,000). */
function unsaid(holding: Take["holdings"][number]): string | undefined {
  const detail = holding.detail;
  return detail && !sameFigure(detail, Number(holding.value.baseUnits) / 1e6) ? detail : undefined;
}

/**
 * One of a take's several holdings, under the split: its segment's tick, its name and worth, and
 * how much of it there is one hover or tap away (or a keyboard's focus).
 */
function Holding({
  holding,
  index,
}: {
  readonly holding: Take["holdings"][number];
  readonly index: number;
}) {
  const detail = unsaid(holding);
  const line = (
    <SplitLine
      index={index}
      name={
        <>
          {holding.name}
          {detail ? <span className="sr-only">, {detail}</span> : null}
        </>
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
        <div key={index} className="flex min-h-13 items-center gap-3 px-2 py-2 sm:px-3">
          <span className={MARK}>
            <Skeleton className="size-8 rounded-full" />
          </span>
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="ms-auto h-3.5 w-16" />
        </div>
      ))}
    </>
  );
}
