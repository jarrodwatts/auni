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
 * A figure's whole and the cents it shows: its own, or, `pad`ded, ".00" for a whole amount
 * ("$4,000" shows "$4,000.00"), as a holding's worth is written wherever it is said.
 */
function centsShown(value: string, pad: boolean): readonly [string, string] {
  const [whole, cents] = splitCents(value);
  return [whole, cents || (pad && /\d$/u.test(whole) ? ".00" : "")];
}

/**
 * An amount as Halo's money roles set it (`text-money` 44/48 or `text-money-hero` 64/64, light
 * 300): its `$` set as a digit, and its cents half size, 400, at 60% of its ink. Give it the role
 * in `className`; anything at a list's size is plain words in `tabular-nums` instead. `pad`
 * writes a worth held whole, as its row in a list writes it (ListMoney), so "$4,000.00" on a
 * tile is "$4,000.00" in the sheet it opens; a sum moved keeps the cents it has.
 *
 *   $19,149.95     <Money value="$19,149.95" className="text-money-hero" />
 */
export function Money({
  value,
  pad = false,
  className,
}: {
  readonly value: string;
  readonly pad?: boolean;
  readonly className?: string;
}) {
  const [whole, cents] = centsShown(value, pad);
  return (
    <span data-slot="money" className={cn("text-ink", className)}>
      {whole}
      {cents ? <span className="cents">{cents}</span> : null}
    </span>
  );
}

/**
 * A sum in a list, a row or a line of words, the one way every list sets money (Money's rows,
 * the sidebar and Chats, Needs you, receipts, Apps, a step's findings): its dollars as the row
 * says (500 unless told), its cents set as every figure's are, 400, at 60% ink, half size but
 * never under the caption's 12px (`cents`), all tabular so a column's dollars line up. `pad` writes a column's figures whole
 * ("$4,000.00" under "$2,932.30", "$30.00" over "$500.00" in Recent); a sum said once keeps the cents it has ("$30").
 * An estimate's tilde stays in front: "~$573.34".
 */
export function ListMoney({
  value,
  pad = true,
  className,
}: {
  readonly value: string;
  readonly pad?: boolean;
  readonly className?: string;
}) {
  const [whole, cents] = centsShown(value, pad);
  return (
    <span
      data-slot="money"
      className={cn("font-medium whitespace-nowrap text-ink tabular-nums", className)}
    >
      {whole}
      {cents ? <span className="cents">{cents}</span> : null}
    </span>
  );
}
