import type { ActionWire } from "@auni/shared";
import type { QueryClient, QueryKey } from "@tanstack/react-query";

import { messageCards, type AuniUiMessage } from "@/lib/conversation";
import type { LiveProposal } from "@/lib/data/proposals";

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

/**
 * A decline as the owner sees it: declined at once, ahead of core's answer, then core's answer in
 * its place. Core not told, it reads as it was, still waiting on the owner, so it comes back to
 * the dock: a read that fails too (still offline) would leave it reading declined when nothing
 * was, and no longer read again as a waiting card is. A read then settles one whose answer was
 * lost. Says whether core was told.
 */
export async function declineAhead(
  queryClient: QueryClient,
  queryKey: QueryKey,
  decline: () => Promise<unknown>,
): Promise<boolean> {
  const was = queryClient.getQueryData(queryKey);
  queryClient.setQueryData(queryKey, declined(was));
  try {
    queryClient.setQueryData(queryKey, await decline());
    return true;
  } catch {
    queryClient.setQueryData(queryKey, was);
    void queryClient.invalidateQueries({ queryKey });
    return false;
  }
}

/** A move or a plan as it reads once declined, ahead of core's own answer. */
function declined(was: unknown): unknown {
  if (!was || typeof was !== "object") return was;
  if ("legs" in was) {
    const proposal = was as LiveProposal;
    return {
      ...proposal,
      legs: proposal.legs.map((leg) =>
        leg.status === "awaiting_permission" ? { ...leg, status: "cancelled" } : leg,
      ),
    };
  }
  const action = was as ActionWire;
  return action.status === "awaiting_permission" ? { ...action, status: "cancelled" } : action;
}

/**
 * A failed move run again, as the runs the tap saw: core runs it again only as those, so a tap
 * from a screen behind runs nothing. Its answer lost, it is read again, as an allow is: more runs
 * than the tap saw means it went all the same, so it is on its way and never offered again.
 */
export async function sendRetry(
  queryClient: QueryClient,
  queryKey: QueryKey,
  runs: number,
  retry: (runs: number) => Promise<LiveProposal | ActionWire>,
  read: () => Promise<LiveProposal | ActionWire>,
): Promise<{ readonly went: true } | { readonly went: false; readonly caught: unknown }> {
  try {
    queryClient.setQueryData(queryKey, await retry(runs));
    return { went: true };
  } catch (caught) {
    const after = await read().catch(() => null);
    if (after) {
      queryClient.setQueryData(queryKey, after);
      if (("legs" in after ? after.runs : after.attempts) > runs) return { went: true };
    } else void queryClient.invalidateQueries({ queryKey });
    return { went: false, caught };
  }
}

/**
 * A plan's legs that have finished, by their moves, for each leg's logo to take its check or
 * cross. One the owner closed while it was held has neither: nothing confirmed how it ended.
 */
export function legsDone(
  live: LiveProposal | undefined,
): ReadonlyMap<string, "done" | "failed"> | undefined {
  if (!live) return undefined;
  return new Map(
    live.legs.flatMap((leg) =>
      !leg.closed && (leg.status === "done" || leg.status === "failed")
        ? [[leg.id, leg.status] as const]
        : [],
    ),
  );
}
