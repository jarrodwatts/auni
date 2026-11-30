import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { Tip } from "@/components/page/page";
import { Badge } from "@/components/ui/badge";

import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, as a badge: its keys as a key and how many, amber as all
 * that waits on them is; anything else in a word.
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  const keys = app.on ? keysNeeded(app).length : 0;
  if (keys > 0)
    return (
      <Tip tip={badge.says}>
        <Badge tone="waiting" aria-label={badge.says}>
          <KeyRound aria-hidden />
          {keys > 1 ? keys : null}
        </Badge>
      </Tip>
    );
  return <Badge tone={badge.tone}>{badge.says}</Badge>;
}
