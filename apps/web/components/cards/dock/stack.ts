/**
 * Several cards waiting in one chat (direction.md 3): one sheet, the newest in front, since it
 * answers the chat's last words. Each waiting behind it shows as a 20px edge in the wash that
 * says what it is at a glance (its marks and its money), each 4% smaller, two at most, and every
 * one is whole behind the front, so whatever reveals it shows its words.
 *
 *     ┌────────── (T) $90 ──────────┐   ← third: 40px above the front's top, 92%
 *    ┌─────────── (N) $250 ──────────┐  ← second: 20px above, 96%
 *   ┌──────────────────────────────────┐ ← the front: at rest, whole size
 *   │      Buy Coinbase and Nvidia     │
 *   │               $500               │
 */

/** How many waiting cards show behind the front. */
const BEHIND_SHOWN = 2;
/** How much of each shows above the one in front of it, in px. */
export const EDGE_PX = 20;
/** How much smaller each is than the one in front of it. */
export const STEP_SCALE = 0.04;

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
  readonly scale: number;
  /** Shown at all: the front and two behind it. */
  readonly shown: boolean;
}

/**
 * Where the card in `slot` sits, given its own resting height and the front's visible height,
 * both from the composer's top edge up: the front at 0, each behind it raised so its top edge
 * shows EDGE_PX above the one in front, scaled from its top centre.
 */
export function placeOf(slot: number, ownHeight: number, frontHeight: number): Place {
  if (slot === 0) return { y: 0, scale: 1, shown: true };
  return {
    y: ownHeight - frontHeight - EDGE_PX * slot,
    scale: 1 - STEP_SCALE * slot,
    shown: slot <= BEHIND_SHOWN,
  };
}

/** How much room the dock takes above the composer: the front, and an edge for each behind it. */
export function dockHeight(frontHeight: number, waitingBehind: number): number {
  return frontHeight + EDGE_PX * Math.min(BEHIND_SHOWN, waitingBehind);
}
