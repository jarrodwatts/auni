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
  /** A bet's line under its caption, which names its market: "Sell 310 Yes shares". */
  readonly bet: string | null;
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
      bet: null,
      qualifier: null,
      figure: says,
      says,
      money: false,
      secret: false,
    };
  const { marks, caption, bet, hero } = sheetOf(card);
  const secret = card.kind === "ask" && card.ask === "request_secret";
  return {
    marks,
    caption,
    bet,
    qualifier: hero.qualifier,
    figure: hero.value,
    says,
    money: hero.money,
    secret,
  };
}

/**
 * A chat's row in a list where its figure shows (Needs you, search, a phone's Chats): what the
 * card in front asks, as its sheet's caption says it ("Buy Coinbase and Nvidia" beside its
 * $500), never the chat's first words, which may name an earlier card's sum or another asset;
 * the chat keeps its own words inside. A card that moves no money (a routine, a question) is named
 * by its chat. A key it asks for is the line ("Add Elfa key"), the whole row the way to it; a bet,
 * named by its market as its sheet is, says what it does under it ("Sell 310 Yes shares"), so two
 * cards on one bet never read alike.
 */
export function waitingRow(thread: Pick<Thread, "title" | "waiting">): {
  readonly title: string;
  readonly line: string | null;
} {
  if (!thread.waiting) return { title: thread.title, line: null };
  const face = waitingFace(thread.waiting);
  return {
    title: face.money && face.caption ? face.caption : thread.title,
    line: face.secret ? `Add ${face.figure}` : face.bet,
  };
}
