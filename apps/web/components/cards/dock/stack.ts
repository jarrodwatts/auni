/**
 * Several cards waiting in one chat (direction.md 3): one sheet, the newest in front, since it
 * answers the chat's last words. Each waiting behind it shows as its edge: the top 44px of its own
 * sheet, a step narrower, standing out over the one in front, with one line on it that says what
 * it is (its marks, its verb and its money) and brings it forward on a tap; two at most. Its
 * sheet is whole behind the front, and only its line is drawn, so a queue of orders reads as
 * cards in line, never as part of the one in front.
 *
 *          .--------------------------------------.      <- third: 88px above the front's top
 *        .-|-----(N) Buy Nvidia  $250-------------|-.    <- second: 44px above, 95% wide
 *   .----------------------------------------------------. <- the front, at rest
 *   |               Buy Coinbase and Nvidia v             |
 *   |                        $500                         |
 */

/** How many waiting cards show behind the front. */
const BEHIND_SHOWN = 2;
/** How much of each waiting card stands out above the one in front of it: its edge, in px. */
export const EDGE_PX = 44;

/**
 * The stack's order, front first: the cards the owner brought forward (`brought`, the latest
 * first) while they wait, then the rest newest first (`present` is in the order core made them,
 * oldest first). Drawn from those alone, never from the order the cards' reads came back in, so
 * the front is the newest the owner didn't pass over, the one Needs you names, and the one made
 * before it comes forward once it is decided.
 */
export function stackOrder(brought: readonly string[], present: readonly string[]): string[] {
  const here = new Set(present);
  const front = brought.filter((id) => here.has(id));
  return [...front, ...present.filter((id) => !front.includes(id)).reverse()];
}

/**
 * The cards brought forward once `id` is: it comes to the front of the stack while the old front
 * drops back one slot, and every other keeps its place.
 */
export function bringForward(brought: readonly string[], id: string): string[] {
  return [id, ...brought.filter((other) => other !== id)];
}

/** Where a card sits in the stack, against the front's visible top. */
export interface Place {
  /** Lift, in px: negative raises it above where it would rest. */
  readonly y: number;
  /** Shown at all: the front and two lines over it. */
  readonly shown: boolean;
}

/**
 * Where the card in `slot` sits, given its own resting height and the front's visible height,
 * both from the composer's top edge up: the front at 0, each behind it raised so its top, where
 * its line is, stands EDGE_PX above the line (or the front) before it.
 */
export function placeOf(slot: number, ownHeight: number, frontHeight: number): Place {
  if (slot === 0) return { y: 0, shown: true };
  return { y: ownHeight - frontHeight - EDGE_PX * slot, shown: slot <= BEHIND_SHOWN };
}

/** How much room the dock takes above the composer: the front, and a line for each behind it. */
export function dockHeight(frontHeight: number, waitingBehind: number): number {
  return frontHeight + EDGE_PX * Math.min(BEHIND_SHOWN, waitingBehind);
}
