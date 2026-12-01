import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, or what's in its way, after what they hold there (or its
 * name): keys it still needs are one key, in ink-2, however many it needs (the sheet shows a field
 * for each), with the words read aloud and on hover; anything else (off, failing) is its short
 * word. Never a pill, a dot or cobalt (2026-12-02, Halo council: "Needs a key" in the tile's
 * corner was read diagonally, and said two ways).
 *
 *   $408.58 🔑        Off
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  if (badge.tone === "waiting" && keysNeeded(app).length > 0)
    return (
      <span title={badge.says} className="inline-flex flex-none text-ink-2">
        <KeyRound aria-hidden className="size-4" />
        <span className="sr-only">{badge.says}</span>
      </span>
    );
  return (
    <span
      className={
        badge.tone === "loss"
          ? "flex-none text-caption font-medium whitespace-nowrap text-danger"
          : "flex-none text-caption font-medium whitespace-nowrap text-ink-2"
      }
    >
      {badge.says}
    </span>
  );
}
