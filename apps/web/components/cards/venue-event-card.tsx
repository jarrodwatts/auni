import type { VenueEventCardWire } from "@auni/shared";

import { formatUsdcChange } from "@/lib/money";
import { dollarsToBaseUnits } from "@/lib/data/usdc";
import { cn } from "@/lib/utils";

import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Something a venue did to a position, as core leaves it in the thread it touched: a stop or a
 * limit order of Auni's filling, the venue acting by itself, or a market paying out. A quiet row
 * in the thread: what happened, what it locked in as a gain or a loss, and why one tap away. The
 * venue acting by itself (a liquidation, a trade made outside Auni) is worth a look.
 */
export function VenueEventCard({ card }: { readonly card: VenueEventCardWire }) {
  const pnl = card.pnlUsd ? dollarsToBaseUnits(card.pnlUsd) : null;
  return (
    <div data-outside={card.outside} data-testid="venue-event">
      <QuietRow
        icon={card.outside ? "alert" : "check"}
        mark={<EventMark logoUrl={card.logoUrl} />}
        title={card.title}
        amount={
          pnl !== null ? (
            <span className={cn(pnl < 0n ? "text-negative" : "text-positive")}>
              {formatUsdcChange(pnl)}
              <span className="sr-only">{pnl < 0n ? " realized loss" : " realized gain"}</span>
            </span>
          ) : null
        }
        more={<p className="text-caption text-pretty text-muted-foreground">{card.detail}</p>}
      />
    </div>
  );
}
