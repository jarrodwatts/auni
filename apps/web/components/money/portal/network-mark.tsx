import Image from "next/image";
import type { CSSProperties } from "react";

import type { DepositNetwork } from "@/lib/data/portfolio";
import { cn } from "@/lib/utils";

/**
 * How a network's mark sits on its disc, and how much of the disc it fills: Solana's and
 * Ethereum's on ink, and the rest on white, so marks tucked together are all discs.
 */
const MARK_DISC = "bg-plate ring-1 ring-hairline ring-inset";
const MARKS: Readonly<
  Partial<Record<DepositNetwork["key"], { readonly disc: string; readonly fill: number }>>
> = {
  solana: { disc: "bg-plate-ink", fill: 0.58 },
  // Ethereum's own mark is a pale diamond in pastels, which on a white disc read as a mark
  // switched off beside the others' full colour (2026-12-02 council): on ink, as its brand sets
  // it, a filled disc as theirs are, with the line a dark tile wears in the dark.
  ethereum: { disc: "bg-plate-ink ring-1 ring-mark-line ring-inset", fill: 0.8 },
  // Marks that are a whole disc of their own (Base's is its round network mark, never its plain
  // square, which reads as a picture that failed to load; Polygon's purple tile, cut round, is its
  // disc). BNB Chain's disc is near-black, so in the dark it takes the line a mark wears there,
  // as every dark tile does, or its edge is lost.
  robinhood: { disc: "", fill: 1 },
  base: { disc: "", fill: 1 },
  polygon: { disc: "", fill: 1 },
  bnb: { disc: "ring-1 ring-mark-line ring-inset", fill: 1 },
};
const MARK = { disc: MARK_DISC, fill: 0.68 };

/**
 * A coin on a network, as one mark: the coin's logo, with its network's mark as a small badge on
 * its corner ("USDC on Base"), so the network never stands for the coin.
 */
export function CoinOnNetwork({
  coin,
  network,
  size,
  className,
}: {
  /** The coin's logo. */
  readonly coin: string;
  readonly network: Pick<DepositNetwork, "key" | "logo">;
  readonly size: number;
  readonly className?: string;
}) {
  const badge = Math.round(size * 0.5);
  return (
    <span className={cn("relative flex-none", className)} style={{ width: size, height: size }}>
      <Image alt="" height={size} src={coin} width={size} className="rounded-full" />
      <NetworkMark
        className="absolute -right-1 -bottom-1 ring-2 ring-sheet"
        network={network}
        size={badge}
      />
    </span>
  );
}

/**
 * A network's mark. As a `coin`, every network wears one plain white disc, its own mark
 * set into it the same share (a mark that is a disc or tile of its own cut round, Solana's and
 * Ethereum's on their ink), so a row or grid of them reads as one set.
 */
export function NetworkMark({
  className,
  network,
  size,
  style,
  coin = false,
}: {
  readonly className?: string;
  readonly network: Pick<DepositNetwork, "key" | "logo">;
  readonly size: number;
  readonly style?: CSSProperties;
  readonly coin?: boolean;
}) {
  const { disc, fill } = MARKS[network.key] ?? MARK;
  if (coin) {
    const set = Math.round(size * MARK.fill);
    const inked = disc.includes("bg-plate-ink");
    return (
      <span
        className={cn("grid flex-none place-items-center rounded-full bg-plate", className)}
        style={{ ...style, width: size, height: size }}
      >
        {inked ? (
          <span
            className={cn("grid place-items-center rounded-full", disc)}
            style={{ width: set, height: set }}
          >
            <Image
              alt=""
              height={Math.round(set * fill)}
              src={network.logo}
              width={Math.round(set * fill)}
            />
          </span>
        ) : (
          <Image
            alt=""
            height={set}
            src={network.logo}
            width={set}
            className={fill === 1 ? "rounded-full" : undefined}
          />
        )}
      </span>
    );
  }
  const drawn = Math.round(size * fill);
  return (
    <span
      className={cn(
        "grid flex-none place-items-center overflow-hidden rounded-full",
        disc,
        className,
      )}
      style={{ ...style, width: size, height: size }}
    >
      <Image alt="" height={drawn} src={network.logo} width={drawn} />
    </span>
  );
}
