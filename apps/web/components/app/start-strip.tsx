// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ComposerSurface.tsx's ContextStrip and BranchToolbar.tsx, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { Laptop, Sparkles, Wallet } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { AutonomyPicker, type Spending } from "@/components/app/autonomy-picker";
import { composerControlClass, ComposerControl } from "@/components/app/composer-control";
import { BringWallet } from "@/components/first-run/bring-wallet";
import { useMoney } from "@/components/money/money-provider";
import { useMe } from "@/components/personalization/use-me";
import { useTakes } from "@/components/portfolio/use-portfolio";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSetup } from "@/lib/data/setup";
import { cn } from "@/lib/utils";

/**
 * The row under a new take's box, where T3 names the machine, worktree and permissions the first
 * send uses: where Auni runs, the cash the take can use, and, at the right, what it may spend on
 * its own, which rides along with the first message. On first run, in the cash's place, the
 * wallet the take comes with, or one the owner brings.
 */
export function StartStrip({
  firstRun,
  spending,
  onSpendingChange,
  disabled = false,
}: {
  readonly firstRun: boolean;
  readonly spending: Spending;
  readonly onSpendingChange: (next: Spending) => void;
  readonly disabled?: boolean;
}) {
  const me = useMe();
  const { openSettings } = useAppDialogs();
  return (
    <div
      data-slot="composer-strip"
      className="flex w-full min-w-0 items-center gap-1 overflow-x-clip px-2 pt-2"
    >
      {/* A long machine name gives way first: what the first message may spend never leaves the row. */}
      <Tip says={`Auni runs on ${me.reach.machine}`}>
        <ComposerControl
          size="xs"
          className="min-w-0 shrink"
          onClick={() => openSettings("machine")}
        >
          <Laptop aria-hidden />
          <span className="truncate">{me.reach.machine}</span>
        </ComposerControl>
      </Tip>
      <span aria-hidden className="mx-0.5 h-3.5 w-px flex-none bg-border" />
      {firstRun ? <FirstWallet /> : <Cash />}
      {firstRun ? null : (
        <AutonomyPicker
          trigger="strip"
          shortcut
          disabled={disabled}
          actMode={spending.actMode}
          budgetUsd={spending.budgetUsd}
          onChange={(next) =>
            onSpendingChange({
              actMode: next.actMode,
              budgetUsd: next.budgetUsd ?? spending.budgetUsd,
            })
          }
        />
      )}
    </div>
  );
}

/**
 * The cash a take can put to work, whole dollars, to Money; an empty wallet's is Add money. A
 * sparkle beside it, while Auni knows nothing of the owner's X or wallets, tunes the ideas below.
 */
function Cash() {
  const me = useMe();
  const { portfolio } = useMoney();
  const takes = useTakes();
  const { addMoneyHref, settingsHref } = useAppDialogs();
  const signals = !me.xHandle && me.watchedWallets.length === 0 && (
    <Tip says="Tune ideas to your X handle or a wallet">
      <Link
        href={settingsHref("personalization")}
        scroll={false}
        aria-label="Tune ideas to your X handle or a wallet"
        className={composerControlClass("xs")}
      >
        <Sparkles aria-hidden />
      </Link>
    </Tip>
  );
  if (portfolio?.empty)
    return (
      <>
        <Link href={addMoneyHref} scroll={false} className={composerControlClass("xs")}>
          <Wallet aria-hidden />
          Add money
        </Link>
        {signals}
      </>
    );
  const cash = takes.data?.cash.reduce((sum, place) => sum + place.value, 0n);
  return (
    <>
      {cash === undefined ? null : (
        <Tip says="Cash ready for a take">
          <Link href="/app" className={composerControlClass("xs")}>
            <Wallet aria-hidden />
            <span className="tabular-nums">{wholeDollars(cash)}</span>
          </Link>
        </Tip>
      )}
      {signals}
    </>
  );
}

/** A chip that only says something: the same words and place, nothing to press. */
const STILL_CHIP = cn(
  composerControlClass("xs"),
  "cursor-default hover:bg-transparent hover:text-muted-foreground",
);

/** "$9,839" from USDC base units: the cents don't change what a take can do. */
function wholeDollars(baseUnits: bigint): string {
  return `$${(baseUnits / 1_000_000n).toLocaleString("en-US")}`;
}

/**
 * First run's wallet: ready, or made with the first take, or one the owner already has brought
 * in instead, before that take.
 */
function FirstWallet() {
  const wallet = useSetup().data?.wallet;
  const [bringing, setBringing] = useState(false);
  if (!wallet) return null;
  if (wallet.addresses)
    return (
      <span className={STILL_CHIP}>
        <Wallet aria-hidden />
        Wallet ready
      </span>
    );
  if (!wallet.bring)
    return (
      <Tip says="Made with your first take">
        <span tabIndex={0} className={STILL_CHIP}>
          <Wallet aria-hidden />
          New wallet
        </span>
      </Tip>
    );
  return (
    <>
      <Tip says="Your wallet is made with your first take, or bring one you have">
        <ComposerControl
          size="xs"
          aria-label="Bring an existing wallet"
          onClick={() => setBringing(true)}
        >
          <Wallet aria-hidden />
          Bring a wallet
        </ComposerControl>
      </Tip>
      <BringWallet field={wallet.bring} open={bringing} onOpenChange={setBringing} />
    </>
  );
}

/** T3's tooltip on a chip: what it is, in a few words. */
function Tip({ says, children }: { readonly says: string; readonly children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="bottom">{says}</TooltipContent>
    </Tooltip>
  );
}
