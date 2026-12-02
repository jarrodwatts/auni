"use client";

import { NETWORKS, type ActionStatus } from "@auni/shared";
import { CircleAlert } from "lucide-react";
import { useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { HoldPill } from "@/components/cards/dock/hold-pill";
import { AddressBlock, CoinCaption, MoneySheetBody } from "@/components/money/money-sheet";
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

import { NetworkQuestion } from "./network-question";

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
 * The confirm step every withdrawal passes: the amount, what it goes as, where, then the hold:
 *
 *                     $120
 *             (usdc) USDC on Monad                   what goes, and what the other side must
 *                                                    take, as every amount on these sheets is named
 *    +------------------------------------------+
 *    |               New address                |   where it goes: whose, or that it's new,
 *    |       0x8ba1 f109 551b D432 8030         |   over the address whole, to check
 *    |        1264 5Ac1 36dd d64D BA72          |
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
  // Moved between networks, less arrives than leaves: what lands, and when, as the bridge quoted
  // it, so the owner can tell the money leaving from the money arriving (codex on #34).
  const arrival = pinned.lands
    ? `About ${pinned.lands} arrives${pinned.arrives ? ` ${pinned.arrives.toLowerCase()}` : ""}`
    : null;
  // The place: new above all, since that's what to check hardest; else whose it is, or an address.
  const place = review.newAddress ? "New address" : whose ? sentenceCase(whose) : "This address";

  return (
    <>
      <MoneySheetBody className="gap-5 pt-5">
        {/* The amount and what it goes as, then where: whose the place is over the address
            whole. Money sent on a network the other side doesn't take is lost, so what it is
            shows in words at rest, beside the hold that sends it. */}
        <div className="flex flex-col items-center gap-1">
          {/* The figure typed a step before, at the size it was typed (64), carried forward. */}
          <Money value={formatUsd(action.amountUsd)} className="text-center text-money-hero" />
          <CoinCaption
            coin={USDC_LOGO}
            network={{ key: review.network, logo: NETWORKS[review.network].logo }}
          >
            <span>USDC on {network}</span>
          </CoinCaption>
        </div>

        <div className="flex flex-col items-center gap-1.5 rounded-stage bg-wash px-5 py-4 text-center">
          {/* What to check hardest before holding, so it reads before the address: a label's
              weight at a control's size, not a caption's. */}
          <span className="text-body font-medium text-ink-2 sm:text-ui">{place}</span>
          <AddressBlock address={review.address} />
          {review.lookalike ? (
            <p role="alert" className="mt-2 text-body text-pretty text-danger sm:text-ui">
              <CircleAlert aria-hidden className="me-1.5 inline size-4 align-[-3px]" />
              This looks like {shortAddress(review.lookalike)}, an address you sent to before, but
              the middle is different. Check every character.
            </p>
          ) : null}
        </div>

        {arrival || costs ? (
          <div className="-mt-1 flex flex-col items-center gap-0.5 text-center text-body text-ink-2 tabular-nums sm:text-ui">
            {arrival ? <p>{arrival}</p> : null}
            {costs ? <p>{costs}</p> : null}
          </div>
        ) : null}

        {/* Money sent on a network the other side doesn't take is lost for good, so the question
            stays in sight, by the hold that sends it (codex on #29 and #34). A lookalike's
            warning above already stops the owner. */}
        {review.lookalike ? null : (
          <NetworkQuestion
            className="mx-auto text-center text-body sm:text-ui"
            text={networkQuestion(review.destination, "USDC", network)}
          />
        )}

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
