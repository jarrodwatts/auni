"use client";

import type { NetworkKey } from "@auni/shared";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { NetworkMark } from "./portal/network-mark";

/** A network as the select shows it: its mark and its name, and what it takes, if that's said. */
export interface PickedNetwork {
  readonly key: NetworkKey;
  readonly name: string;
  readonly logo: string;
  /** What to send on it, beside its name in the list: "USDC, USDT, MON". */
  readonly takes?: string;
}

/**
 * Which network money goes over, as one control: the picked network's mark and its name, which
 * opens the list of every network (the ones offered most first, then the rest under a line).
 * It's the one choice where a wrong pick costs money, so the pick is always named, and it stays
 * where it is whichever is picked.
 *
 *   pill    Add money's, centred over the code:         ( (M) Monad v )
 *   label   Withdraw's, leading what it can send:        (M) Monad v   $5,270  [Max]
 */
export function NetworkSelect({
  label,
  networks,
  more = [],
  value,
  onChange,
  look = "pill",
  className,
}: {
  /** What the choice is for, for a screen reader: "Network to send on". */
  readonly label: string;
  readonly networks: readonly PickedNetwork[];
  /** Networks offered less often, under a line. */
  readonly more?: readonly PickedNetwork[];
  readonly value: NetworkKey;
  readonly onChange: (key: NetworkKey) => void;
  readonly look?: "pill" | "label";
  readonly className?: string;
}) {
  const picked = [...networks, ...more].find(({ key }) => key === value) ?? networks[0];
  if (!picked) return null;
  const item = (network: PickedNetwork) => (
    <DropdownMenuItem key={network.key} onSelect={() => onChange(network.key)}>
      <NetworkMark network={network} size={20} />
      <span className="flex-1">{network.name}</span>
      {network.takes ? (
        <span className="text-caption text-ink-2 sm:text-caption">{network.takes}</span>
      ) : null}
      <Check aria-hidden className={cn("size-4 text-auni", network.key !== value && "invisible")} />
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: ${picked.name}`}
        data-networks={picked.key}
        className={cn(
          "auni-touch-target inline-flex max-w-full items-center rounded-full font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-standard focus-ring",
          look === "pill"
            ? "h-10 gap-2 bg-wash ps-1.5 pe-3 text-body hover:bg-ink/8 data-[state=open]:bg-ink/8 sm:h-9 sm:ps-1 sm:text-ui"
            : "h-8 gap-1.5 ps-1.5 pe-2 text-body hover:bg-ink/8 data-[state=open]:bg-ink/8 sm:h-7 sm:text-ui",
          className,
        )}
      >
        <span data-slot="network-stack" className="flex">
          <NetworkMark network={picked} size={look === "pill" ? 28 : 20} />
        </span>
        {picked.name}
        {/* Secondary ink, as a control's words are: at 45% it read as a decoration. */}
        <ChevronDown aria-hidden className="size-4 text-ink-2" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="min-w-60">
        {networks.map(item)}
        {more.length > 0 ? <DropdownMenuSeparator /> : null}
        {more.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A network as it stands alone where nothing else could be picked: its mark and its name. */
export function NetworkName({
  network,
  className,
}: {
  readonly network: PickedNetwork;
  readonly className?: string;
}) {
  return (
    <span
      data-networks={network.key}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 text-body font-medium text-ink sm:h-7 sm:text-ui",
        className,
      )}
    >
      <span data-slot="network-stack" className="flex">
        <NetworkMark network={network} size={20} />
      </span>
      {network.name}
    </span>
  );
}
