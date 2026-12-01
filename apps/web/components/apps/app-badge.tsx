import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { Tip } from "@/components/page/page";
import { Badge } from "@/components/ui/badge";

import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, just after its name: its keys as a quiet key and how many
 * (in ink, no pill: the row is the one thing to press), and anything else in a word.
 *
 *   (logo) Its name  🔑 3
 */
export function AppBadge({ app }: { readonly app: AppWire }) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  const keys = app.on ? keysNeeded(app).length : 0;
  if (keys > 0)
    return (
      <Tip tip={badge.says}>
        <span
          role="img"
          aria-label={badge.says}
          className="inline-flex flex-none items-center gap-0.5 text-caption font-medium text-ink tabular-nums"
        >
          <KeyRound aria-hidden className="size-3.5" strokeWidth={2.25} />
          {keys > 1 ? keys : null}
        </span>
      </Tip>
    );
  return <Badge tone={badge.tone}>{badge.says}</Badge>;
}
