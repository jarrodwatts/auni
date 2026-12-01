import { cn } from "@/lib/utils";

const DIGITS = [..."0123456789"];

/**
 * Text whose digits roll to their new value: each digit is a column of 0 to 9 slid into place.
 * The rest (the $, the commas, the point) stands still. Reduced motion swaps at once. Its digits
 * are tabular, so the width never changes and nothing reflows; a hero figure (`proportional`)
 * sets each column as wide as the digit it shows, as Halo sets a figure on its own, and lets the
 * figure's width ease as a digit changes.
 */
export function RollingNumber({
  value,
  proportional = false,
  className,
}: {
  readonly value: string;
  readonly proportional?: boolean;
  readonly className?: string;
}) {
  const chars = [...value];
  return (
    <span
      className={cn(
        "inline-flex leading-[1.1] whitespace-pre",
        proportional ? "proportional-nums" : "tabular-nums",
        className,
      )}
    >
      <span className="sr-only">{value}</span>
      {chars.map((char, index) => {
        // Keyed from the right, so the cents keep their columns when a thousands digit arrives.
        const place = chars.length - index;
        const digit = DIGITS.indexOf(char);
        return digit < 0 ? (
          <span key={`${place}${char}`} aria-hidden>
            {char}
          </span>
        ) : (
          <Digit key={place} digit={digit} proportional={proportional} />
        );
      })}
    </span>
  );
}

function Digit({
  digit,
  proportional,
}: {
  readonly digit: number;
  readonly proportional: boolean;
}) {
  return (
    <span aria-hidden className="relative inline-block h-[1.1em] overflow-hidden">
      {/* What sizes the column: any digit when they're all one width, else the one it shows. */}
      <span className="invisible">{proportional ? digit : 0}</span>
      <span
        className="absolute inset-x-0 top-0 flex flex-col text-center transition-transform duration-[420ms] ease-settle motion-reduce:transition-none"
        style={{ transform: `translateY(${-digit * 1.1}em)` }}
      >
        {DIGITS.map((face) => (
          <span key={face} className="h-[1.1em]">
            {face}
          </span>
        ))}
      </span>
    </span>
  );
}
