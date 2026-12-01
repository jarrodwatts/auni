import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, or what's in its way, after what they hold there (or its
 * name), in ink-2 words: keys it still needs are a key and the one name that state goes by
 * everywhere ("Needs a key", "Needs keys"; its sheet's way on is "Add keys"); anything else (off,
 * failing) is its short word. Never a pill, a dot or cobalt.
 *
 *   $408.58  🔑 Needs keys        Off
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  if (badge.tone === "waiting" && keysNeeded(app).length > 0)
    return (
      <span className="inline-flex min-w-0 items-center gap-1 text-caption font-medium whitespace-nowrap text-ink-2">
        <KeyRound aria-hidden className="size-3.5 flex-none" />
        <span className="truncate">{badge.says}</span>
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
