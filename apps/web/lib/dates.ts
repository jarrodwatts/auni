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

const CLOCK = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/**
 * A time of day as Auni writes one everywhere, the way core's own words do ("Every Friday at
 * 5:00 pm"): "4:30 pm", "8:00 am", never "4:30 PM" in one place and "16:30" in another.
 */
export function clockTime(at: Date | number | string): string {
  return CLOCK.format(new Date(at)).replace(/\s*([AP])M$/u, (_, half: string) =>
    half === "A" ? " am" : " pm",
  );
}

/** A wall-clock "HH:MM" (a daily brief's) as clockTime writes it: "08:00" is "8:00 am". */
export function wallClock(hhmm: string): string {
  const [hours = 0, minutes = 0] = hhmm.split(":").map(Number);
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelve}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
}
