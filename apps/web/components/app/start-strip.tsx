// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ComposerSurface.tsx's ContextStrip and BranchToolbar.tsx, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { Laptop, Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { composerControlClass, ComposerControl } from "@/components/app/composer-control";
import { BringWallet } from "@/components/first-run/bring-wallet";
import { useMe } from "@/components/personalization/use-me";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSetup } from "@/lib/data/setup";
import { cn } from "@/lib/utils";

/**
 * The row under first run's box, where T3 names the machine its first send runs on: where Auni
 * runs, and the wallet the take comes with, or one the owner brings first. Its chips are the
 * box's own, quiet until pointed at; no divider between them.
 *
 *   [laptop evo-t1]  [wallet Bring a wallet]
 */
export function StartStrip() {
  const me = useMe();
  const { openSettings } = useAppDialogs();
  return (
    <div
      data-slot="composer-strip"
      className="flex w-full min-w-0 items-center gap-1 overflow-x-clip px-2 pt-2"
    >
      {/* A long machine name gives way first: the wallet never leaves the row. */}
      <Tip says={`Auni runs on ${me.reach.machine}`}>
        <ComposerControl className="min-w-0 shrink" onClick={() => openSettings("machine")}>
          <Laptop aria-hidden />
          <span className="truncate">{me.reach.machine}</span>
        </ComposerControl>
      </Tip>
      <FirstWallet />
    </div>
  );
}

/** A chip that only says something: the same words and place, nothing to press. */
const STILL_CHIP = cn(
  composerControlClass(),
  "cursor-default hover:bg-transparent hover:text-ink/80",
);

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
        <ComposerControl aria-label="Bring an existing wallet" onClick={() => setBringing(true)}>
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
