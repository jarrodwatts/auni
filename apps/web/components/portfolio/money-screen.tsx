"use client";

import type { ActivityItemWire, ThreadId } from "@auni/shared";
import { Plus, SquarePen } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { ReceiptSheet } from "@/components/activity/activity-receipt";
import { useActivity } from "@/components/activity/use-activity";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartNew } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { useMoney } from "@/components/money/money-provider";
import { PageScroll, Tips } from "@/components/page/page";
import { PlaceHeader } from "@/components/places/place-header";
import { usePlaces } from "@/components/places/use-places";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WithdrawDialog } from "@/components/withdraw/withdraw-dialog";

import { CashRow, OtherRow } from "./holding-groups";
import { moneyView } from "./money-groups";
import { MoneyActions, MoneyOverview } from "./money-overview";
import { Recent } from "./recent";
import { useChartWindow, useLiveEnd } from "./use-chart-window";
import { usePortfolio, useTakes } from "./use-portfolio";
import { SkeletonRows, TakeRows } from "./your-takes";

/** Money's column: narrow enough that a row's name and its figure read as one line. */
const COLUMN = "mx-auto flex w-full max-w-xl min-w-0 flex-col";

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
    // On a phone the list dissolves over its last 24px above the tab bar, so a row the window
    // cuts reads as more below rather than sliced off.
    <PageScroll className="max-sm:mask-b-from-[calc(100%-24px)]">
      <div className={COLUMN}>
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
        <section aria-label="Where your money is" className="mt-1 flex min-w-0 flex-col sm:mt-4">
          <TakeRows
            takes={takes.data?.takes ?? null}
            failed={takes.isError && !takes.data}
            openTake={openTake}
            onOpenMove={open}
          />
          <CashRow places={takes.data?.cash ?? []} />
          <OtherRow loose={takes.data?.loose ?? []} />
        </section>
        <div className="mt-4">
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

/** Balances that couldn't be read: Auni's exact sentence on a wash stage, and a retry. */
function ReadFailure({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-stage bg-wash px-6 py-8 text-center"
    >
      <Auni state="oops" size={40} />
      <p className="text-ui font-medium text-ink">
        Couldn&apos;t load your balances. Your money is untouched.
      </p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** Nothing anywhere yet: the mascot, and the two ways it starts. */
function NothingYet() {
  const startNew = useStartNew();
  const { addMoneyHref } = useAppDialogs();
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto px-6 pt-[12vh] pb-16 text-center">
      <Auni size={72} />
      <h2 className="text-title text-ink">No money yet</h2>
      <div className="-mt-2 flex gap-2">
        <Link href="/app/new" onClick={startNew} className={buttonVariants({ size: "sm" })}>
          <SquarePen aria-hidden />
          New take
        </Link>
        <Link
          href={addMoneyHref}
          scroll={false}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Plus aria-hidden />
          Add money
        </Link>
      </div>
    </div>
  );
}

/** The page in its own shape while it reads: the total and the line as bars, then rows. */
function MoneyLoading() {
  return (
    <PageScroll className="auni-appear-late" aria-busy="true">
      <div className={COLUMN}>
        <div className="flex flex-col items-center">
          <Skeleton className="h-16 w-64 rounded-field" />
          <Skeleton className="mt-3 h-4 w-28" />
          <Skeleton className="mt-5 h-32 w-full rounded-stage sm:h-40" />
        </div>
        <div className="mt-8">
          <SkeletonRows count={4} />
        </div>
      </div>
    </PageScroll>
  );
}
