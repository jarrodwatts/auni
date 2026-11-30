"use client";

import type { NetworkKey } from "@auni/shared";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { NetworkMark } from "./portal/network-mark";

/** A network as the picker shows it: its mark and its name. */
export interface PickedNetwork {
  readonly key: NetworkKey;
  readonly name: string;
  readonly logo: string;
}

/**
 * Which network money goes over, as T3's toggle buttons with each network's own mark: the one step where a
 * wrong pick costs money, so the choice is always in view. `more` are networks offered behind a
 * "more" chip, shown once it's pressed or one of them is picked.
 */
export function NetworkPicker({
  label,
  networks,
  more = [],
  value,
  onChange,
  className,
}: {
  /** What the group is for, for a screen reader: "Network to send on". */
  readonly label: string;
  readonly networks: readonly PickedNetwork[];
  readonly more?: readonly PickedNetwork[];
  readonly value: NetworkKey;
  readonly onChange: (key: NetworkKey) => void;
  readonly className?: string;
}) {
  const [opened, setOpened] = useState(false);
  const showMore = opened || more.some(({ key }) => key === value);
  const shown = showMore ? [...networks, ...more] : networks;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      {shown.map((network) => {
        const on = network.key === value;
        return (
          <button
            key={network.key}
            type="button"
            role="radio"
            aria-checked={on}
            data-networks={network.key}
            onClick={() => onChange(network.key)}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 ps-1.5 pe-2",
              // T3's pressed toggle: a filled segment and a firmer edge, never a blue one.
              on && "border-field-edge bg-input/64 hover:bg-input/64",
            )}
          >
            <span data-slot="network-stack" className="flex">
              <NetworkMark network={network} size={16} />
            </span>
            {network.name}
          </button>
        );
      })}
      {more.length > 0 && !showMore ? (
        <button
          type="button"
          onClick={() => setOpened(true)}
          className="rounded-compact px-1.5 text-ui font-medium text-muted-foreground transition-colors duration-150 focus-ring hover:text-foreground"
        >
          {more.length} more
        </button>
      ) : null}
    </div>
  );
}
