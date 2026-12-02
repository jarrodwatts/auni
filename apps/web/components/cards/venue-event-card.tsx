import type { VenueEventCardWire } from "@auni/shared";

import { formatUsdcChange } from "@/lib/money";
import { dollarsToBaseUnits } from "@/lib/data/usdc";

import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Something a venue did to a position, as core leaves it in the thread it touched: a stop or a
 * limit order of Auni's filling, the venue acting by itself, or a market paying out. A quiet row
 * in the thread, as Money's Recent lists it: what happened, nothing at its end (it records what
 * it locked in, not money it moved, and a receipt's column is only ever money moved), and what it
 * locked in under its words, its sign saying gain or loss (2026-12-03 council: "−$76.51" stood in
 * the column where another close's "$529.40" was money back). In words and why, one tap away.
 * The venue acting by itself (a liquidation, a trade made outside Auni) is worth a look.
 *
 *   (E)  Closed ETH short
 *        −$76.51
 */
export function VenueEventCard({ card }: { readonly card: VenueEventCardWire }) {
  const pnl = card.pnlUsd ? dollarsToBaseUnits(card.pnlUsd) : null;
  return (
    <div data-outside={card.outside} data-testid="venue-event">
      <QuietRow
        mark={<EventMark logoUrl={card.logoUrl} />}
        title={card.title}
        status={
          pnl !== null ? (
            <span className="tabular-nums">
              {formatUsdcChange(pnl)}
              <span className="sr-only">{pnl < 0n ? " realized loss" : " realized gain"}</span>
            </span>
          ) : null
        }
        more={
          <div className="flex flex-col text-ui text-pretty text-ink-2">
            {pnl !== null ? (
              <p className="text-ink">{pnl < 0n ? "Loss locked in" : "Gain locked in"}</p>
            ) : null}
            <p>{card.detail}</p>
          </div>
        }
      />
    </div>
  );
}
