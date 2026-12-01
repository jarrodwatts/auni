"use client";

import { NETWORKS, type ActionStatus } from "@auni/shared";
import { CircleAlert } from "lucide-react";
import { useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { OwnerInitial } from "@/components/brand/owner-initial";
import { HoldPill } from "@/components/cards/dock/hold-pill";
import { AddressBlock, MoneySheetBody } from "@/components/money/money-sheet";
import { CoinOnNetwork } from "@/components/money/portal/network-mark";
import { useMe } from "@/components/personalization/use-me";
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
 *         (S) -------(usdc)--------> (place)         from the owner, what goes, to where: one
 *                                                    path, the coin riding on it
 *                  USDC on Monad                     what the other side must take, named
 *    +------------------------------------------+
 *    |               New address                |   where it goes: whose, or that it's new,
 *    |       0x8ba1 f109 551b D432 8030         |   over the address whole, to check
 *    |         1264 5Ac1 36dd d64D BA72         |
 *    +------------------------------------------+   (and a lookalike's warning, when it is one)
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
  const { name } = useMe();
  const pinned = withdrawalDetails(action);
  const network =
    WITHDRAW_NETWORKS.find((entry) => entry.id === review.network)?.name ??
    pinned.network ??
    NETWORKS[review.network].name;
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

  // What moving it costs, where it costs anything: "$0.07 fee", "$1 for SOL fees".
  const costs = [
    pinned.fee && `${pinned.fee} fee`,
    pinned.solForFees && `${pinned.solForFees} for SOL fees`,
  ]
    .filter(Boolean)
    .join(", ");
  // The place: new above all, since that's what to check hardest; else whose it is, or an address.
  const place = review.newAddress ? "New address" : whose ? sentenceCase(whose) : "This address";

  return (
    <>
      <MoneySheetBody className="gap-5 pt-5">
        {/* The amount, then the route under it: from the owner (their initial, as everywhere in
            Auni) along one path to the place, the coin on its network riding it, named under
            itself. Money sent on a network the other side doesn't take is lost, so what it is
            shows in words at rest, beside the hold that sends it. */}
        <div className="flex flex-col items-center gap-4">
          <Money value={formatUsd(action.amountUsd)} className="text-money" />
          <div className="grid w-full max-w-80 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-y-2">
            <OwnerInitial name={name} className="size-11 text-body" />
            <span aria-hidden className="relative grid h-11 place-items-center text-ink-3">
              <span className="absolute inset-x-1.5 top-1/2 flex -translate-y-1/2 items-center">
                <span className="h-px flex-1 bg-current" />
                <svg viewBox="0 0 8 10" className="-ms-px h-2.5 w-2 fill-current">
                  <path d="M0 0 8 5 0 10Z" />
                </svg>
              </span>
              <CoinOnNetwork
                coin={USDC_LOGO}
                network={{ key: review.network, logo: NETWORKS[review.network].logo }}
                size={32}
              />
            </span>
            <PlaceMark destination={review.destination} size={44} />
            <p className="col-start-2 text-center text-ui font-medium whitespace-nowrap text-ink">
              USDC on {network}
              <span className="sr-only">
                . {networkQuestion(review.destination, "USDC", network)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1.5 rounded-stage bg-wash px-5 py-4 text-center">
          <span className="text-caption font-medium text-ink-2">{place}</span>
          <AddressBlock address={review.address} />
          {review.lookalike ? (
            <p role="alert" className="mt-2 text-body text-pretty text-danger sm:text-ui">
              <CircleAlert aria-hidden className="me-1.5 inline size-4 align-[-3px]" />
              This looks like {shortAddress(review.lookalike)}, an address you sent to before, but
              the middle is different. Check every character.
            </p>
          ) : null}
        </div>

        {costs ? (
          <p className="-mt-1 text-center text-body text-ink-2 tabular-nums sm:text-ui">{costs}</p>
        ) : null}

        {pairAgain ? <PairAgain then="Then hold to withdraw again. Nothing was sent." /> : null}

        {error ? (
          <p role="alert" className="text-center text-body text-danger sm:text-ui">
            {error}
          </p>
        ) : null}
      </MoneySheetBody>

      <DialogFooter>
        {/* Money out is one act everywhere in Auni: a press that fills, a release that sends. Its
            words are 16px at every width, as the board sets a hold and Review set them a step
            before (the pill itself sets 14 on a computer). */}
        <HoldPill
          verb="withdraw"
          doing="Withdrawing"
          busy={busy}
          onSend={() => void send()}
          className="[&_[data-pill]]:text-body"
        />
      </DialogFooter>
    </>
  );
}

function sentenceCase(words: string): string {
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}
