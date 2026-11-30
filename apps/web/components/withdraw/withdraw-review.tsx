"use client";

import { NETWORKS, type ActionStatus } from "@auni/shared";
import {
  ArrowRight,
  CircleAlert,
  Clock,
  KeyRound,
  TriangleAlert,
  WalletMinimal,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { AssetLogo } from "@/components/brand/marks";
import { HoldPill } from "@/components/cards/dock/hold-pill";
import { AddressBlock, MoneySheetBody } from "@/components/money/money-sheet";
import { shortAddress } from "@/components/money/portal/deposit-addresses";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { IconTile, Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { CoreApiError } from "@/lib/core";
import { decideAction, NOT_REACHED, readAction } from "@/lib/data/actions";
import {
  placeName,
  WITHDRAW_NETWORKS,
  withdrawalDetails,
  type Withdrawal,
} from "@/lib/data/withdrawals";
import { formatUsd } from "@/lib/money";

import { PlaceMark } from "./place-mark";

// An Allow that went through: the withdrawal is on its way or already settled.
const SENT: ReadonlySet<ActionStatus> = new Set(["running", "done", "failed"]);

/** Why a withdrawal didn't go through, in the person's words. */
function refusal(error: unknown): string {
  return error instanceof CoreApiError && error.detail
    ? error.detail
    : "Couldn't reach Auni. Nothing was sent. Try again.";
}

/**
 * The confirm step every withdrawal passes, from Withdraw or from chat, as T3's dialog body and
 * its footer band: the route as a scene (the owner's wallet, the amount, whose place it lands in
 * with its network on the corner), the address whole with the parts people check in ink, what
 * moves on which network and when (and any fee) as marks in a row, a plain warning when it looks
 * like an address they used before, the question an exchange must answer yes to, and the proof
 * a new address takes, that the owner is at the computer. Sending is the hold every money card
 * takes (HoldPill): a press that fills for 500ms, then a release. What it sends is the action
 * core recorded; this only shows it.
 */
export function WithdrawReview({
  withdrawal,
  onSent,
  onBack,
  backLabel = "Back",
}: {
  readonly withdrawal: Withdrawal;
  readonly onSent: (action: Withdrawal["action"]) => void;
  readonly onBack: () => void;
  readonly backLabel?: string;
}) {
  const { action, review } = withdrawal;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // This browser has no proof to give that the owner is here: the way on is to pair it again.
  const [pairAgain, setPairAgain] = useState(false);
  const amount = formatUsd(action.amountUsd);
  const pinned = withdrawalDetails(action);
  const network =
    WITHDRAW_NETWORKS.find((entry) => entry.id === review.network)?.name ?? pinned.network;
  const takesProof = review.newAddress;
  const whose = placeName(review.destination);

  const send = async () => {
    setBusy(true);
    setError(null);
    setPairAgain(false);
    try {
      // A tap after one that went through comes back as the withdrawal now stands.
      const now = await decideAction(action.id, "allow");
      if (SENT.has(now.status)) onSent(now);
      else setError("This withdrawal is no longer waiting. Nothing new was sent.");
    } catch (caught) {
      // This browser has no proof to give that the owner is here: nothing was sent.
      if (mustPairAgain(caught)) return void setPairAgain(true);
      // A lost answer: the withdrawal itself says whether it went.
      const unsure = !(caught instanceof CoreApiError) || caught.status >= 500;
      const now = unsure ? await readAction(action.id).catch(() => null) : undefined;
      if (now && SENT.has(now.status)) onSent(now);
      else setError(unsure && now === null ? NOT_REACHED : refusal(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <MoneySheetBody>
        {/* The route, as a scene: from the owner's wallet, the amount, to where it lands. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-3">
          <span className="flex flex-col items-center gap-1.5 text-caption text-muted-foreground">
            <IconTile>
              <WalletMinimal />
            </IconTile>
            Your wallet
          </span>
          <span className="flex min-w-0 flex-col items-center gap-1 pb-[22px]">
            <span className="text-card-money text-ink tabular-nums">{amount}</span>
            <span aria-hidden className="flex w-full items-center text-icon-muted">
              <span className="h-px flex-1 bg-border" />
              <ArrowRight className="size-3.5" />
            </span>
          </span>
          <span className="flex flex-col items-center gap-1.5 text-caption whitespace-nowrap text-muted-foreground">
            <PlaceMark destination={review.destination} network={review.network} size={40} />
            {sentenceCase(whose ?? "this address")}
          </span>
        </div>

        <AddressBlock address={review.address} />

        {/* What moves, on which network, and when: marks in a row, every fact said. */}
        <ul className="flex flex-wrap items-center justify-center gap-x-4.5 gap-y-1.5 text-ui">
          <li className="flex items-center gap-1.5">
            <AssetLogo holding={{ logoUrl: USDC_LOGO }} size={16} />
            <span className="font-medium text-ink tabular-nums">
              {Number(action.amountUsd).toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC
            </span>
          </li>
          {network ? (
            <li className="flex items-center gap-1.5 text-ink">
              <NetworkMark
                network={{ key: review.network, logo: NETWORKS[review.network].logo }}
                size={16}
              />
              {network}
            </li>
          ) : null}
          {pinned.arrives ? (
            <li className="flex items-center gap-1.5 text-muted-foreground">
              <Clock aria-hidden className="size-3.5" />
              {pinned.lands
                ? `About ${pinned.lands}, ${pinned.arrives.toLowerCase()}`
                : pinned.arrives}
            </li>
          ) : null}
          {pinned.fee ? (
            <li className="text-muted-foreground tabular-nums">{pinned.fee} fee</li>
          ) : null}
          {pinned.solForFees ? (
            <li className="text-muted-foreground tabular-nums">{pinned.solForFees} for SOL fees</li>
          ) : null}
        </ul>

        {review.lookalike ? (
          <Note tone="loss" icon={<CircleAlert />}>
            This looks like {shortAddress(review.lookalike)}, an address you sent to before, but the
            middle is different. Scammers plant addresses like this. Check every character before
            you send.
          </Note>
        ) : review.destination ? (
          <Tip
            tip={`Money sent on a network ${review.destination === "exchange" ? "it" : "a wallet"} doesn't support can be lost`}
          >
            <p className="flex w-fit items-center gap-2 text-ui text-ink-soft">
              <TriangleAlert aria-hidden className="size-3.5 flex-none" />
              {review.destination === "exchange" ? "Your exchange takes" : "That wallet holds"} USDC
              on {network}?
              <span className="sr-only">
                {" "}
                Money sent on a network it doesn&apos;t support can be lost.
              </span>
            </p>
          </Tip>
        ) : null}

        {pairAgain ? (
          <PairAgain then="Then hold to withdraw again. Nothing was sent." />
        ) : takesProof ? (
          <Note icon={<KeyRound />}>
            <b className="font-medium">New address.</b> Auni checks it&apos;s you.
          </Note>
        ) : null}

        {error ? (
          <p role="alert" className="text-caption text-negative">
            {error}
          </p>
        ) : null}
      </MoneySheetBody>

      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onBack}>
          {backLabel}
        </Button>
        {/* Money out is one act everywhere in Auni: a press that fills, a release that sends. */}
        <HoldPill
          verb="withdraw"
          doing="Withdrawing"
          busy={busy}
          onSend={() => void send()}
        />
      </DialogFooter>
    </>
  );
}

const USDC_LOGO = "/brand/tokens/usdc.svg";

/** T3's quiet alert: an icon and a line, red only for what could lose money. */
function Note({
  tone = "neutral",
  icon,
  children,
}: {
  readonly tone?: "neutral" | "loss";
  readonly icon: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <p
      role={tone === "loss" ? "alert" : undefined}
      className={
        tone === "loss"
          ? "flex gap-2.5 rounded-card border border-destructive/32 bg-destructive-surface px-3.5 py-3 text-caption leading-[18px] text-negative [&>svg]:mt-px [&>svg]:size-4 [&>svg]:flex-none"
          : "flex items-center gap-2.5 rounded-card border border-border px-3.5 py-3 text-ui text-ink [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground"
      }
    >
      {icon}
      <span>{children}</span>
    </p>
  );
}

function sentenceCase(words: string): string {
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}
