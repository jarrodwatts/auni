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

/**
 * Where a new day (or a watch speaking up) begins in the chat: its words alone, small, with no
 * rules either side, on the edge Auni's words and what they put up start from (past the answer's
 * 20px margin and its 12px gap, turn-body.tsx), so the chat keeps one axis: a lone receipt under
 * its day reads as one block, never a stamp adrift over the column's middle. Secondary ink, as
 * every word must read (tertiary is for icons).
 */
export const TIMELINE_RULE_CLASS_NAME =
  "flex min-w-0 items-center justify-start gap-1.5 ps-8 pb-3 text-caption font-medium text-ink-2";

/** A day's caption over the turns it holds. */
export function DayRule({ label }: { readonly label: string | null }) {
  if (!label) return null;
  return (
    <div role="separator" aria-label={label} className={TIMELINE_RULE_CLASS_NAME}>
      <span aria-hidden>{label}</span>
    </div>
  );
}
