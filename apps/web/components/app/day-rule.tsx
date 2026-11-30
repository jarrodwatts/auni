// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineSystemDivider.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
import { shortDate } from "@/lib/dates";
import type { AuniUiMessage } from "@/lib/conversation";

const DAY_MS = 24 * 60 * 60 * 1_000;
const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "long" });

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function sentAt(message: AuniUiMessage | undefined): number | null {
  const at = message?.metadata?.createdAt;
  return at ? Date.parse(at) : null;
}

/**
 * A place keeps one conversation for good, so it reads split by day. A new
 * day gets a rule; a conversation that is all today needs none.
 */
export function dayLabel(
  message: AuniUiMessage,
  previous: AuniUiMessage | undefined,
  now = Date.now(),
): string | null {
  const at = sentAt(message);
  if (at === null) return null;
  const day = startOfDay(at);
  const previousAt = sentAt(previous);
  if (previous && (previousAt === null || startOfDay(previousAt) === day)) return null;
  const today = startOfDay(now);
  if (day === today) return previous ? "Today" : null;
  const daysAgo = Math.round((today - day) / DAY_MS);
  if (daysAgo === 1) return "Yesterday";
  if (daysAgo < 7) return WEEKDAY.format(at);
  return shortDate(at, now);
}

/** A rule across the chat (a day, a watch that spoke up): T3's system divider. */
export const TIMELINE_RULE_CLASS_NAME =
  "flex min-w-0 items-center gap-2 pt-2 pb-4 text-fine text-muted-foreground";

/** A day's rule across the lane: hairlines either side of the day, in small quiet words. */
export function DayRule({ label }: { readonly label: string | null }) {
  if (!label) return null;
  return (
    <div role="separator" aria-label={label} className={TIMELINE_RULE_CLASS_NAME}>
      <span aria-hidden className="h-px flex-1 bg-border/70" />
      <span aria-hidden className="rounded-full px-2 py-1 font-medium">
        {label}
      </span>
      <span aria-hidden className="h-px flex-1 bg-border/70" />
    </div>
  );
}
