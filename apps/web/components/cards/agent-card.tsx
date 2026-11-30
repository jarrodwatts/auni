import type { CardWire } from "@auni/shared";

import { AppCard } from "./app-card";
import { ArrivalCard } from "./arrival-card";
import type { AskAgentHandler } from "./ask-agent";
import { DepositCard } from "./deposit-card";
import { MoveReceipt } from "./dock/receipt-row";
import { docksIn } from "./dock/sheet-model";
import { FeedbackCard } from "./feedback-card";
import { VenueEventCard } from "./venue-event-card";

/**
 * A card in the thread. Anything waiting on the owner (a money move, a plan, an ask, a secret to
 * type) is never here: it docks above the composer, and once answered its receipt row is here
 * (dock/receipt-row.tsx). Anything that only reports (money in, a venue's own act, an offer to
 * pass something on) is a quiet row here too.
 */
export function AgentCard({
  card,
  onAskAgent,
}: {
  readonly card: CardWire;
  /** Absent on surfaces with no composer; cards then offer no follow-up. */
  readonly onAskAgent?: AskAgentHandler;
}) {
  switch (card.kind) {
    case "action":
    case "action_plan":
      return <MoveReceipt card={card} onAskAgent={onAskAgent} />;
    case "ask":
      // A secret's card that names no field had nothing to type into, and never waited.
      return docksIn(card) ? <MoveReceipt card={card} onAskAgent={onAskAgent} /> : null;
    case "automation":
      // One line under the answer stands for every watch it set up (see WatchingLine).
      return null;
    case "app":
      return <AppCard card={card} />;
    case "arrival":
      return <ArrivalCard card={card} />;
    case "deposit":
      return <DepositCard card={card} />;
    case "feedback":
      return <FeedbackCard card={card} />;
    case "venue_event":
      return <VenueEventCard card={card} />;
    default:
      // Every kind is handled at compile time; a card from an older build draws nothing.
      void (card satisfies never);
      return null;
  }
}
