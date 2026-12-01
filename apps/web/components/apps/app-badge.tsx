import type { AppWire } from "@auni/shared";

import { Badge } from "@/components/ui/badge";

import { appStanding } from "./app-standing";

/**
 * What an app waits on the owner for, in its tile's corner or after its name, as its words:
 * "Needs a key". Never a glyph or a pill: a key on a disc read as a button inside a tile that is
 * one, and a key alone as "has a key" as easily as "needs one" (2026-12-02, Halo council).
 * Anything else about it (off, failing) is a quiet badge.
 *
 *   [logo]        Needs a key
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  if (badge.tone === "waiting")
    return (
      <span className="flex-none text-caption font-medium whitespace-nowrap text-ink-2">
        {badge.says}
      </span>
    );
  return <Badge tone={badge.tone}>{badge.says}</Badge>;
}
