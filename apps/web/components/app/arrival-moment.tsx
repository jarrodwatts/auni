"use client";

import type { ArrivalCardWire } from "@auni/shared";

import { EventMark } from "@/components/cards/event-mark";
import { Money } from "@/components/ui/money";
import { messageCards, messageText, type AuniUiMessage } from "@/lib/conversation";

/**
 * Money that came in, when it is all a chat holds: the one arrival its only turn reports, with
 * no words of Auni's. Null for anything else, which the chat draws as its turns.
 */
export function loneArrival(turns: readonly AuniUiMessage[]): ArrivalCardWire | null {
  const [only, ...rest] = turns;
  if (!only || rest.length > 0 || only.role !== "assistant" || messageText(only)) return null;
  const cards = messageCards(only);
  const [card] = cards;
  return cards.length === 1 && card?.kind === "arrival" && card.direction === "in" ? card : null;
}

/** The dollars core's words for an arrival lead with ("$12,000 arrived"), or null. */
export function arrivedUsd(title: string): string | null {
  return /^\$\d[\d,]*(?:\.\d+)?(?=\s)/u.exec(title)?.[0] ?? null;
}

/**
 * Money that came in, as the done moment a chat that holds nothing else is: centred where the
 * chat's words would be, the coin it came as at 40px with the network it came on as its badge, as
 * every arrival row wears it, then what came in Halo money, the first thing the eye lands on,
 * then when, quietly. No mascot: it never stands on an amount. Its receipt row's details are
 * where the chat's other turns would be: a tap on Money.
 *
 *            (U)m
 *        +$12,000
 *          Oct 21
 */
export function ArrivalMoment({
  card,
  day,
}: {
  readonly card: ArrivalCardWire;
  /** The day it came, as the chat's day captions say it; null when that's today. */
  readonly day: string | null;
}) {
  const usd = arrivedUsd(card.title);
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-4 py-12 text-center"
      data-slot="arrival-moment"
      data-testid="arrival"
    >
      <EventMark coin={card.moved[0]?.symbol ?? null} network={card.network} size={40} on="paper" />
      <div className="flex flex-col items-center gap-1">
        {usd ? (
          <Money value={`+${usd}`} className="text-money" />
        ) : (
          <p className="text-title text-ink">{card.title}</p>
        )}
        <p className="text-ui text-ink-2">
          {usd ? (
            <>
              <span className="sr-only">Arrived on {card.network}, </span>
              {day ?? "Today"}
            </>
          ) : (
            `${card.network}${day ? `, ${day}` : ""}`
          )}
        </p>
      </div>
    </div>
  );
}
