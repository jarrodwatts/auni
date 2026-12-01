import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { Tip } from "@/components/page/page";
import { Badge } from "@/components/ui/badge";

import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, in its tile's corner or after its name: its keys as one
 * quiet pill, a key and how many (what it means one hover away), and anything else in a word.
 *
 *   (🔑 3)
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  const keys = app.on ? keysNeeded(app).length : 0;
  if (keys > 0)
    return (
      <Tip tip={badge.says}>
        <Badge tone="waiting" role="img" aria-label={badge.says} className="gap-1 px-2">
          <KeyRound aria-hidden className="size-3.5!" strokeWidth={2.25} />
          {keys > 1 ? keys : null}
        </Badge>
      </Tip>
    );
  return <Badge tone={badge.tone}>{badge.says}</Badge>;
}
