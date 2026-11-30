import { TIMELINE_RULE_CLASS_NAME } from "@/components/app/day-rule";
import type { MessageFire } from "@/lib/conversation";

import { SignalGlyph } from "./signal-glyph";
import { spokeAt } from "./watch-time";

/**
 * Where an answer watches started begins: a quiet rule saying when, and which of the watches the
 * person saw set up spoke. It stands in for the day's rule, and is drawn as one.
 */
export function FiredRule({
  fires,
  createdAt,
}: {
  readonly fires: readonly MessageFire[];
  readonly createdAt: string | undefined;
}) {
  const watches = fires.map(({ watch }) => watch).join(", ");
  return (
    <div
      role="separator"
      aria-label={`${fires.length > 1 ? "Watches" : "A watch"} spoke up: ${watches}`}
      className={TIMELINE_RULE_CLASS_NAME}
    >
      <span aria-hidden className="h-px min-w-6 flex-1 bg-border/70" />
      <span aria-hidden className="flex min-w-0 items-center gap-1.5 px-2 py-1 font-medium">
        <SignalGlyph live={false} className="size-3 text-working" />
        {createdAt ? (
          <span className="flex-none text-foreground">{spokeAt(createdAt, true)}</span>
        ) : null}
        <span className="min-w-0 truncate">{watches}</span>
      </span>
      <span aria-hidden className="h-px min-w-6 flex-1 bg-border/70" />
    </div>
  );
}
