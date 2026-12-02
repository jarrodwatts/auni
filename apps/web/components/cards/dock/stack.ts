/**
 * Several cards waiting in one chat (direction.md 3): one sheet, the newest in front, since it
 * answers the chat's last words. Each waiting behind it shows as a row of its own over it: a
 * whole wash row, the box's width, 8px clear of the card under it, so it reads as a move of its
 * own still to decide, never a tab of the sheet in front. It says its marks, what it does and its
 * money, and the whole row brings it forward; two at most. Its sheet is whole behind the front,
 * and only its row is drawn, so the card in front stands whole and alone.
 *
 *   ( (C) Buy Coinbase                                 $400 )   <- second
 *   ( (N) Buy Nvidia                                   $250 )   <- first, 8px over the front
 *   .--------------------------------------------------------.
 *   |                Buy Coinbase and Nvidia v                 |   <- the front, at rest
 *   |                          $500                            |
 */

/** How many waiting cards show behind the front. */
const BEHIND_SHOWN = 2;
/** A waiting card's row: 44px, to tap. */
export const ROW_PX = 44;
/** How much room each waiting card takes over the one in front of it, in px: its row, and 8 clear. */
export const EDGE_PX = ROW_PX + 8;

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
