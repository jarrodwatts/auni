/** The coins Auni has art for, by symbol. */
const COINS: Readonly<Record<string, string>> = {
  USDC: "/brand/tokens/usdc.svg",
  MON: "/brand/tokens/mon.png",
  SOL: "/brand/tokens/sol.png",
  BTC: "/brand/tokens/btc.svg",
  POL: "/brand/tokens/pol.png",
  ETH: "/brand/chains/ethereum.svg",
};

/** A coin's logo by its symbol ("USDC"), where Auni has art for it. */
export function coinArt(symbol: string): string | null {
  return COINS[symbol.toUpperCase()] ?? null;
}

/**
 * Art Auni ships for what core may name without a picture of it, by that whole name: Tether
 * Gold, whose list's picture is on a host core may not reach, and Kintsu, which has no app, so
 * its card wears its site's icon only when Google has a crisp one. Only where there is no logo (a
 * logo core sends always wins), and never by a symbol, which any token can copy: these names are
 * the ones core reads off a token list by its address, or the app a card names, whose site's icon
 * it would show anyway.
 */
const NAMED: Readonly<Record<string, string>> = {
  "tether gold": "/brand/tokens/xaut0.png",
  "kintsu staked monad": "/brand/tokens/smon.png",
  kintsu: "/brand/protocols/kintsu.png",
};

/** The art for a thing core named but sent no logo for ("Tether Gold"), where Auni has some. */
export function namedArt(name: string | null | undefined): string | null {
  return name ? (NAMED[name.trim().toLowerCase()] ?? null) : null;
}
