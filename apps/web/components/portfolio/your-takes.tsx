"use client";

import type { ThreadId } from "@auni/shared";
import { useEffect, useRef, useState } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { Skeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import type { Take } from "@/lib/data/takes";
import { formatUsdcBalance } from "@/lib/money";

import { sameFigure, takeNames } from "./money-groups";
import {
  FoldingRow,
  Line,
  LogoStack,
  MARK,
  MoneyRow,
  ROW_LINK,
  Shade,
  SplitBar,
} from "./money-rows";
import { TakeChange } from "./take-change";

/**
 * Each take as a row of Money's list, as plain as Cash's: its logos, its name (`takeNames`) and
 * what it's worth (its day is the sidebar's to say, the account's period the chart's). A take of
 * one thing has nothing to open on Money, so the row is its chat, one tap (all a card of it held
 * was the way there: councils, 2026-12-02). A take of several opens in place, where it stands, to
 * the way to its chat under its name, what it made under its worth, and its split as one bar over
 * each thing it holds. A take linked to (from its chat) is brought into view, opened when it opens.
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
      <p className="px-3 py-3 text-ui text-ink-2">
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
    // Linked to, it comes into view where it stands, through the page's own scroller, never the
    // layout around it: the whole card, or its top when it's taller than the view. On a phone the
    // view ends above the tab bar the page runs under.
    const node = row.current;
    const scroller = node?.closest("[data-page-scroller]");
    if (!initiallyOpen || !node || !scroller) return;
    const box = node.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    const bar = Number.parseFloat(getComputedStyle(scroller).getPropertyValue("--tab-bar-room"));
    const bottom = view.bottom - (Number.isFinite(bar) ? bar : 0);
    if (box.top >= view.top && box.bottom <= bottom) return;
    scroller.scrollTop += Math.min(box.top - view.top - 16, box.bottom - bottom + 16);
  }, [initiallyOpen]);
  const several = take.holdings.length > 1;
  const chat = (
    <PlaceLink href={chatHref(take.threadId)} thread={take.threadId} className={ROW_LINK}>
      Open chat
      <span className="sr-only">: {take.title}</span>
    </PlaceLink>
  );
  return (
    <div ref={row} className="scroll-mt-4">
      {several ? (
        <FoldingRow
          id={`take-${take.threadId}`}
          open={open}
          onOpenChange={setOpen}
          mark={<LogoStack holdings={take.holdings} />}
          name={named.name}
          value={formatUsdcBalance(take.value)}
          second={{ start: chat, end: <Made take={take} /> }}
        >
          <SplitBar values={take.holdings.map(({ value }) => BigInt(value.baseUnits))} />
          {take.holdings.map((holding, index) => (
            <Holding key={holding.id} holding={holding} index={index} />
          ))}
        </FoldingRow>
      ) : (
        <MoneyRow
          mark={<LogoStack holdings={take.holdings} />}
          name={named.name}
          sub={named.sub}
          value={formatUsdcBalance(take.value)}
          to={{
            href: chatHref(take.threadId),
            thread: take.threadId,
            says: `Open chat: ${take.title}`,
          }}
        />
      )}
    </div>
  );
}

/**
 * What a take of several has made since Auni bought it, its one number besides its worth, under it
 * while the take is open: "+$232.30 since you bought". It stands in the row's own button, so a
 * screen reader hears it with the take's name and worth. Nothing when nothing records what it
 * cost.
 */
function Made({ take }: { readonly take: Take }) {
  return take.change ? <TakeChange change={take.change} /> : null;
}

/** How much of a holding there is, unless that's just its worth again ("4,000 USDC" worth $4,000). */
function unsaid(holding: Take["holdings"][number]): string | undefined {
  const detail = holding.detail;
  return detail && !sameFigure(detail, Number(holding.value.baseUnits) / 1e6) ? detail : undefined;
}

/**
 * One of a take's several holdings, in the split's order: its logo, its name with its segment's
 * shade under it, its worth, and how much of it there is one hover or tap away (or a keyboard's
 * focus).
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
    <Line
      mark={<AssetLogo holding={holding} size={24} />}
      name={
        <>
          {holding.name}
          {detail ? <span className="sr-only">, {detail}</span> : null}
        </>
      }
      sub={<Shade index={index} />}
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
        <div key={index} className="flex min-h-13 items-center gap-3 px-3 py-2">
          <span className={MARK}>
            <Skeleton className="size-8 rounded-full" />
          </span>
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="ms-auto me-6 h-3.5 w-16" />
        </div>
      ))}
    </>
  );
}
