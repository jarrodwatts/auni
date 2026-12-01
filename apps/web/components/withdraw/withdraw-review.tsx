"use client";

import { NETWORKS, type ActionStatus } from "@auni/shared";
import { CircleAlert, Clock, WalletMinimal } from "lucide-react";
import { useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { HoldPill } from "@/components/cards/dock/hold-pill";
import { AddressBlock, MoneySheetBody } from "@/components/money/money-sheet";
import { CoinOnNetwork } from "@/components/money/portal/network-mark";
import { IconTile } from "@/components/page/page";
import { shortAddress } from "@/components/ui/address";
import { DialogFooter } from "@/components/ui/dialog";
import { Money } from "@/components/ui/money";
import { CoreApiError } from "@/lib/core";
import { decideAction, NOT_REACHED, readAction } from "@/lib/data/actions";
import {
  networkQuestion,
  placeName,
  WITHDRAW_NETWORKS,
  withdrawalDetails,
  type Withdrawal,
} from "@/lib/data/withdrawals";
import { formatUsd } from "@/lib/money";

import { PlaceMark } from "./place-mark";

// An Allow that went through: the withdrawal is on its way or already settled.
const SENT: ReadonlySet<ActionStatus> = new Set(["running", "done", "failed"]);

const USDC_LOGO = "/brand/tokens/usdc.svg";

/** Why a withdrawal didn't go through, in the person's words. */
function refusal(error: unknown): string {
  return error instanceof CoreApiError && error.detail
    ? error.detail
    : "Couldn't reach Auni. Nothing was sent. Try again.";
}

/**
 * The confirm step every withdrawal passes, as a scene and one card, then the hold:
 *
 *                     $120
 *     (wallet)  ----------------->  (exchange, Monad on its corner)
 *     Your wallet                   Your exchange
 *    +------------------------------------------+
 *    |       0x8ba1 f109 551b D432 8030         |   where it goes, whole, to check
 *    |       1264 5Ac1 36dd d64D BA72           |
 *    |  ------------------------------------    |
 *    |  (usdc) Your exchange takes USDC on      |   the question the other side must
 *    |         Monad? If not, it's lost.        |   answer yes to (or a lookalike's warning)
 *    +------------------------------------------+
 *              (clock) In seconds
 *    [            Hold to withdraw             ]
 *
 * Sending is the hold every money card takes (HoldPill): a press that fills for 500ms, then a
 * release. A new address takes proof the owner is at the computer, which core asks for as it's
 * sent; a browser with none to give is shown how to pair again. What it sends is the action core
 * recorded; this only shows it.
 */
export function WithdrawReview({
  withdrawal,
  onSent,
}: {
  readonly withdrawal: Withdrawal;
  readonly onSent: (action: Withdrawal["action"]) => void;
}) {
  const { action, review } = withdrawal;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // This browser has no proof to give that the owner is here: the way on is to pair it again.
  const [pairAgain, setPairAgain] = useState(false);
  const pinned = withdrawalDetails(action);
  const network =
    WITHDRAW_NETWORKS.find((entry) => entry.id === review.network)?.name ?? pinned.network;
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

  // When it lands, and what moving it costs: "In seconds", "About $19.93 in 2 minutes", "$0.07 fee".
  const when = pinned.arrives
    ? pinned.lands
      ? `About ${pinned.lands}, ${pinned.arrives.toLowerCase()}`
      : pinned.arrives
    : null;
  const costs = [
    pinned.fee && `${pinned.fee} fee`,
    pinned.solForFees && `${pinned.solForFees} for SOL fees`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <MoneySheetBody className="gap-5 pt-6">
        {/* The amount, then the route as a scene: from the owner's wallet to where it lands. */}
        <div className="flex flex-col items-center gap-4">
          <Money value={formatUsd(action.amountUsd)} className="text-money" />
          <div className="grid w-full grid-cols-[6rem_minmax(0,1fr)_6rem] items-start">
            <span className="flex flex-col items-center gap-2 text-caption whitespace-nowrap text-ink-2">
              <IconTile className="size-11 [&>svg]:size-5">
                <WalletMinimal />
              </IconTile>
              Your wallet
            </span>
            <span aria-hidden className="flex h-11 items-center text-ink-3">
              <span className="h-px flex-1 bg-current" />
              <svg viewBox="0 0 8 10" className="-ms-px h-2.5 w-2 fill-current">
                <path d="M0 0 8 5 0 10Z" />
              </svg>
            </span>
            <span className="flex flex-col items-center gap-2 text-caption whitespace-nowrap text-ink-2">
              <PlaceMark destination={review.destination} network={review.network} size={44} />
              {sentenceCase(whose ?? "this address")}
            </span>
          </div>
        </div>

        <div className="flex flex-col rounded-stage bg-wash">
          <div className="flex flex-col items-center gap-1.5 px-5 pt-4 pb-4">
            {review.newAddress ? (
              <span className="text-caption font-medium text-ink-2">New address</span>
            ) : null}
            <AddressBlock address={review.address} />
          </div>
          <div className="mx-5 h-px bg-hairline" />
          {review.lookalike ? (
            <p
              role="alert"
              className="flex items-start gap-3 px-5 py-3.5 text-body text-danger sm:text-ui"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4.5 flex-none sm:size-4" />
              <span>
                This looks like {shortAddress(review.lookalike)}, an address you sent to before, but
                the middle is different. Check every character.
              </span>
            </p>
          ) : network ? (
            // Money sent on a network the other side doesn't take is lost: asked as a send's
            // sheet in the chat asks it, in words at rest beside the hold that sends it.
            <p className="flex items-center gap-3 px-5 py-3.5 text-body text-ink sm:text-ui">
              <CoinOnNetwork
                coin={USDC_LOGO}
                network={{ key: review.network, logo: NETWORKS[review.network].logo }}
                size={28}
              />
              <span className="text-pretty">
                {networkQuestion(review.destination, "USDC", network)}
              </span>
            </p>
          ) : null}
        </div>

        {when || costs ? (
          <p className="-mt-1 flex items-center justify-center gap-4 text-body text-ink-2 sm:text-ui">
            {when ? (
              <span className="flex items-center gap-1.5">
                <Clock aria-hidden className="size-4 sm:size-3.5" />
                {when}
              </span>
            ) : null}
            {costs ? <span className="tabular-nums">{costs}</span> : null}
          </p>
        ) : null}

        {pairAgain ? <PairAgain then="Then hold to withdraw again. Nothing was sent." /> : null}

        {error ? (
          <p role="alert" className="text-center text-body text-danger sm:text-ui">
            {error}
          </p>
        ) : null}
      </MoneySheetBody>

      <DialogFooter>
        {/* Money out is one act everywhere in Auni: a press that fills, a release that sends. */}
        <HoldPill verb="withdraw" doing="Withdrawing" busy={busy} onSend={() => void send()} />
      </DialogFooter>
    </>
  );
}

function sentenceCase(words: string): string {
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}
