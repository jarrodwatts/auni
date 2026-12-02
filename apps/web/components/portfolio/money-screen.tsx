"use client";

import type { ActivityItemWire, ThreadId } from "@auni/shared";
import { ArrowDown } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { ReceiptSheet } from "@/components/activity/activity-receipt";
import { useActivity } from "@/components/activity/use-activity";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { Auni } from "@/components/brand/auni";
import { useMoney } from "@/components/money/money-provider";
import { PAGE_BAR, PAGE_COLUMN, PageScroll, Tips } from "@/components/page/page";
import { PlaceHeader } from "@/components/places/place-header";
import { usePlaces } from "@/components/places/use-places";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { WithdrawDialog } from "@/components/withdraw/withdraw-dialog";
import { cn } from "@/lib/utils";

import { CashRow, OtherRow } from "./holding-groups";
import { moneyView } from "./money-groups";
import { MoneyActions, MoneyOverview } from "./money-overview";
import { Recent } from "./recent";
import { useChartWindow, useLiveEnd } from "./use-chart-window";
import { usePortfolio, useTakes } from "./use-portfolio";
import { SkeletonRows, TakeRows } from "./your-takes";

/**
 * Money, on one centred column under a bar with money out and in at its end: the total, what it
 * made, and the value's line with its periods; then one list of where the money is (each take,
 * then cash, then what no take holds), each row opening in place; then every move, each opening
 * its receipt. Each part answers for its own read, so balances that couldn't load leave the takes
 * and receipts that could. Only an owner with no past at all sees the first-use page instead.
 */
export function MoneyScreen({ openTake }: { readonly openTake: ThreadId | null }) {
  const money = useMoney();
  const portfolio = usePortfolio();
  const activity = useActivity();
  const chart = useChartWindow(useLiveEnd(money.portfolio?.totalUsd, money.portfolio?.made));
  const [withdrawing, setWithdrawing] = useState(false);
  const view = moneyView(
    money.portfolio?.empty === true,
    activity.isError && !activity.data ? null : activity.data?.items,
  );
  const page = money.loading || view === "waiting" ? "loading" : view;
  return (
    <Tips>
      <section className="relative flex h-full min-h-0 min-w-0 flex-col">
        <PlaceHeader
          root
          title="Money"
          phoneActions={page === "overview"}
          className={MONEY_BAR}
          actions={
            page === "overview" ? <MoneyActions onWithdraw={() => setWithdrawing(true)} /> : null
          }
        />
        {page === "loading" ? (
          <MoneyLoading />
        ) : page === "first-use" ? (
          <NothingYet />
        ) : (
          <Overview openTake={openTake} activity={activity} balances={portfolio} chart={chart} />
        )}
        <WithdrawDialog open={withdrawing} onOpenChange={setWithdrawing} />
      </section>
    </Tips>
  );
}

function Overview({
  openTake,
  activity,
  balances,
  chart,
}: {
  readonly openTake: ThreadId | null;
  readonly activity: ReturnType<typeof useActivity>;
  readonly balances: ReturnType<typeof usePortfolio>;
  readonly chart: ReturnType<typeof useChartWindow>;
}) {
  const takes = useTakes();
  const { chats, archived } = usePlaces();
  const [receipt, setReceipt] = useState<ActivityItemWire | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const items = activity.data?.items ?? [];
  const titles = new Map([...chats, ...archived].map(({ thread }) => [thread.id, thread.title]));
  const thread = receipt?.threadId
    ? { id: receipt.threadId, title: titles.get(receipt.threadId) ?? "Untitled take" }
    : undefined;
  const open = useCallback((item: ActivityItemWire) => {
    setReceipt(item);
    setSheetOpen(true);
  }, []);
  const unread = balances.isError && !balances.data;

  return (
    // On a phone the page runs under the floating tab bar (the shell's `data-under-tabs`), and its
    // first screen ends on Recent's first move, whole above the bar's fade (the line 88px tall
    // there, and Recent 8px under the list: still further from it than from its own rows). A
    // phone's scroller keeps no gutter for a bar it doesn't draw, so the list stands on the
    // screen's own 16px edges.
    <PageScroll className={PHONE_SCROLL}>
      <div className={PAGE_COLUMN}>
        {unread ? (
          <ReadFailure onRetry={() => void balances.refetch()} />
        ) : (
          <MoneyOverview
            points={chart.points}
            ranges={chart.ranges}
            range={chart.range}
            onRangeChange={chart.setRange}
            move={chart.move}
            label={chart.label}
            moves={items}
            onOpenMove={open}
          />
        )}
        <section aria-label="Where your money is" className="mt-3 flex min-w-0 flex-col sm:mt-4">
          <TakeRows
            takes={takes.data?.takes ?? null}
            failed={takes.isError && !takes.data}
            openTake={openTake}
          />
          <CashRow places={takes.data?.cash ?? []} />
          <OtherRow loose={takes.data?.loose ?? []} />
        </section>
        <div className="mt-2 sm:mt-6">
          <Recent activity={activity} onOpen={open} />
        </div>
      </div>
      {receipt ? (
        <ReceiptSheet
          key={receipt.id}
          item={receipt}
          thread={thread}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
        />
      ) : null}
    </PageScroll>
  );
}

/**
 * Money's bar. On a wide screen the page's (`PAGE_BAR`), 64px tall so its pills stand 16px clear of
 * the window's top (52px left them 10px). On a phone the selected tab names the page, so the bar is
 * money out and in alone: two 44px pills sharing the list's own edges, 28px in (the screen's 16px
 * gutter and a row's 12px), 16px under the screen's top, and 8px of paper under them, where what
 * scrolls up is cut.
 *
 *   phone   [ ^ Withdraw ][ v Add money ]
 *   wide    Money                [ ^ Withdraw ][ v Add money ]
 */
const MONEY_BAR = cn(PAGE_BAR, "md:h-16 max-md:h-auto max-md:px-7 max-md:pt-4 max-md:pb-2");

/**
 * Money's scroller on a phone: no gutter kept for a scrollbar, which a phone draws over the page,
 * so the list's edges are the screen's own and its marks stand on the pills' edges; and its
 * total 12px under the pills (the bar's own 8px under them and 4px), the bar already clear of the
 * screen's top.
 */
const PHONE_SCROLL =
  "max-md:[--page-top:4px] max-md:[scrollbar-gutter:auto] max-md:[scrollbar-width:none]";

/**
 * Balances that couldn't be read, where the total would be: Auni sorry (a failure told, 48, as a
 * thread's is), its exact sentence on a wash stage, and a retry.
 */
function ReadFailure({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-stage bg-wash px-6 py-8 text-center"
    >
      <Auni mood="sorry" size={48} />
      <p className="text-ui font-medium text-ink">
        Couldn&apos;t load your balances. Your money is untouched.
      </p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/**
 * Nothing anywhere yet: Halo's empty state, Auni idle (an empty page's, 56) over its title, and
 * the one way in from Money, Add money. A new take is the bar's and the tab bar's own.
 */
function NothingYet() {
  const { addMoneyHref } = useAppDialogs();
  return (
    <Empty>
      <EmptyMedia mascot>
        <Auni size={56} />
      </EmptyMedia>
      <EmptyTitle>No money yet</EmptyTitle>
      <EmptyContent>
        <Link href={addMoneyHref} scroll={false} className={buttonVariants()}>
          <ArrowDown aria-hidden />
          Add money
        </Link>
      </EmptyContent>
    </Empty>
  );
}

/** The page in its own shape while it reads: the total and the line as bars, then rows. */
function MoneyLoading() {
  return (
    <PageScroll className="auni-appear-late" aria-busy="true">
      <div className={PAGE_COLUMN}>
        <div className="flex flex-col items-center">
          <Skeleton className="h-16 w-64 rounded-field" />
          <Skeleton className="mt-3 h-4 w-28" />
          <Skeleton className="mt-5 h-22 w-full rounded-stage sm:h-32" />
        </div>
        <div className="mt-8">
          <SkeletonRows count={4} />
        </div>
      </div>
    </PageScroll>
  );
}
