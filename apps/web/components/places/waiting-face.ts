import { appListing } from "@auni/shared";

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
  /**
   * What the secret it asks for is, short, as its field names it, the app's name left to its
   * logo: "API key" (one key), "Keys" (several). Null for any other card.
   */
  readonly key: string | null;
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
      key: null,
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
    key: secret ? keyWord(card.kind === "ask" ? (card.app ?? null) : null) : null,
  };
}

/**
 * The short name of the key an app's card asks for: its one secret's label without the app's
 * name ("Elfa API key" is "API key"), or "Keys" for an app with several, or none it lists.
 */
function keyWord(app: string | null): string {
  const listing = app ? appListing(app) : undefined;
  const secrets = Object.values(listing?.settings ?? {}).filter(({ kind }) => kind === "secret");
  const label = secrets.length === 1 ? secrets[0]!.label : null;
  if (!listing || !label) return "Keys";
  const named = `${listing.name} `;
  const short = label.startsWith(named) ? label.slice(named.length) : label;
  return short.charAt(0).toUpperCase() + short.slice(1);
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
