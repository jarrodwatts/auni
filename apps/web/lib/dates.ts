const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** "Jun 12", or "Jun 12, 2025" outside this year, the same on the server and the client. */
export function shortDate(at: string | number, now = Date.now()): string {
  const date = new Date(at);
  return date.getFullYear() === new Date(now).getFullYear()
    ? SHORT_DATE.format(date)
    : LONG_DATE.format(date);
}

/**
 * A time of day as Auni writes one everywhere: "4:30 pm", and on the hour "8 am", "5 pm", never
 * "4:30 PM" in one place, "16:30" in another, or "8:00 am" beside a routine's "5 pm"
 * (2026-12-03 council: Settings' brief said "8:00 am" where a routine's chip said "5 pm").
 */
export function clockTime(at: Date | number | string): string {
  const date = new Date(at);
  return clock(date.getHours(), date.getMinutes());
}

/** A wall-clock "HH:MM" (a daily brief's) as clockTime writes it: "08:00" is "8 am". */
export function wallClock(hhmm: string): string {
  const [hours = 0, minutes = 0] = hhmm.split(":").map(Number);
  return clock(hours, minutes);
}

function clock(hours: number, minutes: number): string {
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  const past = minutes === 0 ? "" : `:${String(minutes).padStart(2, "0")}`;
  return `${twelve}${past} ${hours < 12 ? "am" : "pm"}`;
}
