import { sheetOf, type SheetMark } from "@/components/cards/dock/sheet-model";
import type { Thread } from "@/lib/data/views";

import type { ChatPlace } from "./use-places";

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
 * A waiting chat's name wherever it is listed (Needs you, search): its own title, the words the
 * owner knows it by ("Sell half of my Fed bet", "Double down on AI"), so it reads the same in
 * every list and names what it acts on, where a card's caption ("Sell 310 Yes shares") may not
 * (2026-12-02 shell council). Only a title that names a sum of its own ("Buy $250 of Nvidia")
 * gives way to what the card in front does, as its sheet's caption says it ("Buy Coinbase and
 * Nvidia"), so a row never shows two sums beside each other, its title's and its card's $500.
 */
export function waitingTitle(thread: Pick<Thread, "title" | "waiting">): string {
  if (!thread.waiting || !NAMES_A_SUM.test(thread.title)) return thread.title;
  const face = waitingFace(thread.waiting);
  return face.money && face.caption ? face.caption : thread.title;
}

/**
 * A chat's name in a list of chats (the sidebar, a phone's Chats, search): what waits by
 * `waitingTitle`; a take by its short name, as Money names it ("BTC 3x long" for "I want to go
 * long bitcoin", "Tether Gold" for "Buy $30 of gold"), so a take is one line beside its worth and
 * reads the same on every page (2026-12-02 shell council); any other chat by its own title.
 */
export function placeTitle({ thread, take, waiting }: ChatPlace): string {
  return waiting ? waitingTitle(thread) : (take?.name ?? thread.title);
}

/** A sum of money written in words: "$250", "$ 1,000". */
const NAMES_A_SUM = /\$\s?\d/u;

/**
 * A sum as a list of what waits says it, exact or after an estimate's "~": to the dollar from
 * $10 up ("$24", "~$192", "$2,700", never "$24.30" or "~$191.68"), so every figure in the column
 * is one form and their dollars end on one edge; the cents are the sheet's (2026-12-02 shell
 * council). Under $10, where a dollar is most of it, to the cent. Words that aren't a sum stay
 * as they are.
 */
export function toTheDollar(figure: string): string {
  const dollars = Number(figure.replace(/[$,\s]/gu, ""));
  if (!figure.trim().startsWith("$") || !Number.isFinite(dollars) || Math.abs(dollars) < 10)
    return figure;
  return "$" + Math.round(dollars).toLocaleString("en-US");
}
