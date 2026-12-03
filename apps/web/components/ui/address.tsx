"use client";

import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/** A whole wallet address, as Auni shows one: an EVM address, or a Solana one. */
const WHOLE = /^(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/u;

/** Whether `value` is one whole address, which is drawn to be checked (`Address`). */
export function isAddress(value: string): boolean {
  return WHOLE.test(value);
}

/**
 * An address in groups of four, as people read one out to check it: `0x` rides with the first
 * group. "0x8ba1f109551b..." is ["0x8ba1", "f109", "551b", ...]; a Solana address groups the same.
 */
export function addressGroups(address: string): readonly string[] {
  const hex = address.startsWith("0x");
  const groups = (hex ? address.slice(2) : address).match(/.{1,4}/gu) ?? [];
  return hex && groups.length > 0 ? [`0x${groups[0]}`, ...groups.slice(1)] : groups;
}

/**
 * An address's short form, for a row in a list only, where it names a place the owner knows:
 * its first group and its last four, "0x8ba1…BA72". Never where money is about to go: there it is
 * whole (`Address`).
 */
export function shortAddress(address: string): string {
  const groups = addressGroups(address);
  return groups.length <= 2 ? address : `${groups[0]}…${address.slice(-4)}`;
}

/**
 * An address as Halo shows one, in Geist Mono at 14px: in full, every character in groups of
 * four, wrapping only between groups into even lines, an EVM address's `0x` set apart in grey
 * before them, hanging, so its groups start on one edge on every line (Add money's and a
 * withdrawal's AddressBlock draw it so; 2026-12-03 council: Wallet's joined it to the first group
 * in ink). The groups themselves are all one weight and one ink: none stands out, since an
 * address planted to pass a glance shares its first and last few with the real one (so Halo's
 * board, which dims the middle groups, is not followed here). The groups are spaced, not split
 * by spaces, so a copy of it is the address itself. `short` is the list's form, `halves` keeps it
 * on one line where it fits and else sets it as two even lines, the first the longer (a card's
 * shape, as the keys show one), and `copyable` puts a copy at its end that turns into a tick once
 * copied.
 *
 *   0x 8ba1 f109 551b D432 8030 1264 5Ac1 36dd d64D BA72       in full
 *   0x 8ba1 f109 551b D432 8030                                halves, where one line won't fit
 *      1264 5Ac1 36dd d64D BA72
 *   0x8ba1…BA72                                                short
 */
export function Address({
  value,
  short = false,
  halves = false,
  copyable = false,
  className,
}: {
  readonly value: string;
  readonly short?: boolean;
  readonly halves?: boolean;
  readonly copyable?: boolean;
  readonly className?: string;
}) {
  const [lead = "", ...rest] = addressGroups(value);
  const prefix = lead.startsWith("0x") ? "0x" : "";
  const groups = [lead.slice(prefix.length), ...rest];
  const shown = short ? (
    shortAddress(value)
  ) : (
    <span data-address="" className="flex min-w-0 flex-1">
      {prefix ? (
        <span data-prefix="" className="flex-none pe-[0.6ch] text-ink-3">
          {prefix}
        </span>
      ) : null}
      <span
        className={cn("block min-w-0", !halves && "text-balance")}
        style={halves ? { maxWidth: halvesWidth(groups, prefix ? PREFIX_CH : 0) } : undefined}
      >
        {groups.map((group, index) => (
          <span key={index} data-group="" className="inline-block pe-[0.6ch] last:pe-0">
            {group}
          </span>
        ))}
      </span>
    </span>
  );
  return (
    <span
      className={cn(
        "font-mono text-ui text-ink",
        short
          ? "inline-flex items-center gap-2 whitespace-nowrap"
          : "flex min-w-0 items-start gap-2",
        className,
      )}
    >
      {shown}
      {copyable ? <CopyAddress value={value} /> : null}
    </span>
  );
}

/**
 * How wide a `halves` address may be: its whole line where the space it's in holds that, else
 * its first half of groups (the larger half), so the rest wraps to a second line as long or a
 * group shorter. In the mono font's even figures, each group with the gap after it; the wrap is
 * soft, so a copy is still the address alone. (`clamp` picks: the huge middle term is above the
 * whole line's width when the space holds it, and below the half's when it doesn't.)
 */
function halvesWidth(groups: readonly string[], before: number): string {
  const width = (some: readonly string[]) =>
    `${some.reduce((sum, group) => sum + group.length, 0) + some.length * 0.6 + 0.2}ch`;
  const whole = width(groups);
  const half = width(groups.slice(0, Math.ceil(groups.length / 2)));
  return `clamp(${half}, (100% - ${before}ch - ${whole} + 1px) * 1000, ${whole})`;
}

/** How wide an EVM address's `0x` and the gap after it are, in the mono font's figures. */
const PREFIX_CH = 2.6;

function CopyAddress({ value }: { readonly value: string }) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === value;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      onClick={() => clipboard.copy(value)}
      aria-label={copied ? "Copied" : "Copy address"}
      className="-my-1 text-ink-2"
    >
      {copied ? <Check aria-hidden className="text-ink" /> : <Copy aria-hidden />}
    </Button>
  );
}
