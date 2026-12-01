import type { ActivityItemWire } from "@auni/shared";

import type { Take } from "@/lib/data/takes";
import type { Holding } from "@/lib/data/views";

/** The most a crumb is worth, in USDC base units ($25), however much money there is. */
const DUST_MOST = 25_000_000n;

/**
 * Holdings no take holds, split into the ones worth a row and the crumbs: anything under both 1%
 * of all the money and $25, which a gas coin or the dust a sale leaves usually is, folds into one
 * quiet row. On a large account 1% is real money ($950 of $95,000), so it keeps its own row.
 */
export function splitDust(
  holdings: readonly Holding[],
  totalBaseUnits: bigint,
): { readonly shown: readonly Holding[]; readonly dust: readonly Holding[] } {
  const small = (holding: Holding) => {
    const value = BigInt(holding.value.baseUnits);
    return value * 100n < totalBaseUnits && value < DUST_MOST;
  };
  return {
    shown: holdings.filter((holding) => !small(holding)),
    dust: holdings.filter(small),
  };
}

/**
 * What Money opens on: the first-use prompt only for an owner with nothing and no past (no
 * balance and not one move), never for one who withdrew it all, whose receipts stay in Recent;
 * a wait while the moves are still loading. Moves that couldn't be read (null) can't say there
 * are none, so the page shows, with Recent saying it couldn't load them.
 */
export function moneyView(
  empty: boolean,
  moves: readonly ActivityItemWire[] | null | undefined,
): "first-use" | "overview" | "waiting" {
  if (!empty || moves === null) return "overview";
  if (moves === undefined) return "waiting";
  return moves.length === 0 ? "first-use" : "overview";
}

/**
 * What each take is called on Money, by thread: whichever is shorter of its title and, for a take
 * of one holding, that holding's name ("BTC 3x long" for "I want to go long bitcoin", "Tether
 * Gold" for "Buy $30 of gold"), its title on a tie. A take of several things keeps its title, the
 * idea that ties them. A title is often the owner's first message, cut near 48 characters; a
 * holding's name says what and where in a few words. Two takes that would read the same keep
 * their titles, so no row reads as another's double. `sub` is what a take named by its title
 * holds, for under its name: where its one holding is.
 */
export function takeNames(
  takes: readonly Pick<Take, "threadId" | "title" | "holdings">[],
): ReadonlyMap<string, { readonly name: string; readonly sub: string | null }> {
  const onlyOf = ({ holdings: [only, second] }: (typeof takes)[number]) =>
    only && !second ? only : null;
  const shorter = takes.map((take) => {
    const only = onlyOf(take);
    return only && only.name.length < take.title.length ? only.name : take.title;
  });
  const twice = (name: string) => shorter.indexOf(name) !== shorter.lastIndexOf(name);
  return new Map(
    takes.map((take, index) => {
      const name = twice(shorter[index]!) ? take.title : shorter[index]!;
      const only = onlyOf(take);
      return [take.threadId, { name, sub: only && only.name !== name ? only.name : null }];
    }),
  );
}

/**
 * Whether words say the same dollars as `usd`: "30 USDC" and "$30" for a $30 buy, "4,000 USDC" in
 * savings worth $4,000. A view says a figure once.
 */
export function sameFigure(text: string, usd: number): boolean {
  const figure = /\d[\d,]*(?:\.\d+)?/u.exec(text)?.[0];
  return figure !== undefined && Math.abs(Number(figure.replaceAll(",", "")) - usd) < 0.005;
}
