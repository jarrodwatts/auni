"use client";

import type { ArrivalCardWire } from "@auni/shared";

import { useAppDialogs } from "@/components/app/app-dialogs";

import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Money that moved without Auni, as core leaves it in their chat: a quiet row in the thread, its
 * coin and network, what happened in core's words ("$750 arrived"), and what moved one tap away.
 * Money that left without Auni is worth a look: it says so, and offers the wallet, where what is
 * left can be withdrawn to an address the owner trusts.
 */
export function ArrivalCard({ card }: { readonly card: ArrivalCardWire }) {
  const { openSettings } = useAppDialogs();
  const out = card.direction === "out";
  return (
    <div data-direction={card.direction} data-testid="arrival">
      <QuietRow
        icon={out ? "alert" : "check"}
        mark={<EventMark coin={card.moved[0]?.symbol ?? null} network={card.network} />}
        title={card.title}
        act={out ? { label: "Wallet", onClick: () => openSettings("wallet") } : null}
        more={
          <div className="flex flex-col gap-1 text-caption text-pretty text-muted-foreground">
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
