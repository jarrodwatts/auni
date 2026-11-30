import { messageCards, type AuniUiMessage } from "@/lib/conversation";

import { docksIn } from "./sheet-model";
import type { DockCard } from "./money-dock";

/**
 * Every card in a chat that the dock could hold, in the order core made them: its money moves,
 * its plans and its asks with a tap, each once. A message still being written is left out until
 * its words are all there, so a card rises after Auni has said why.
 */
export function cardsToDock(
  messages: readonly AuniUiMessage[],
  writing: AuniUiMessage | null,
): DockCard[] {
  const seen = new Set<string>();
  return messages.flatMap((message) =>
    message === writing
      ? []
      : messageCards(message).filter((card): card is DockCard => {
          if (!docksIn(card) || seen.has(card.id)) return false;
          seen.add(card.id);
          return true;
        }),
  );
}

/**
 * The cards the dock works with: every card the chat gives it, in the order it first saw them,
 * and any it still `holds` (docked, playing its moment, or leaving) that the chat has stopped
 * giving. A message's cards are held back while its words are written (above), and Auni's next
 * answer can be written into the very message a docked card is in: a card the dock holds stays
 * its own until it has left, so it never vanishes mid-moment.
 */
export function dockCardsKept(
  known: ReadonlyMap<string, DockCard>,
  given: readonly DockCard[],
  holds: (id: string) => boolean,
): DockCard[] {
  const now = new Set(given.map((card) => card.id));
  return [...new Map([...known, ...given.map((card) => [card.id, card] as const)]).values()].filter(
    (card) => now.has(card.id) || holds(card.id),
  );
}

/**
 * What an allow comes to when core's answer was lost and the move is read again: sent once it
 * went forward (running, done, failed); gone, with nothing moved, once it was decided elsewhere,
 * replaced or taken back; else null, still waiting, so the allow never got there.
 */
export function allowCameTo(statuses: readonly string[]): "sent" | "gone" | null {
  if (statuses.some((status) => status === "running" || status === "done" || status === "failed"))
    return "sent";
  if (
    statuses.some(
      (status) => status === "cancelled" || status === "replaced" || status === "retracted",
    )
  )
    return "gone";
  return null;
}
