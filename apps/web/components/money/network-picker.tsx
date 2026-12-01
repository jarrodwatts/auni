"use client";

import type { NetworkKey } from "@auni/shared";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { NetworkMark } from "./portal/network-mark";

/** A network as the picker shows it: its mark and its name. */
export interface PickedNetwork {
  readonly key: NetworkKey;
  readonly name: string;
  readonly logo: string;
}

/**
 * A row of choices as Halo draws one: a wash track the width of its sheet, the chosen segment
 * raised out of it. `quiet` for one sitting on a wash stage already, whose track is the stage.
 */
export function Segments({
  label,
  quiet = false,
  className,
  children,
}: {
  /** What is being chosen, for a screen reader: "Network to send on". */
  readonly label: string;
  readonly quiet?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "flex w-full items-center gap-0.5 rounded-full p-1",
        !quiet && "bg-wash",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** One segment's look: the chosen one raised, the rest quiet until pointed at. */
export function segmentClass(on: boolean): string {
  return cn(
    "auni-touch-target inline-flex h-9 min-w-9 items-center justify-center gap-2 rounded-full text-body font-medium whitespace-nowrap transition-[background-color,color,box-shadow,flex-grow] duration-200 ease-settle focus-ring-inset sm:h-8 sm:min-w-8 sm:text-ui",
    on ? "bg-raised text-ink shadow-knob" : "text-ink-2 hover:bg-hover hover:text-ink",
  );
}

/**
 * Which network money goes over, as one row of the networks' own marks: the chosen one raised
 * with its name, the rest marks alone (named to a screen reader, and on a pointer's rest). It's
 * the one step where a wrong pick costs money, so the choice is always in view, and always one
 * row: `more` (networks offered less often) wait behind the row's last segment, a menu, and the
 * one picked from it takes that place, named.
 */
export function NetworkPicker({
  label,
  networks,
  more = [],
  value,
  onChange,
  quiet = false,
  className,
}: {
  /** What the group is for, for a screen reader: "Network to send on". */
  readonly label: string;
  readonly networks: readonly PickedNetwork[];
  readonly more?: readonly PickedNetwork[];
  readonly value: NetworkKey;
  readonly onChange: (key: NetworkKey) => void;
  readonly quiet?: boolean;
  readonly className?: string;
}) {
  const fromMore = more.find(({ key }) => key === value) ?? null;
  return (
    <Segments label={label} quiet={quiet} className={className}>
      {networks.map((network) => (
        <NetworkSegment
          key={network.key}
          network={network}
          on={network.key === value}
          onPick={() => onChange(network.key)}
        />
      ))}
      {more.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={fromMore ? `${fromMore.name}, or another network` : "More networks"}
            role={fromMore ? "radio" : undefined}
            aria-checked={fromMore ? true : undefined}
            data-networks={fromMore?.key}
            className={cn(
              segmentClass(fromMore !== null),
              fromMore ? "flex-[1_0_auto] ps-1 pe-3" : "flex-1",
            )}
          >
            {fromMore ? (
              <>
                <span data-slot="network-stack" className="flex">
                  <NetworkMark network={fromMore} size={24} />
                </span>
                {shortName(fromMore.name)}
              </>
            ) : (
              <span className="text-caption font-medium tabular-nums">+{more.length}</span>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {more.map((network) => (
              <DropdownMenuItem key={network.key} onSelect={() => onChange(network.key)}>
                <NetworkMark network={network} size={20} />
                <span className="flex-1">{network.name}</span>
                {network.key === value ? <Check aria-hidden className="text-ink" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </Segments>
  );
}

function NetworkSegment({
  network,
  on,
  onPick,
}: {
  readonly network: PickedNetwork;
  readonly on: boolean;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={network.name}
      title={on ? undefined : network.name}
      data-networks={network.key}
      onClick={onPick}
      className={cn(segmentClass(on), on ? "flex-[1_0_auto] ps-1 pe-3" : "flex-1")}
    >
      <span data-slot="network-stack" className="flex">
        <NetworkMark network={network} size={on ? 24 : 20} />
      </span>
      {on ? <span aria-hidden>{network.name}</span> : null}
    </button>
  );
}

/** A network's name short enough for one segment: "Robinhood Chain" is "Robinhood". */
function shortName(name: string): string {
  return name.replace(/ Chain$/u, "");
}
