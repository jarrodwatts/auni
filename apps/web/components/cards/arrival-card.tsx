"use client";

import type { ArrivalCardWire } from "@auni/shared";

import { useAppDialogs } from "@/components/app/app-dialogs";

import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Money that moved without Auni, as core leaves it in their chat: a quiet row in the thread, its
 * coin and network, what happened, and what moved one tap away. Core's words lead with the
 * dollars ("$750 arrived"): money in says them as every receipt does, what happened then the
 * amount at its end ("Arrived", "$750").
 * Money that left without Auni is worth a look: it says so, and offers the wallet, where what is
 * left can be withdrawn to an address the owner trusts.
 */
export function ArrivalCard({ card }: { readonly card: ArrivalCardWire }) {
  const { openSettings } = useAppDialogs();
  const out = card.direction === "out";
  // Money in reads as every receipt does; money out keeps core's words, which say where it went.
  const usd = out ? null : arrivedUsd(card.title);
  const what = usd ? card.title.slice(usd.length).trim() : "";
  return (
    <div data-direction={card.direction} data-testid="arrival">
      <QuietRow
        mark={<EventMark coin={card.moved[0]?.symbol ?? null} network={card.network} />}
        title={usd && what ? `${what[0]!.toUpperCase()}${what.slice(1)}` : card.title}
        amount={usd && what ? usd : null}
        act={out ? { label: "Wallet", onClick: () => openSettings("wallet") } : null}
        more={
          <div className="flex flex-col gap-1 text-ui text-pretty text-ink-2">
            <p className="tabular-nums">{movedLine(card)}</p>
            {out ? (
              <p>
                If this was you, there&apos;s nothing to do. If it wasn&apos;t, withdraw what&apos;s
                left to an address you trust.
              </p>
            ) : null}
          </div>
        }
      />
    </div>
  );
}

/** "0.081 ETH on Base", or "40 USDC to 0x1a2b3c…9f8e on Base". */
export function movedLine(card: Pick<ArrivalCardWire, "moved" | "network">): string {
  const items = card.moved.map(
    ({ amount, symbol, to, network }) =>
      `${amount} ${symbol}${network ? ` on ${network}` : ""}${to ? ` to ${to}` : ""}`,
  );
  return (
    items.join(" and ") + (card.moved.some(({ network }) => network) ? "" : ` on ${card.network}`)
  );
}

/** The dollars core's words for an arrival lead with ("$12,000 arrived"), or null. */
function arrivedUsd(title: string): string | null {
  return /^\$\d[\d,]*(?:\.\d+)?(?=\s)/u.exec(title)?.[0] ?? null;
}
