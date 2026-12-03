import { APP_LISTINGS, type AutomationWire, type ToolMeta } from "@auni/shared";
import { ChartLine, Clock, Eye, Newspaper, Search, Wallet, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** The glyph for each icon an app's meta may name. */
const TOOL_ICONS: Record<NonNullable<ToolMeta["icon"]>, LucideIcon> = {
  chart: ChartLine,
  news: Newspaper,
  search: Search,
  wallet: Wallet,
  clock: Clock,
};

/** The app that watches, as the web knows it; undefined for one no longer installed. */
export function watchSource(watch: Pick<AutomationWire, "source">) {
  return APP_LISTINGS.find(({ id }) => id === watch.source);
}

/** The glyph for what a watch's source watches: prices, the news, the time; an eye otherwise. */
function WatchGlyph({
  watch,
  className,
  strokeWidth,
}: {
  readonly watch: Pick<AutomationWire, "source">;
  readonly className?: string;
  readonly strokeWidth?: number;
}) {
  const icon = watchSource(watch)?.watchIcon;
  const Icon = icon ? TOOL_ICONS[icon] : Eye;
  return <Icon aria-hidden className={className} strokeWidth={strokeWidth} />;
}

/** A watch's kind at a glance, its glyph on a tile. */
export function WatchIcon({ watch }: { readonly watch: AutomationWire }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[34px] flex-none items-center justify-center rounded-field",
        "bg-wash",
        // Cobalt is Auni's own light, never a watch's: one that is on is in ink.
        watch.status === "active" ? "text-ink" : "text-ink-2",
      )}
    >
      <WatchGlyph watch={watch} className="size-[17px]" strokeWidth={1.9} />
    </span>
  );
}
