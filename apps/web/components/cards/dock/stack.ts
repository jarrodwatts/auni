/**
 * Several cards waiting in one chat (direction.md 3): one sheet, oldest in front, in core's
 * creation order. Each waiting behind it shows as a 6px edge, each 4% smaller, two at most, and
 * every one is whole behind the front, so whatever reveals it shows its words.
 *
 *     ┌──────────────────────┐   ← third: 12px above the front's top, 92%
 *    ┌────────────────────────┐  ← second: 6px above, 96%
 *   ┌──────────────────────────┐ ← the front: at rest, whole size
 *   │        Buy Nvidia        │
 *   │          $1,500          │
 */

/** How many waiting cards show behind the front. */
const BEHIND_SHOWN = 2;
/** How much of each shows above the one in front of it, in px. */
export const EDGE_PX = 6;
/** How much smaller each is than the one in front of it. */
export const STEP_SCALE = 0.04;

/**
 * The stack's order, front first: what it was, for the cards still in it, then any new ones in
 * the order core made them. A card the owner brought forward stays in front while it waits; one
 * that's gone lets the next come forward.
 */
export function restack(previous: readonly string[], present: readonly string[]): string[] {
  const here = new Set(present);
  const kept = previous.filter((id) => here.has(id));
  const known = new Set(kept);
  return [...kept, ...present.filter((id) => !known.has(id))];
}

/**
 * Brings a waiting card to the front: it comes forward while the old front drops back one slot,
 * and every other keeps its place.
 */
export function bringForward(order: readonly string[], id: string): string[] {
  const at = order.indexOf(id);
  if (at <= 0) return [...order];
  const [front, ...rest] = order;
  const others = rest.filter((other) => other !== id);
  return front === undefined ? [...order] : [id, front, ...others];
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
