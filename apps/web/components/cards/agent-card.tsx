import type { CardWire } from "@auni/shared";

import { AppCard } from "./app-card";
import { ArrivalCard } from "./arrival-card";
import type { AskAgentHandler } from "./ask-agent";
import { DepositCard } from "./deposit-card";
import { MoveReceipt } from "./dock/receipt-row";
import { FeedbackCard } from "./feedback-card";
import { SecretCard } from "./secret-card";
import { VenueEventCard } from "./venue-event-card";

/**
 * A card in the thread. A money move, a plan or an ask waits on the owner in the dock above the
 * composer, never here; once answered, its receipt row is here (dock/receipt-row.tsx). A secret
 * is typed into its own field where Auni asked for it.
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
    case "ask": {
      const { app, field } = card;
      if (card.ask !== "request_secret") return <MoveReceipt card={card} onAskAgent={onAskAgent} />;
      // A secret goes only into the private field it names; without one there's nothing to type in.
      return app && field ? <SecretCard card={{ ...card, app, field }} /> : null;
    }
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
