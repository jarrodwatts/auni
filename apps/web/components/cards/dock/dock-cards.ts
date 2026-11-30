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
