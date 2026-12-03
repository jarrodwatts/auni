import { clockTime } from "@/lib/dates";

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const DAY_MS = 24 * 60 * 60 * 1_000;

/** "Today, 2:14 pm", "Yesterday, 9:00 am", then "Sep 18" (or "Sep 18, 2:14 pm" with `time`). */
export function spokeAt(iso: string, time = false, now = new Date()): string {
  const at = new Date(iso);
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  if (at >= midnight) return `Today, ${clockTime(at)}`;
  if (at.getTime() >= midnight.getTime() - DAY_MS) return `Yesterday, ${clockTime(at)}`;
  return time ? `${DAY.format(at)}, ${clockTime(at)}` : DAY.format(at);
}

/** Whether it happened since midnight here. */
export function isToday(iso: string, now = new Date()): boolean {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  return Date.parse(iso) >= midnight.getTime();
}
