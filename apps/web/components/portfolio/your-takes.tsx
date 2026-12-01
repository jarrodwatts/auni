"use client";

import { listed, type ThreadId } from "@auni/shared";
import { useEffect, useRef, useState } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { Skeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import type { Take } from "@/lib/data/takes";
import { formatUsdcBalance } from "@/lib/money";

import { sameFigure } from "./money-groups";
import { FoldingRow, Line, LogoStack, MARK, ROW_LINK, SplitBar } from "./money-rows";
import { TakeChange } from "./take-change";

/**
 * Each take as a row of Money's list, as plain as Cash's: its logos, its name and what it's worth
 * (its day is the sidebar's to say, the account's period the chart's). A row opens in place, where
 * it stands in the list, to what it holds and a way to its chat. A take linked to (from its chat)
 * opens as the page does, brought into view.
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
  return takes.map((take) => (
    <TakeRow key={take.threadId} take={take} initiallyOpen={take.threadId === openTake} />
  ));
}

function TakeRow({
  take,
  initiallyOpen,
}: {
  readonly take: Take;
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
  const [only, second] = take.holdings;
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
        // A take of one holding is that holding: where it is, under the take's name.
        sub={only && !second ? <Where holding={only} /> : undefined}
        value={formatUsdcBalance(take.value)}
      >
        {second ? (
          <>
            <SplitBar values={take.holdings.map(({ value }) => BigInt(value.baseUnits))} />
            {take.holdings.map((holding) => (
              <Holding key={holding.id} holding={holding} />
            ))}
          </>
        ) : null}
        <PlaceLink href={chatHref(take.threadId)} thread={take.threadId} className={ROW_LINK}>
          Open chat
        </PlaceLink>
      </FoldingRow>
    </div>
  );
}

/** Where a take of one holding keeps it, by the holding's name, and what savings have earned. */
function Where({ holding }: { readonly holding: Take["holdings"][number] }) {
  const earned = holding.savings && holding.change && holding.change.amount > 0n;
  return (
    <>
      {holding.name}
      {earned ? (
        <>
          , <TakeChange change={holding.change!} savings className="text-ink-2" />
        </>
      ) : null}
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
