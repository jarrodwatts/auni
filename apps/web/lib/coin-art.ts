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
