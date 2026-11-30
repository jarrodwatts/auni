import { cn } from "@/lib/utils";

/** A whole wallet address, as Auni shows one: an EVM address, or a Solana one. */
const ADDRESS = /^(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/u;

/** Whether a card's value is one whole address, which is drawn to be checked (see FullAddress). */
export function isAddress(value: string): boolean {
  return ADDRESS.test(value);
}

/** An address as people read one out to check it: "0x7a3F", "9c2E", "41b8", ... */
function groupsOf(address: string): string[] {
  const evm = address.startsWith("0x");
  const groups = (evm ? address.slice(2) : address).match(/.{1,4}/gu) ?? [];
  if (evm && groups[0]) groups[0] = `0x${groups[0]}`;
  return groups;
}

/**
 * A wallet address in full, as people check one before money goes to it: every character, in
 * mono and one weight, in groups of four. None stands out, since an address planted to pass a
 * glance shares its first and last few with the real one. It wraps only between groups, into
 * even lines, and the groups are spaced rather than split by spaces, so a copy of it is the
 * address itself.
 */
export function FullAddress({
  address,
  className,
}: {
  readonly address: string;
  readonly className?: string;
}) {
  return (
    <span data-address="" className={cn("block font-mono text-balance", className)}>
      {groupsOf(address).map((group, index) => (
        <span key={index} data-group="" className="inline-block pe-[0.6ch] last:pe-0">
          {group}
        </span>
      ))}
    </span>
  );
}
