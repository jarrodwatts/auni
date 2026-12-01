import { cn } from "@/lib/utils";

/**
 * A money figure split where Halo sets its cents: "$19,149.95" is ["$19,149", ".95"], "−$24.73"
 * is ["−$24", ".73"], and "$250" is ["$250", ""]. Only a point followed by digits at the end
 * starts the cents.
 */
export function splitCents(figure: string): readonly [string, string] {
  const at = /\.\d+$/u.exec(figure)?.index;
  return at === undefined ? [figure, ""] : [figure.slice(0, at), figure.slice(at)];
}

/**
 * An amount as Halo's money roles set it (`text-money` 44/48 or `text-money-hero` 64/64, light
 * 300): its `$` set as a digit, and its cents half size, 400, at 60% of its ink. Give it the role
 * in `className`; anything at a list's size is plain words in `tabular-nums` instead.
 *
 *   $19,149.95     <Money value="$19,149.95" className="text-money-hero" />
 */
export function Money({
  value,
  className,
}: {
  readonly value: string;
  readonly className?: string;
}) {
  const [whole, cents] = splitCents(value);
  return (
    <span data-slot="money" className={cn("text-ink", className)}>
      {whole}
      {cents ? <span className="cents">{cents}</span> : null}
    </span>
  );
}
