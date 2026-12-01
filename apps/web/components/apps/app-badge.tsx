import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { Tip } from "@/components/page/page";
import { Badge } from "@/components/ui/badge";

import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, in its tile's corner or after its name: its keys as one
 * quiet mark, a key on a raised disc, the same however many it needs (how many is its sheet's
 * to say, where they go in; 2026-12-02, Halo council), and anything else in a word. What it
 * means is one hover away and read aloud.
 *
 *   (🔑)
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  if (app.on && keysNeeded(app).length > 0)
    return (
      <Tip tip={badge.says}>
        <span
          role="img"
          aria-label={badge.says}
          className="grid size-7 flex-none place-items-center rounded-full bg-raised text-ink"
        >
          <KeyRound aria-hidden className="size-3.5" strokeWidth={2.25} />
        </span>
      </Tip>
    );
  return <Badge tone={badge.tone}>{badge.says}</Badge>;
}
