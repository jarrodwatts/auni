import { knownAsset, NETWORK_KEYS, NETWORKS } from "@auni/shared";

import { LogoImage, NoMark } from "@/components/brand/marks";
import { cn } from "@/lib/utils";

/** A network's logo by the name people read it by ("Base"); null for one Auni has no art for. */
function networkLogo(name: string): string | null {
  const key = NETWORK_KEYS.find((one) => NETWORKS[one].name === name);
  return key ? NETWORKS[key].logo : null;
}

/**
 * What a receipt is about, at a receipt's size: the coin's own logo (or `logoUrl`, when core
 * sent one), with the network it moved on as a small badge cut out of the surface it sits on (a
 * stub's wash, or the page: `on`); with no mark, the neutral glyph.
 */
export function EventMark({
  coin = null,
  logoUrl = null,
  network = null,
  size = 28,
  on = "wash",
}: {
  readonly coin?: string | null;
  readonly logoUrl?: string | null;
  readonly network?: string | null;
  readonly size?: number;
  readonly on?: "wash" | "paper";
}) {
  const src = logoUrl ?? (coin ? (knownAsset(coin)?.logoUrl ?? null) : null);
  const badge = network ? networkLogo(network) : null;
  const small = Math.max(8, Math.round(size * 0.5));
  return (
    <span className="relative flex flex-none">
      <LogoImage fallback={<NoMark size={size} name={coin ?? undefined} />} size={size} src={src} />
      {badge && badge !== src ? (
        <LogoImage
          className={cn(
            "absolute -right-1 -bottom-1 rounded-full ring-2",
            on === "paper" ? "ring-paper" : "ring-wash",
          )}
          fallback={null}
          size={small}
          src={badge}
        />
      ) : null}
    </span>
  );
}
