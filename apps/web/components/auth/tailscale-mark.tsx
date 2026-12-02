import { cn } from "@/lib/utils";

/** Tailscale's mark, as nine dots: its T solid, the rest at a fifth. */
const DOTS = [
  [3, 3, false],
  [12, 3, false],
  [21, 3, false],
  [3, 12, true],
  [12, 12, true],
  [21, 12, true],
  [3, 21, false],
  [12, 21, true],
  [21, 21, false],
] as const;

/**
 * Tailscale's own mark, drawn in the colour of the words around it and at their size, so a line
 * that names Tailscale shows it too. Decoration: the name beside it says it. Its dim dots are a
 * fifth of the colour on paper; on ink a fifth of white is lost, so a pill lifts them (`dim`).
 */
export function TailscaleMark({
  dim = 0.2,
  className,
}: {
  readonly dim?: number;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("inline-block size-[0.9em] flex-none fill-current", className)}
    >
      {DOTS.map(([x, y, solid]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.7" opacity={solid ? 1 : dim} />
      ))}
    </svg>
  );
}
