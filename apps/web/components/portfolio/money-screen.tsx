"use client";

import type { ActivityItemWire, ThreadId } from "@auni/shared";
import { CircleAlert, Plus, SquarePen } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { ActivityReceipt } from "@/components/activity/activity-receipt";
import { useActivity } from "@/components/activity/use-activity";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartNew } from "@/components/app/use-start-conversation";
import { Mascot } from "@/components/brand/mascot";
import { useMoney } from "@/components/money/money-provider";
import { Group, PageScroll, PageSection, Tips } from "@/components/page/page";
import { PlaceHeader } from "@/components/places/place-header";
import { usePlaces } from "@/components/places/use-places";
import { AuniSheet } from "@/components/ui/auni-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WithdrawDialog } from "@/components/withdraw/withdraw-dialog";
import { useMediaQuery } from "@/lib/use-viewport";

import { CashGroup, OtherHoldings } from "./holding-groups";
import { moneyView } from "./money-groups";
import { MoneyHeaderActions } from "./money-header";
import { MoneyOverview } from "./money-overview";
import { Recent } from "./recent";
import { useChartWindow, useLiveEnd } from "./use-chart-window";
import { usePortfolio, useTakes } from "./use-portfolio";
import { SkeletonRows, YourTakes } from "./your-takes";

/**
 * Money, as T3's Usage page: the period, Withdraw and Add money in the header; the total, what it
 * made, the money in three lines and the value's line; then each take, which folds open to its
 * holdings and moves; cash; what no take holds; and every move as a receipt. Each part answers
 * for its own read, so balances that couldn't load leave the takes and receipts that could.
 * Only an owner with no past at all sees the first-use page instead. A receipt opens from the
 * right on a wide screen and from the bottom on a phone.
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
          icon={null}
          title="Money"
          className="@container/page-head"
          actions={
            page === "overview" ? (
              <MoneyHeaderActions
                ranges={chart.ranges}
                range={chart.range}
                onRangeChange={chart.setRange}
                onWithdraw={() => setWithdrawing(true)}
              />
            ) : null
          }
        />
        {page === "loading" ? (
          <MoneyLoading />
        ) : page === "first-use" ? (
          <NothingYet />
        ) : (
          <Overview
            openTake={openTake}
            activity={activity}
            balances={portfolio}
            chart={chart}
            onWithdraw={() => setWithdrawing(true)}
          />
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
  onWithdraw,
}: {
  readonly openTake: ThreadId | null;
  readonly activity: ReturnType<typeof useActivity>;
  readonly balances: ReturnType<typeof usePortfolio>;
  readonly chart: ReturnType<typeof useChartWindow>;
  readonly onWithdraw: () => void;
}) {
  const takes = useTakes();
  const { chats, archived } = usePlaces();
  const [receipt, setReceipt] = useState<ActivityItemWire | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const roomy = useMediaQuery("(min-width: 640px)");
  const items = activity.data?.items ?? [];
  const titles = new Map([...chats, ...archived].map(({ thread }) => [thread.id, thread.title]));
  const thread = receipt?.threadId
    ? { id: receipt.threadId, title: titles.get(receipt.threadId) ?? "Untitled take" }
    : undefined;
  const open = useCallback((item: ActivityItemWire) => {
    setReceipt(item);
    setSheetOpen(true);
  }, []);

  return (
    <PageScroll wide>
      {balances.isError && !balances.data ? (
        <ReadFailure onRetry={() => void balances.refetch()} />
      ) : null}
      {balances.isError && !balances.data ? null : (
        <MoneyOverview
          points={chart.points}
          range={chart.range}
          move={chart.move}
          label={chart.label}
          takes={takes.data}
          moves={items}
          onOpenMove={open}
          onWithdraw={onWithdraw}
        />
      )}
      <YourTakes
        takes={takes.data?.takes ?? null}
        failed={takes.isError && !takes.data}
        openTake={openTake}
        onOpenMove={open}
      />
      <CashGroup places={takes.data?.cash ?? []} />
      <OtherHoldings loose={takes.data?.loose ?? []} />
      <Recent activity={activity} onOpen={open} />
      {receipt ? (
        <AuniSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          side={roomy ? "right" : "bottom"}
          title={receipt.title}
        >
          <ActivityReceipt key={receipt.id} item={receipt} thread={thread} />
        </AuniSheet>
      ) : null}
    </PageScroll>
  );
}

/** Balances that couldn't be read: a quiet alert with Auni's exact sentence, and a retry. */
function ReadFailure({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-card border border-border px-3.5 py-3 text-ui"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 flex-none text-muted-foreground" />
      <p className="min-w-0 flex-1 font-medium text-ink">
        Couldn&apos;t load your balances. Your money is untouched.
      </p>
      <Button variant="outline" size="xs" onClick={onRetry}>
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
      <Mascot alt="" size={72} state="listening" />
      <h2 className="text-heading text-ink">No money yet</h2>
      <div className="-mt-2 flex gap-2">
        <Link href="/app/new" onClick={startNew} className={buttonVariants({ size: "sm" })}>
          <SquarePen aria-hidden />
          New take
        </Link>
        <Link
          href={addMoneyHref}
          scroll={false}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Plus aria-hidden />
          Add money
        </Link>
      </div>
    </div>
  );
}

/** The page in its own shape while it reads: figures as bars, headings as words. */
function MoneyLoading() {
  return (
    <PageScroll wide className="auni-appear-late" aria-busy="true">
      <div className="grid min-w-0 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-36 rounded-control" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex flex-col gap-3.5">
            {[0, 1, 2].map((key) => (
              <div key={key} className="flex items-center gap-2.5">
                <Skeleton className="size-5 rounded-control" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="h-46 rounded-control sm:ml-16 sm:h-56" />
      </div>
      <PageSection title="Takes">
        <Group>
          <SkeletonRows count={4} />
        </Group>
      </PageSection>
      <PageSection title="Cash">
        <Group>
          <SkeletonRows count={2} />
        </Group>
      </PageSection>
    </PageScroll>
  );
}
