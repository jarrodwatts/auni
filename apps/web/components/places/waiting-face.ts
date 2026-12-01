import { sheetOf, type SheetMark } from "@/components/cards/dock/sheet-model";
import type { Thread } from "@/lib/data/views";

/**
 * A waiting card as its chat's row says it: the logos its sheet wears and the one figure its
 * sheet makes big, so the row and the sheet never read differently. Core's whole sentence is the
 * row's tooltip. A card core couldn't send leaves the sentence itself as the figure.
 */
export interface WaitingFace {
  readonly marks: readonly SheetMark[];
  /** What it does, to what, as its sheet's caption says it: "Buy Nvidia". */
  readonly caption: string;
  /** Said before the figure, as the sheet says it: "about". A row draws it as "~". */
  readonly qualifier: string | null;
  readonly figure: string;
  readonly says: string;
  /** The figure is a sum of money (set tabular), not words: a key's name, a routine's. */
  readonly money: boolean;
  /** It asks for a secret, typed into its sheet's private field. */
  readonly secret: boolean;
}

export function waitingFace(waiting: NonNullable<Thread["waiting"]>): WaitingFace {
  const { says, card } = waiting;
  if (!card)
    return {
      marks: [],
      caption: says,
      qualifier: null,
      figure: says,
      says,
      money: false,
      secret: false,
    };
  const { marks, caption, hero } = sheetOf(card);
  const secret = card.kind === "ask" && card.ask === "request_secret";
  return {
    marks,
    caption,
    qualifier: hero.qualifier,
    figure: hero.value,
    says,
    money: hero.money,
    secret,
  };
}

/**
 * A chat's row in a list where its figure shows (Needs you, search): its name, and the line
 * under it. A chat whose title says the sum its figure shows ("Buy $250 of Nvidia") is named by
 * its card's caption ("Buy Nvidia"), so the sum is said once, in the figures' column where every
 * other row's is. A key it asks for is the line ("Add Elfa key"), the whole row the way to it.
 */
export function waitingRow(thread: Pick<Thread, "title" | "waiting">): {
  readonly title: string;
  readonly line: string | null;
} {
  if (!thread.waiting) return { title: thread.title, line: null };
  const face = waitingFace(thread.waiting);
  const says = face.money && titleSays(thread.title, face.figure);
  return {
    title: says && face.caption ? face.caption : thread.title,
    line: face.secret ? `Add ${face.figure}` : null,
  };
}

/** A sum as people write it: "$250", "$1,200.50". */
const SUM = /\$\s?(\d[\d,]*(?:\.\d+)?)/gu;
const cents = (digits: string) => Math.round(Number(digits.replaceAll(",", "")) * 100);

/**
 * Whether `title` already names the sum `figure` is: "Buy $250 of Nvidia" says "$250.00", so a
 * row that shows both says one number twice.
 */
export function titleSays(title: string, figure: string): boolean {
  const wanted = [...figure.matchAll(SUM)][0]?.[1];
  if (wanted === undefined) return false;
  return [...title.matchAll(SUM)].some(([, said]) => cents(said!) === cents(wanted));
}
