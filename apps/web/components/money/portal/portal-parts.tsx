"use client";

import "./portal.css";

import { QrCode } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { Auni } from "@/components/brand/auni";
import { useAuni, useAuniReporter } from "@/components/brand/director";
import { shortAddress } from "@/components/ui/address";
import { REDUCED_MOTION } from "@/lib/use-viewport";
import { cn } from "@/lib/utils";

import { networkNames, networksInBrief, type DepositAddress } from "./deposit-addresses";
import { NetworkMark } from "./network-mark";

// What Add money and the chat's deposit card share: the stage where Auni comes in as money lands,
// and the addresses as rows. Each sits inside an `.auni-portal`, whose data attributes set
// its states (portal.css).

/** A nod, as money for a card lands short: the amount still to come hops and squashes from its foot. */
export const NOD: Keyframe[] = [
  { transform: "none" },
  { offset: 0.3, transform: "translateY(-6px) scale(0.97, 1.04)" },
  { offset: 0.6, transform: "scale(1.04, 0.96)" },
  { transform: "none" },
];

/** The amount starts counting as Auni comes in. */
export const COUNT_DELAY_MS = 380;
export const COUNT_UP_MS = 900;

/** A small move, played on the element unless motion is reduced. */
export function play(element: HTMLElement | null, keyframes: Keyframe[], durationMs: number) {
  if (!element || window.matchMedia(REDUCED_MOTION).matches) return;
  element.animate(keyframes, { duration: durationMs, easing: "ease-in-out" });
}

/**
 * What takes the code's place when money lands: behind whatever is given (`children`: Add
 * money's code), out of sight until then. Money landing, the code fades and Auni comes in where
 * it was, at a moment's size, its face the director's: glad, the hop once, as the money really
 * arrived (that is done, not a gain), then here. It sits over the amount, never on it.
 */
export function PortalHero({
  children,
  className,
  landed = false,
}: {
  readonly children?: ReactNode;
  readonly className?: string;
  /** The money is in: Auni is here. */
  readonly landed?: boolean;
}) {
  return (
    <div className={cn("auni-portal-stage", className)}>
      {children}
      <div className="auni-portal-hero">
        {landed ? (
          <span className="auni-portal-pos">
            <LandedAuni />
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** How long Auni takes to come in where the code was, before its face says the money is in. */
const AUNI_IN_MS = 350;

const LANDED = { kind: "move", moment: "landed" } as const;

/**
 * Auni as its place's director has it (Add money's own scope): once it has come in, the money
 * having really landed, glad, the hop once, then content while the sheet says so. Taken back as
 * it goes.
 */
function LandedAuni() {
  const report = useAuniReporter();
  useEffect(() => {
    const timer = window.setTimeout(() => report(LANDED), AUNI_IN_MS);
    return () => window.clearTimeout(timer);
  }, [report]);
  return <Auni size={72} {...useAuni()} />;
}

/** How many of an address's networks its row shows as marks, overlapping, the first in front. */
const STACKED = 2;

/**
 * Which networks an address is for, at a glance: their marks overlapping like a hand of cards,
 * the first (Auni's own Monad, for the EVM address) in front; the line beside names them.
 */
function NetworkStack({ networks }: { readonly networks: DepositAddress["networks"] }) {
  const shown = networks.slice(0, STACKED);
  return (
    <span aria-hidden className="flex items-center" data-slot="network-stack">
      {shown.map((network, index) => (
        <NetworkMark
          key={network.key}
          network={network}
          size={26}
          className={cn("relative ring-2 ring-wash", index > 0 && "-ml-2.5")}
          style={{ zIndex: shown.length - index }}
        />
      ))}
    </span>
  );
}

/** The card the address rows sit on, a hairline between each. */
// The rows share their columns, so every address starts at one edge, after the widest stack.
export const addressRowsClass =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] divide-y divide-hairline overflow-hidden rounded-stage bg-wash text-left border border-hairline";

/** The height and shape of a row's buttons: its code's and Copy. */
const chipClass =
  "grid h-9 flex-none place-items-center rounded-full outline-none transition-colors duration-200 focus-visible:ring-[3px] focus-visible:ring-auni/35";

/**
 * One address: its networks' marks and names, its ends, then its code's button and Copy side by
 * side, Copy in the accent since it's what most people do. Its networks also light on the orbit
 * above while the row is pointed at, focused or copied. With its code open, the code's button fills and the
 * row takes a faint tint.
 */
export function AddressRow({
  blocked,
  brief,
  copied,
  entry,
  on = false,
  onCopy,
  onPoint,
  onToggleQr,
}: {
  /** The browser refused to copy, so the whole address shows, to be selected by hand. */
  readonly blocked: boolean;
  /** The line under the address, its networks by default; null for none, where they're named above. */
  readonly brief?: string | null;
  readonly copied: boolean;
  readonly entry: DepositAddress;
  readonly on?: boolean;
  readonly onCopy: () => void;
  /** The row taken in hand (pointed at by a mouse, or focused), or let go of. */
  readonly onPoint?: (inHand: boolean) => void;
  /** Absent where no code is shown, which leaves the row its Copy button alone. */
  readonly onToggleQr?: () => void;
}) {
  const names = networkNames(entry.networks);
  return (
    <div
      className="col-span-full grid min-h-[60px] grid-cols-subgrid items-center gap-x-3 py-2.5 pr-3 pl-4 transition-colors duration-250 data-on:bg-auni/[0.04]"
      data-on={on ? "" : undefined}
      data-networks={entry.networks.map(({ key }) => key).join(" ")}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onPoint?.(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") onPoint?.(false);
      }}
      onFocus={() => onPoint?.(true)}
      onBlur={() => onPoint?.(false)}
    >
      <NetworkStack networks={entry.networks} />
      <span className="min-w-0">
        <span
          className={cn(
            "block text-ui leading-5 font-semibold whitespace-nowrap text-ink tabular-nums",
            blocked && "font-mono text-caption break-all whitespace-normal select-all",
          )}
        >
          {blocked ? entry.address : shortAddress(entry.address)}
        </span>
        {brief === null ? null : (
          <span className="block truncate text-caption leading-[18px] text-ink-2">
            {brief ?? networksInBrief(entry.networks)}
          </span>
        )}
      </span>
      <span className="flex items-center gap-2">
        {onToggleQr ? (
          <button
            type="button"
            aria-label={`QR code for your ${names} address`}
            aria-pressed={on}
            onClick={onToggleQr}
            className={cn(
              chipClass,
              "w-9 bg-ink/[0.05] text-ink-2 hover:bg-auni/[0.1] hover:text-auni aria-pressed:bg-auni aria-pressed:text-paper",
            )}
          >
            <QrCode aria-hidden className="size-[17px]" />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={`Copy your ${names} address`}
          onClick={onCopy}
          className={cn(
            chipClass,
            "px-3.5 text-ui font-semibold",
            copied ? "bg-ink/[0.05] text-ink" : "bg-ink/[0.05] text-ink hover:bg-ink/[0.08]",
          )}
        >
          {/* Both words share one cell, so the button never changes width. */}
          <span className={cn("[grid-area:1/1]", copied && "invisible")}>Copy</span>
          <span className={cn("[grid-area:1/1]", !copied && "invisible")}>Copied</span>
        </button>
      </span>
    </div>
  );
}

/** A row's shape while its address is on its way. */
export function RowSkeleton() {
  return (
    <div
      aria-hidden
      className="col-span-full grid h-[60px] grid-cols-subgrid items-center gap-x-3 pr-3 pl-4"
    >
      <span className="auni-loading-sheen size-[26px] rounded-full" />
      <span>
        <span className="auni-loading-sheen block h-3 w-28 rounded-full" />
      </span>
      <span className="flex items-center gap-2">
        <span className="auni-loading-sheen size-9 rounded-full" />
        <span className="auni-loading-sheen h-9 w-[68px] rounded-full" />
      </span>
    </div>
  );
}
