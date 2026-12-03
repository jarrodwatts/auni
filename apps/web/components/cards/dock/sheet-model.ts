import {
  AMOUNT,
  appListing,
  ASK_LINE,
  askSummary,
  formatExactUsd,
  NETWORKS,
  secretTitle,
  SUMMARY_VERBS,
  type ActionCardWire,
  type ActionPlanCardWire,
  type AskCardWire,
  type CardFace,
  type CardWire,
  type WithdrawalWire,
} from "@auni/shared";

import { isAddress, shortAddress } from "@/components/ui/address";
import { coinArt } from "@/lib/coin-art";
import { networkQuestion, withdrawalDetails } from "@/lib/data/withdrawals";

import { cardMark, planPermissions, type MoneyCardMark } from "../money/action-card-content";
import { amountLabel, headline, perpTag, sum } from "../money/pick-money";
import { doneTitle } from "../ask-face";

/**
 * What a waiting card's sheet says, read from the card core sealed (direction.md 1 and 5): one
 * caption (what happens, to what), one big number, one line of the other side in its own unit,
 * the whole address any money leaves to, at most one warning, and everything else one tap away
 * in its details. Every word
 * and number is the card's own; this only picks where each goes, and leaves nothing out of the
 * details that the card says the tap agrees to.
 */

/** What a sheet or a row wears: a money card's mark, an app's, or one of Auni's own glyphs. */
export type SheetMark =
  | MoneyCardMark
  | { readonly kind: "app"; readonly app: string; readonly name: string }
  | { readonly kind: "glyph"; readonly glyph: "auto" | "routine" };

/** One item in a sheet's details: a short label, and its value read whole. */
export interface DetailRow {
  readonly label: string;
  readonly value: string;
  /** A wallet or contract address: shown whole, in groups of four. */
  readonly address?: boolean;
  /** A gain or a loss, in its colour. */
  readonly tone?: "gain" | "loss";
  /** Something the owner should weigh: a permission it leaves, money it can lose. */
  readonly strong?: boolean;
  /** A plan's leg, by its own mark. */
  readonly mark?: MoneyCardMark;
  /** A sentence rather than a value: it reads across the whole row. */
  readonly prose?: boolean;
}

interface SheetLeg {
  readonly key: string;
  readonly name: string;
  readonly mark: MoneyCardMark;
  /** Its money: plainly when it goes in, with a plus when it comes back ("+$500"). */
  readonly amount: string;
  /** What it does, as its own card says: "Sell", "Buy". */
  readonly verb: string;
  /** Its money in base units, and which way it goes, for what a plan that partly went moved. */
  readonly units: string;
  readonly decimals: number;
  readonly flow: ActionCardWire["flow"];
}

/**
 * One piece of the line under a sheet's figure, drawn: a mark and what's beside it ("(MON) 60
 * MON"), or a gain or a loss alone, `strong` in ink with its word after it ("+$73.47 gain").
 */
interface ScenePart {
  readonly mark?: SheetMark;
  readonly text: string;
  readonly strong?: boolean;
  /** Quiet words after it: "gain". */
  readonly tail?: string;
}

export interface SheetModel {
  /** The card's own id. */
  readonly id: string;
  readonly kind: "action" | "plan" | "ask";
  /** What a tap allows or declines: the action's id, or the plan's proposal. */
  readonly target: string;
  /** Whose move it is, as its edge, its one line and its receipt wear them. */
  readonly marks: readonly SheetMark[];
  /**
   * The marks its caption wears, by one rule on every card: a logo stands beside the one asset it
   * names. A card of one asset (Close 3x BTC long, a bet's market) wears it in its caption;
   * a card of several (a basket's split, a conversion's from and to) wears each beside its own
   * figure in the line under the big number, and its caption none, so each logo shows once. The
   * caption's chevron has one job on every card: it opens the card's details.
   */
  readonly captionMarks: readonly SheetMark[];
  /**
   * The verb and the thing: "Buy Nvidia". A bet is named by its market alone, "Fed cut rates in
   * December?", which bet it is mattering most, and what it does says the line under its money.
   */
  readonly caption: string;
  /** The one big thing: the money at stake, or for a move with none, its one figure. */
  readonly hero: {
    readonly value: string;
    /** Said muted before it when it's an estimate: "about", "at least". */
    readonly qualifier: string | null;
    /** A sum of money, drawn big; else words, drawn a size down. */
    readonly money: boolean;
  };
  /** The other side, in its own unit ("about 1.43 NVDA"), or where money coming back lands. */
  readonly sub: string | null;
  /**
   * The line under the figure as a tiny scene, drawn in place of the sub line's words: what money
   * coming back has made or lost, in ink, and where it lands ("+$73.47 gain -> (V) cash"), or a
   * coin going into an app for what comes back ("(MON) 60 MON -> (K) 60 sMON"). Each piece after
   * the first follows an arrow. Empty for none.
   */
  readonly scene: readonly ScenePart[];
  /**
   * The sub line is what running the move showed, which nothing else vouches for: how it was
   * found is said in its details and to a screen reader, never as a mark on a move not yet made.
   */
  readonly seen: boolean;
  /** What the move has made or lost so far ("+$73.47", "gain"), which the scene draws. */
  readonly gain: { readonly value: string; readonly label: string } | null;
  /**
   * Each address its money leaves to that isn't the owner's own, whole: shown at rest, since one
   * planted to look like it shares its first and last characters. Not words, so outside their
   * budget; none for a move into the owner's own wallet.
   */
  readonly to: readonly string[];
  readonly legs: readonly SheetLeg[];
  /** The one warning that stays at rest, for the card's whole life (see warningOf). */
  readonly warning:
    | { readonly icon: "key" | "alert" | "shield"; readonly text: string }
    /** Money sent out to an address: Withdraw's question, drawn as Withdraw draws it. */
    | { readonly icon: "network"; readonly text: string }
    | null;
  /** The line atop the details: where it runs, or the question a bet is on. */
  readonly context: string | null;
  readonly details: readonly DetailRow[];
  /** "buy": the pill says "Hold to buy". */
  readonly verb: string;
  /** "Buying", then "Bought"; a move that lands later says "Sent". */
  readonly doing: string;
  readonly done: string;
  /** A hold for anything that moves money or lets it move unasked; a tap for any other ask. */
  readonly commit: "hold" | "tap";
  /** What the pill says when it's a tap: "Save Friday check". */
  readonly tapLabel: string;
  /** Its receipt in the thread once done, and what it was called if it didn't go. */
  readonly receipt: { readonly title: string; readonly amount: string | null };
  readonly asked: string;
  /** What a screen reader hears for the whole sheet. */
  readonly aria: string;
  /** Allowing it takes proof the owner is at this computer, which core checks. */
  readonly takesProof: boolean;
  readonly proofWhy: string | null;
}

/**
 * Whether a card is one the dock shows while it waits: a money move, a plan, or an ask, a secret
 * among them, typed into its private field on the sheet. A secret's card that names no field has
 * nothing to type into, so it never docks.
 */
export function docksIn(card: CardWire): card is ActionCardWire | ActionPlanCardWire | AskCardWire {
  if (card.kind === "action" || card.kind === "action_plan") return true;
  return card.kind === "ask" && (card.ask !== "request_secret" || Boolean(card.app && card.field));
}

/** A secret's ask, with the field it is typed into and the app it is for. */
export type SecretAsk = AskCardWire & { readonly field: string; readonly app: string };

/** Whether a dock card asks for a secret: its sheet is a private field, not a tap. */
export function isSecret(
  card: ActionCardWire | ActionPlanCardWire | AskCardWire,
): card is SecretAsk {
  return card.kind === "ask" && card.ask === "request_secret" && Boolean(card.app && card.field);
}

/** The id a dock card is allowed by: its action, or its plan's proposal. */
export function targetOf(card: ActionCardWire | ActionPlanCardWire | AskCardWire): string {
  return card.kind === "action_plan" ? card.proposalId : card.actionReference;
}

const usd = (baseUnits: bigint | string, decimals = 6) =>
  formatExactUsd(baseUnits.toString(), decimals);

/** The verbs a title can start with that SUMMARY_VERBS doesn't know, as a sheet says them. */
const MORE_VERBS: Readonly<Record<string, { readonly doing: string; readonly past: string }>> = {
  Long: { doing: "Opening", past: "Opened" },
  Short: { doing: "Opening", past: "Opened" },
  Open: { doing: "Opening", past: "Opened" },
  Set: { doing: "Setting", past: "Set" },
  Save: { doing: "Saving", past: "Saved" },
  Bring: { doing: "Bringing", past: "Brought" },
  Put: { doing: "Putting in", past: "Put in" },
  Turn: { doing: "Turning on", past: "Turned on" },
  Let: { doing: "Allowing", past: "Allowed" },
};

/** "Buy Nvidia" as its verb and its two tenses: buy, Buying, Bought. */
export function verbsOf(words: string): {
  readonly verb: string;
  readonly doing: string;
  readonly done: string;
} {
  const first = words.trim().split(/\s+/u)[0] ?? "";
  const known = SUMMARY_VERBS[first] ?? MORE_VERBS[first];
  if (!known) return { verb: "allow", doing: "Working", done: "Done" };
  return { verb: first.toLowerCase(), doing: known.doing, done: known.past };
}

/**
 * A face's title as a caption, with the amount the hero already says taken out, and the owner's
 * own "your", which every move on their sheet is: "Buy Nvidia for {amount}" reads "Buy Nvidia",
 * "Save {amount} in savings" reads "Save in savings", "Close your BTC long" reads "Close BTC long".
 */
export function captionOf(title: string): string {
  return title
    .replace(new RegExp(`\\s+(?:for|with|of)\\s+${escape(AMOUNT)}`, "gu"), "")
    .replace(new RegExp(`\\s*${escape(AMOUNT)}\\s+(?:of\\s+)?`, "gu"), " ")
    .replace(new RegExp(escape(AMOUNT), "gu"), "")
    .replace(/\byour\s+/giu, "")
    .replace(/\s{2,}/gu, " ")
    .trim();
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

type Figure = CardFace["figures"][number];

/** "You get, about" says how sure it is: "about". */
const sureOf = (figure: Figure) => figure.label.split(",")[1]?.trim() || null;

/**
 * The other side of the move, in its own unit (direction.md 5): what money going in gets ("about
 * 1.43 NVDA", "60 sMON"), what money coming back gives ("310 shares"). Only "about" is said before
 * it, since the hero is the estimate the owner weighs; a bound ("up to", "at least") is the
 * details'. A side the caption already says is passed over for the other. A move with no exchange
 * says its first figure ("Take-profit $3,050.00").
 */
export function subOf(
  figures: readonly Figure[],
  amount: string,
  flow: ActionCardWire["flow"],
  caption = "",
  exact = false,
): string | null {
  const side = sideOf(figures, amount, flow, caption);
  if (side) {
    // At rest a quantity is cut to read at a glance; the details say it exactly.
    const short = exact ? side.value : shortQuantity(side.value);
    return sureOf(side) === "about" ? `about ${short}` : short;
  }
  const first = figures.find(
    (figure) => !figure.role && figure.value !== AMOUNT && !isAddress(figure.value),
  );
  return first ? `${first.label} ${first.value.replaceAll(AMOUNT, amount)}` : null;
}

/** Which side of the exchange the sub line says, with the card's amount in it; null for neither. */
function sideOf(
  figures: readonly Figure[],
  amount: string,
  flow: ActionCardWire["flow"],
  caption: string,
): Figure | null {
  const shown = figures.map((figure) => ({
    ...figure,
    value: figure.value.replaceAll(AMOUNT, amount),
  }));
  const pays = shown.find((figure) => figure.role === "pays");
  const gets = shown.find((figure) => figure.role === "gets");
  const other = [pays, gets].filter(
    (side): side is NonNullable<typeof side> =>
      side !== undefined && side.value !== amount && !caption.includes(side.value),
  );
  // Neither side is the dollars: money going in names what it gets, any other what it gives.
  if (other.length > 1) return (flow === "in" ? gets : pays) ?? null;
  return other[0] ?? null;
}

/**
 * A quantity as a sheet's sub line says it: whole from 100 up, exact up to four significant
 * figures, and past that cut to three ("1.4297 NVDA" reads "1.43 NVDA"). So a figure the details
 * say exactly ("0.01627 BTC, 3x") reads the same at rest, never as a second number for one
 * thing. One not led by a number reads as it is.
 */
export function shortQuantity(value: string): string {
  const match = /^(\d[\d,]*(?:\.\d+)?)(.*)$/su.exec(value);
  if (!match) return value;
  const number = Number(match[1]!.replaceAll(",", ""));
  if (!Number.isFinite(number)) return value;
  const figures = match[1]!.replace(/[^\d]/gu, "").replace(/^0+/u, "").length;
  const short =
    number >= 100
      ? Math.round(number).toLocaleString("en-US")
      : figures <= 4
        ? match[1]!
        : new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 }).format(number);
  return `${short}${match[2]}`;
}

/**
 * Whether the hero is an estimate: what comes back from a sale or a close is never exact (a sale
 * may fill only some of its shares), so it reads "about"; its floor is in the details.
 */
function qualifierOf(flow: ActionCardWire["flow"]): string | null {
  return flow === "back" ? "about" : null;
}

/**
 * The one warning a sheet keeps at rest, most serious first: an address planted to look like one
 * the owner sent to before, money the move would lose for good, a lasting permission it leaves;
 * then, for money sent out to an address, whether the other side takes it on that network, as
 * Withdraw asks (networkQuestion); then a move nothing vouches for but its simulation, or one
 * that takes proof the owner is here.
 */
function warningOf(
  card: ActionCardWire,
  out: { readonly question: string | null; readonly lookalike: boolean },
): SheetModel["warning"] {
  const face = card.card;
  if (out.lookalike) return { icon: "alert", text: "Looks like an address you used before" };
  // Core's whole sentence of the loss is the details' first warning; at rest, three words.
  if (face.warning) return { icon: "alert", text: "Lost for good" };
  if (face.leaves?.some((left) => !left.order)) return { icon: "key", text: "Leaves a permission" };
  if (out.question) return { icon: "network", text: out.question };
  if (face.checks) return { icon: "shield", text: face.checks.checked };
  if (card.takesProof) return { icon: "key", text: "Checks it's you" };
  return null;
}

/** What a sheet already says at rest, so its details never say it again. */
interface SaidAtRest {
  /** The caption, sub line and gain, as words. */
  readonly words: string;
  /** What the move gives: a bet sold names its shares in the caption. */
  readonly pays: boolean;
  /** What it gets: the sub line names it, or where money coming back lands. */
  readonly gets: boolean;
  /** Its gain or loss so far. */
  readonly gain: boolean;
}

/** A plan's leg row says both sides of its exchange: "Nvidia $1,800, about 10.3 NVDA". */
const LEG_SAYS: SaidAtRest = { words: "", pays: true, gets: true, gain: false };

/**
 * Everything else the tap agrees to, said once each: core's own lines (what it gives, gets, costs
 * and lets) where the face's figures don't already say them, then every figure the rest of the
 * sheet doesn't, and the face's sentences (a warning, what it leaves, its fine print).
 */
function detailsOf(
  card: ActionCardWire,
  amount: string,
  takesProof: boolean,
  said: SaidAtRest,
): DetailRow[] {
  const face = card.card;
  // Money moved between networks says both: which network's money it spends, and where it lands.
  const route = face.scene?.kind === "route" ? face.scene : null;
  const rows: DetailRow[] = [
    ...(route ? [{ label: "Route", value: `${route.from} to ${route.to}` }] : []),
    ...linesOf(card.lines, face.figures, said),
  ];
  rows.push(...figureRows(face, amount, rows, said));
  // The amount's own condition ("back, if it all closes") rides the figure that says the amount;
  // a face with no such figure says it with the amount, so an estimate never loses what it holds
  // on (codex on #34: a close can fill only part of its size).
  if (face.note && !face.figures.some((figure) => figure.value.includes(AMOUNT)))
    rows.push({ label: "Amount", value: `${amount} ${face.note}` });
  const sentence = (value: string | null | undefined, label: string, strong = false) => {
    if (value) rows.push({ label, value, prose: true, ...(strong ? { strong: true } : {}) });
  };
  sentence(face.warning, "Warning", true);
  for (const left of face.leaves ?? [])
    sentence(left.says, left.order ? "Leaves an order" : "Leaves", !left.order);
  sentence(face.buysFirst, "Also buys");
  sentence(face.checks?.why, face.checks?.checked ?? "Checked");
  if (face.checks?.unchecked) sentence(face.checks.unchecked.says, face.checks.unchecked.heading);
  if (takesProof) sentence(card.proofWhy ?? "Allowing this checks it's you first.", "Proof");
  sentence(face.finePrint, "Note");
  return rows;
}

/**
 * Core's lines a sheet's details need: what it gives, when no figure of the face says it (the
 * face's own figure for it is the venue's words for the same thing, "Size 0.01627 BTC"); what it
 * gets, when no figure or the sheet at rest says it, or else only the bound it is held to ("at
 * least 1.4154 NVDAx"), unless a figure of the face says that bound itself; and every other line
 * whole (what it costs, where it sends, what it lets).
 */
function linesOf(
  lines: readonly { readonly label: string; readonly value: string }[],
  figures: readonly Figure[],
  said: SaidAtRest,
): DetailRow[] {
  const getting = figures.find((figure) => figure.role === "gets");
  const pays = said.pays || figures.some((figure) => figure.role === "pays");
  const gets = said.gets || getting !== undefined;
  return lines.flatMap((line): DetailRow[] => {
    if (line.label === "You give" && pays) return [];
    if (line.label !== "You get" || !gets) return [lineRow(line)];
    if (getting && bounded(getting)) return [];
    const bound = /(?:^|,\s+)(at (?:least|most))\s+(.+)$/u.exec(line.value);
    if (!bound) return [];
    const [, words, value] = bound;
    return [{ label: words!.charAt(0).toUpperCase() + words!.slice(1), value: value! }];
  });
}

/** Whether a figure says a bound rather than an estimate: "You sell, up to", "You get, at least". */
const bounded = (figure: Figure) => (sureOf(figure) ?? "about") !== "about";

/**
 * A face's own figures past what the sheet at rest and the rows before them say (its price, the
 * worst price it is held to, what it costs), and either side the sheet doesn't name, with its
 * bound ("You sell, up to 310 shares"). The amount's own note, what it holds on ("at least, if
 * all 310 sell"), goes with the figure that says the amount; with none, the hero says it. Each
 * said once: one a row before it already says is left out.
 */
function figureRows(
  face: CardFace,
  amount: string,
  before: readonly DetailRow[],
  said: SaidAtRest,
): DetailRow[] {
  const rows: DetailRow[] = [];
  for (const figure of face.figures) {
    // A side said at rest is said, but for the bound it is held to ("You sell, up to"), which is
    // the details'; so is the hero's amount.
    const side = figure.role === "pays" ? said.pays : figure.role === "gets" ? said.gets : false;
    if ((figure.tone && said.gain) || (side && !bounded(figure))) continue;
    const value = figure.value.replaceAll(AMOUNT, amount);
    if (value === amount && !bounded(figure)) continue;
    if (said.words.includes(value)) continue;
    if ([...before, ...rows].some((row) => saysAlready(row, figure.label, value))) continue;
    const worth = figure.note && figure.note !== amount ? figure.note : null;
    const note = figure.value.includes(AMOUNT) ? (face.note ?? null) : null;
    const besides = [worth, note].filter(Boolean).join(", ");
    rows.push({
      label: figure.label,
      value: besides ? `${value} (${besides})` : value,
      ...(isAddress(value) ? { address: true } : {}),
      ...(figure.tone ? { tone: figure.tone } : {}),
    });
  }
  return rows;
}

/** One of core's lines as a detail: an address is drawn to be checked, a permission stands out. */
function lineRow({ label, value }: { readonly label: string; readonly value: string }): DetailRow {
  return {
    label,
    value,
    ...(isAddress(value) ? { address: true } : {}),
    ...(label === "Lets" ? { strong: true } : {}),
  };
}

/**
 * Whether a row already says a figure: the same label and value, or a line of core's that names
 * both ("Costs: $0.25 price impact" says "Price impact: $0.25").
 */
function saysAlready(row: DetailRow, label: string, value: string): boolean {
  if (row.label === label && row.value === value) return true;
  const words = row.value.toLowerCase();
  return words.includes(value.toLowerCase()) && words.includes(label.toLowerCase());
}

/** The words a sheet may say at rest, buttons and all (direction.md 7.7). */
const WORDS_AT_REST = 12;
/** Decline, and Hold to buy. */
const BUTTON_WORDS = 4;
const wordCount = (text: string | null | undefined) =>
  text ? text.split(/\s+/u).filter(Boolean).length : 0;

/** Words cut to `room` of them (one at least), with an ellipsis where they were cut. */
function cutTo(words: string, room: number): string {
  const each = words.split(/\s+/u).filter(Boolean);
  const keep = Math.max(1, room);
  return each.length > keep ? `${each.slice(0, keep).join(" ")}…` : each.join(" ");
}

/**
 * A bet's caption as direction.md 5 draws one, "Sell Fed cut, Yes": its verb, its market's name
 * cut to what the sheet's word budget leaves, and its side. The whole question is the first row
 * of its details.
 */
function betCaption(verb: string, market: string, side: string | null, others: number): string {
  const room = WORDS_AT_REST - BUTTON_WORDS - others - 1 - (side ? 1 : 0);
  const name = cutTo(market, room);
  return side ? `${verb} ${name}, ${side}` : `${verb} ${name}`;
}

/**
 * Each whole address a card's money leaves to, from core's own To lines: core names one only for
 * money that leaves the owner (sentTo in core's money/effect.ts), several joined by "and".
 */
function sentTo(lines: readonly { readonly label: string; readonly value: string }[]): string[] {
  return lines.flatMap(({ label, value }) =>
    label === "To" ? value.split(/\s+and\s+/u).filter(isAddress) : [],
  );
}

/** The same addresses once each: an EVM address in any case is one address. */
function once(addresses: readonly string[]): string[] {
  const key = (address: string) => (address.startsWith("0x") ? address.toLowerCase() : address);
  return addresses.filter(
    (address, index) => addresses.findIndex((other) => key(other) === key(address)) === index,
  );
}

/** An address as a sheet names it at rest: its first six and last four characters. */

/**
 * Money sent to an address with nothing back (direction.md 5, "Send to a new address"): captioned
 * by where it goes, "Send to 0x3dF4…cFF3", with what leaves and its network on the sub line,
 * since money sent on the wrong network is lost: "USDC, MON on Monad", and Withdraw's question of
 * whether the other side takes it there. Read from core's own lines (You send, To) and the
 * network its run is pinned to; null for any other move.
 */
function sendOf(card: ActionCardWire): {
  readonly caption: string;
  readonly sub: string;
  readonly question: string | null;
} | null {
  if (card.flow === "back" || card.card.figures.some((figure) => figure.role === "gets"))
    return null;
  const to = card.lines.find(({ label, value }) => label === "To" && isAddress(value))?.value;
  const sent = card.lines.find(({ label }) => label === "You send" || label === "You give");
  if (!to || !sent) return null;
  const first = captionOf(card.card.title).split(" ")[0] ?? "";
  const verb = SUMMARY_VERBS[first] || MORE_VERBS[first] ? first : "Send";
  const coins = [
    ...new Set(
      sent.value
        .replace(/\([^)]*\)/gu, "")
        .split(/,|\band\b/u)
        .map((part) => part.trim().split(/\s+/u).at(-1) ?? "")
        .filter(Boolean),
    ),
  ];
  const network = card.details.network;
  return {
    caption: `${verb} to ${shortAddress(to)}`,
    sub: `${coins.join(", ")}${network ? ` on ${network}` : ""}`,
    question: network ? networkQuestion(null, coins.join(", "), network) : null,
  };
}

/** How many words of a bet's market its title says at rest; the details say it whole. */
const MARKET_WORDS = 8;

/**
 * Where money coming back lands, from core's own You get line ("about $573.34 in your exchange
 * cash"), as the sheet says it under the amount: "back to your exchange cash". Null for money
 * that doesn't come back, or a line that doesn't say where.
 */
export function landsIn(card: ActionCardWire): string | null {
  if (card.flow !== "back") return null;
  const gets = card.lines.find(({ label }) => label === "You get")?.value;
  const where = gets ? /\bin (your \S.*)$/u.exec(gets)?.[1] : undefined;
  return where ? `back to ${where}` : null;
}

/**
 * The line under a single move's figure, drawn rather than said (see SheetModel.scene): what
 * money coming back has made or lost, alone ("+$73.47 gain"), never beside the mark of where it
 * lands, which read as the gain being what lands there; a coin into an app as the coin's mark and
 * what goes in, then the app's and what comes back ("(MON) 60 MON -> (K) 60 sMON"). Empty for any
 * other, and for money coming back with nothing made, whose line says where it lands in words.
 */
function sceneOf({
  mark,
  coin,
  lands,
  venue,
  gain,
  gets,
}: {
  readonly mark: MoneyCardMark;
  readonly coin: { readonly mark: MoneyCardMark; readonly said: string } | null;
  readonly lands: string | null;
  readonly venue: ActionCardWire["venue"];
  readonly gain: { readonly value: string; readonly label: string } | null;
  /** What comes back, as the sub line says it. */
  readonly gets: string | null;
}): ScenePart[] {
  if (lands)
    return gain
      ? [{ text: gain.value, strong: true, tail: gain.label }, landingOf(lands, venue)]
      : [];
  if (coin && gets)
    return [
      { mark: coin.mark, text: shortQuantity(coin.said) },
      { mark, text: gets },
    ];
  return [];
}

/**
 * Where money coming back lands, as a scene's last piece: drawn by its place's mark where the
 * words name the venue ("back to your <venue> cash" is "(V) cash"), else in its words.
 */
function landingOf(lands: string, venue: ActionCardWire["venue"]): ScenePart {
  const where = lands.replace(/^back to (?:your\s+)?/u, "");
  const place = appListing(venue)?.name;
  const at = place ? where.toLowerCase().indexOf(place.toLowerCase()) : -1;
  if (!place || at < 0) return { text: where };
  const rest = `${where.slice(0, at)} ${where.slice(at + place.length)}`
    .replace(/\s+/gu, " ")
    .trim();
  return { mark: { kind: "integration", integration: venue }, text: rest || place };
}

/**
 * A transaction built for an app (its face wears the app's mark) drawn as what goes where: the
 * coin it gives, then the app, "MON to Kintsu", where Auni has the coin's art. Null otherwise.
 */
function coinGiven(face: CardFace): { readonly mark: MoneyCardMark; readonly said: string } | null {
  const gives = face.figures.find((figure) => figure.role === "pays");
  if (!face.logo || !gives) return null;
  const coin = gives.value.trim().split(/\s+/u).at(-1) ?? "";
  const src = coinArt(coin);
  return src
    ? {
        mark: { kind: "image", src, fallback: { kind: "initials", name: coin } },
        said: gives.value,
      }
    : null;
}

/** A sheet for one money move. `withdrawal` is a withdrawal's review, once read. */
function actionSheet(card: ActionCardWire, withdrawal?: WithdrawalWire["review"]): SheetModel {
  const face = card.card;
  const units = BigInt(card.amount.baseUnits);
  const amount = usd(units, card.amount.currency.decimals);
  const money = units > 0n;
  const pick = face.pick;
  const verbs = verbsOf(captionOf(face.title));
  // A move that moves no money (a stop it sets) is about its one figure.
  const lone = face.figures.find((figure) => !figure.role);
  const hero = money
    ? { value: amount, qualifier: qualifierOf(card.flow), money: true }
    : { value: lone?.value ?? captionOf(face.title), qualifier: null, money: Boolean(lone) };
  const send = withdrawal || pick ? null : sendOf(card);
  const verbWord = captionOf(face.title).split(" ")[0] ?? "";
  // A bet's title leads with what it does, as every sheet's does ("Buy Nvidia", "Stake with
  // Kintsu"), its market short and set apart, as its receipt names it, so the verb reads as the
  // verb: "Sell “Fed cut rates in December”" (2026-12-03 council: the market alone was the title
  // and the verb fell to the grey line). Its whole question is the details' first row. Which side,
  // and for a sale how many shares, as core's own line says what it gives, is the line under its
  // money: "310 Yes shares".
  const gives = card.lines.find(({ label }) => label === "You give")?.value;
  const sells = Boolean(pick?.tag && card.flow === "back" && gives);
  const bet = pick?.tag ? (sells ? gives! : `${pick.tag} shares`) : null;
  const market =
    pick && bet ? `${verbWord} \u201c${cutTo(marketName(pick.name), MARKET_WORDS)}\u201d` : null;
  // A coin drawn as a mark is said once: "Stake 60 MON with Kintsu" reads "Stake with Kintsu".
  const coin = send || pick ? null : coinGiven(face);
  const titled = captionOf(face.title);
  const plain = send
    ? send.caption
    : (market ??
      (coin
        ? titled
            .replace(coin.said, "")
            .replace(/\s{2,}/gu, " ")
            .trim()
        : titled));
  // Money coming back says where it lands ("back to your exchange cash"); else the other side.
  const lands = send || pick ? null : landsIn(card);
  const side =
    money && !send && !pick && !lands ? sideOf(face.figures, amount, card.flow, plain) : null;
  // What it has made or lost so far: under the figure of money coming back, in place of where it
  // lands, which its details say.
  const toned = face.figures.find((figure) => figure.tone);
  const gain = toned ? { value: toned.value, label: toned.label.toLowerCase() } : null;
  // A bet's line under its money: which side, and how many shares a sale gives ("310 Yes shares").
  let sub =
    send?.sub ??
    (market
      ? bet
      : lands
        ? gain
          ? null
          : lands
        : money
          ? subOf(face.figures, amount, card.flow, plain)
          : (lone?.label ?? null));
  // What its receipt row is titled while it settles: the bet whole, as its row has room for.
  const asked =
    pick && !market
      ? betCaption(
          verbWord,
          marketName(pick.name),
          pick.tag,
          wordCount(hero.qualifier) + 1 + wordCount(subOf(face.figures, amount, card.flow)),
        )
      : plain;
  const caption = pick && !bet ? asked : plain;
  const network = withdrawal ? NETWORKS[withdrawal.network].name : null;
  const warning = warningOf(card, {
    question:
      withdrawal && network
        ? networkQuestion(withdrawal.destination, "USDC", network)
        : (send?.question ?? null),
    lookalike: Boolean(withdrawal?.lookalike),
  });
  const takesProof = card.takesProof === true || withdrawal?.newAddress === true;
  const said: SaidAtRest = {
    words: [caption, sub, gain?.value].filter(Boolean).join(" "),
    // What the owner gives is said at rest only if the sub line said it whole: one it cut
    // ("12.3 TSLA" for 12.34567) is said again, exactly, in the details.
    pays: sells || (side?.role === "pays" && shortQuantity(side.value) === side.value),
    // The same for what it gets: an estimate cut at rest ("1.43 NVDA") is said whole in the
    // details, so the quote itself is always one tap away (codex on #34).
    gets: Boolean(lands) || (side?.role === "gets" && shortQuantity(side.value) === side.value),
    gain: gain !== null,
  };
  const details = detailsOf(card, amount, takesProof, said);
  if (withdrawal && network) {
    // The network sits at rest: money sent on the wrong one is lost.
    sub = `USDC on ${network}`;
    // Moved between networks, it lands less the bridge's fee, as the bridge quoted it.
    const { lands: landing } = withdrawalDetails(card);
    details.unshift(
      { label: "To", value: withdrawal.address, address: true },
      { label: "Network", value: network },
      ...(landing ? [{ label: "Lands", value: `About ${landing}` }] : []),
    );
    if (withdrawal.lookalike)
      details.unshift({
        label: "Careful",
        value: `This looks like ${withdrawal.lookalike}, an address you sent to before, but the middle is different. Check every character.`,
        prose: true,
        strong: true,
      });
  }
  const named = (words: string) =>
    [said.words, lands ?? "", ...details.map((row) => row.value)].some((text) =>
      text.toLowerCase().includes(words.toLowerCase()),
    );
  const venue = appListing(card.venue)?.name;
  if (venue && !named(venue)) details.push({ label: "Via", value: venue });
  // A bet's whole question leads its details, unless its title already asks it whole.
  if (pick && caption !== pick.name)
    details.unshift({ label: "Market", value: pick.name, prose: true });
  const to = once([...sentTo(card.lines), ...(withdrawal ? [withdrawal.address] : [])]);
  const mark = cardMark(card);
  const marks: SheetMark[] = coin ? [coin.mark, mark] : [mark];
  // What a simulation saw is the sub line, when that is a side of the exchange.
  const seen = Boolean(face.checks) && side !== null && sub !== null;
  const scene = sceneOf({
    mark,
    coin,
    lands,
    venue: card.venue,
    gain,
    gets: side?.role === "gets" ? sub : null,
  });
  return {
    id: card.id,
    kind: "action",
    target: card.actionReference,
    marks,
    captionMarks: marks.filter((each) => !scene.some((part) => part.mark === each)),
    caption,
    hero,
    sub,
    scene,
    seen,
    gain,
    to,
    legs: [],
    warning,
    // Where it runs, unless the sheet already names it ("back to your exchange cash").
    context: pick || !face.context || named(face.context) ? null : face.context,
    details,
    ...verbs,
    commit: "hold",
    tapLabel: face.action.replaceAll(AMOUNT, amount),
    receipt: {
      title: face.receipt.title,
      amount: face.receipt.amount === null || !money ? null : amount,
    },
    asked,
    aria: [
      caption,
      hero.qualifier ? `${hero.qualifier} ${hero.value}` : hero.value,
      sub ?? lands,
      gain ? `${gain.value} ${gain.label}` : null,
      ...to.map((address) => `to ${address}`),
      warning?.text,
    ]
      .filter(Boolean)
      .join(", "),
    takesProof,
    proofWhy: card.proofWhy ?? null,
  };
}

/**
 * A market's question as the thing a caption names: "Will the Fed cut rates in December?" reads
 * "Fed cut rates in December". The whole question is the first item in its details.
 */
export function marketName(question: string): string {
  return question.replace(/^Will\s+(?:the\s+)?/iu, "").replace(/\?$/u, "");
}

/** A plan's leg by the name it goes by: its pick's name, else what its logo shows. */
const legName = (leg: ActionPlanCardWire["legs"][number]) =>
  leg.name ?? leg.logoName ?? captionOf(leg.card.title);

/** A leg's perp, as its own card would say it: "3x long". */
function perpRow(perp: NonNullable<ActionPlanCardWire["legs"][number]["perp"]>): DetailRow {
  return { label: "Position", value: perpTag(perp) };
}

/** "Nvidia and Tesla", "Nvidia, Tesla and Apple". */
function listed(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * A sheet for a plan: several moves, one tap, one total. It says one verb ("Buy Nvidia and
 * Tesla", Hold to buy) only when every leg does that; a plan that sells one thing and buys
 * another is captioned in core's own words, held to allow, and each leg says its own verb and
 * which way its money goes, so nothing on it reads as a buy that is a sale.
 */
function planSheet(card: ActionPlanCardWire): SheetModel {
  const decimals = card.legs[0]?.amount.currency.decimals ?? 6;
  const flow = headline(card.legs);
  const total = usd(sum(card.legs, flow), decimals);
  const each = card.legs.map((leg) => ({
    leg,
    verbs: verbsOf(captionOf(leg.card.title)),
    verb: captionOf(leg.card.title).split(" ")[0] ?? "",
  }));
  const shared = each.every(({ verbs }) => verbs.verb === each[0]?.verbs.verb)
    ? each[0]?.verbs
    : undefined;
  const verbs =
    shared && shared.verb !== "allow" ? shared : { verb: "allow", doing: "Working", done: "Done" };
  const one = verbs.verb !== "allow";
  const names = card.legs.map(legName);
  // Two or three picks read as themselves; more, or a mix, as the plan's own name.
  const caption = one && names.length <= 3 ? `${each[0]!.verb} ${listed(names)}` : card.title;
  const legs: SheetLeg[] = each.map(({ leg, verb }) => {
    const units = BigInt(leg.amount.baseUnits);
    return {
      key: leg.actionReference,
      name: legName(leg),
      mark: cardMark(leg),
      // Of a mix, money that comes back says so; of one verb, the caption already does.
      amount: one
        ? usd(units, decimals)
        : (amountLabel(units, decimals, leg.flow) ?? usd(units, decimals)),
      verb,
      units: leg.amount.baseUnits,
      decimals,
      flow: leg.flow,
    };
  });
  const details: DetailRow[] = [
    ...card.moves.map((move) => ({ label: "First", value: move.name, prose: true })),
    ...each.flatMap(({ leg }, index) => {
      const amount = usd(leg.amount.baseUnits, decimals);
      // Exactly: LEG_SAYS counts this row as saying both sides, so it must say them whole.
      const other = subOf(leg.card.figures, amount, leg.flow, "", true);
      const row: DetailRow = {
        label: one ? legName(leg) : `${legs[index]!.verb} ${legName(leg)}`,
        value: [legs[index]!.amount, other].filter(Boolean).join(", "),
        mark: cardMark(leg),
      };
      // Each leg's own terms, as its own card says them: a bet's whole question (its name may
      // be only its side, "Buy Yes"), what it gives and gets, the least a sale may bring back
      // and the worst price a bet may fill at (which its run is held to), and what it costs.
      const pick = leg.card.pick;
      const lines = linesOf(leg.lines, leg.card.figures, LEG_SAYS);
      const figures = figureRows(leg.card, amount, lines, LEG_SAYS);
      return [
        row,
        ...(pick ? [{ label: "Market", value: pick.name, prose: true }] : []),
        ...lines,
        ...figures,
        ...(leg.perp ? [perpRow(leg.perp)] : []),
      ];
    }),
    ...(card.paysWith ?? []).map((line) => ({ label: "Pays with", value: line, prose: true })),
    ...(card.costFigures ?? []),
    ...planPermissions(card).map(({ says, order }) => ({
      label: order ? "Leaves an order" : "Leaves",
      value: says,
      prose: true,
      strong: !order,
    })),
    ...(card.buysFirst ? [{ label: "Also buys", value: card.buysFirst, prose: true }] : []),
    ...(card.pricedLater ? [{ label: "Later", value: card.pricedLater, prose: true }] : []),
  ];
  const leaves = planPermissions(card).some(({ order }) => !order);
  const warning = card.legs.some((leg) => leg.card.warning)
    ? { icon: "alert" as const, text: "Can lose money" }
    : leaves
      ? { icon: "key" as const, text: "Leaves a permission" }
      : null;
  const qualifier = flow === "back" ? "about" : null;
  const to = once(card.legs.flatMap((leg) => sentTo(leg.lines)));
  return {
    id: card.id,
    kind: "plan",
    target: card.proposalId,
    marks: legs.slice(0, 3).map((leg) => leg.mark),
    // Its split draws each pick's mark beside its money, so the caption wears none.
    captionMarks: [],
    caption,
    hero: { value: total, qualifier, money: true },
    sub: null,
    scene: [],
    seen: false,
    gain: null,
    to,
    legs,
    warning,
    context: null,
    details,
    ...verbs,
    commit: "hold",
    tapLabel: card.action.replaceAll(AMOUNT, total),
    receipt: {
      title: verbs.verb === "allow" ? card.title : `${verbs.done} ${listed(names)}`,
      amount: total,
    },
    asked: caption,
    aria: [
      caption,
      qualifier ? `${qualifier} ${total}` : total,
      legs.map((leg) => `${one ? "" : `${leg.verb} `}${leg.name} ${leg.amount}`).join(", "),
      ...to.map((address) => `to ${address}`),
      warning?.text,
    ]
      .filter(Boolean)
      .join(", "),
    takesProof: false,
    proofWhy: null,
  };
}

/**
 * A sheet for an ask, a change to Auni rather than money. One that lets money move unasked (an
 * Auto budget) takes the same hold as a move; any other is one tap.
 */
function askSheet(card: AskCardWire): SheetModel {
  if (card.ask === "request_secret") return secretSheet(card);
  const summary = askSummary(card.summary);
  const budget = card.lines.find(({ label }) => label === ASK_LINE.budget);
  const lines = card.lines.filter((line) => line !== budget);
  const money = card.ask === "set_thread_autonomy";
  const app = card.app ? (appListing(card.app)?.name ?? card.app) : null;
  // "Save a routine: Friday check" is captioned by what it does, and its name is the big thing.
  const [head, named] = summary.includes(": ") ? summary.split(/:\s+/u, 2) : [summary, null];
  // An Auto budget is captioned by what it turns on; core's whole sentence leads its details.
  const caption = budget ? "Auto for this take" : (head ?? summary);
  const verbs = money
    ? { verb: "allow", doing: "Allowing", done: "Allowed" }
    : verbsOf(card.action);
  const mark: SheetMark =
    card.ask === "connect_app" && card.app
      ? { kind: "app", app: card.app, name: app ?? card.app }
      : { kind: "glyph", glyph: money ? "auto" : "routine" };
  const name = named ?? app ?? summary;
  const hero = budget
    ? { value: budget.value, qualifier: null, money: true }
    : { value: name, qualifier: null, money: false };
  return {
    id: card.id,
    kind: "ask",
    target: card.actionReference,
    marks: [mark],
    captionMarks: [mark],
    caption,
    hero,
    sub: budget ? "to spend unasked" : null,
    scene: [],
    seen: false,
    gain: null,
    to: [],
    legs: [],
    warning: null,
    context: budget ? summary : null,
    details: lines.map(({ label, value }) => ({ label, value, prose: value.length > 40 })),
    ...verbs,
    commit: money ? "hold" : "tap",
    tapLabel: card.action,
    receipt: { title: doneTitle(summary) ?? summary, amount: null },
    asked: summary,
    aria: [caption, hero.value].join(", "),
    takesProof: false,
    proofWhy: null,
  };
}

/**
 * A sheet asking for a secret: the app's mark, Auni's ask ("Paste your Elfa key"), and the key
 * it names as its one thing ("Elfa key"); its field is the sheet's body. Auni's sentence on why
 * is its one detail.
 */
function secretSheet(card: AskCardWire): SheetModel {
  const caption = secretTitle(card.summary);
  const name = caption.replace(/^Paste your /u, "");
  const app = card.app ? (appListing(card.app)?.name ?? card.app) : null;
  const why = card.lines.find(({ label }) => label === ASK_LINE.why)?.value ?? null;
  return {
    id: card.id,
    kind: "ask",
    target: card.actionReference,
    marks: card.app ? [{ kind: "app", app: card.app, name: app ?? card.app }] : [],
    captionMarks: [],
    caption,
    hero: { value: name.charAt(0).toUpperCase() + name.slice(1), qualifier: null, money: false },
    sub: null,
    scene: [],
    seen: false,
    gain: null,
    to: [],
    legs: [],
    warning: null,
    context: why,
    details: [],
    verb: "save",
    doing: "Saving",
    done: "Saved",
    commit: "tap",
    tapLabel: card.action,
    receipt: { title: `Saved your ${name}`, amount: null },
    asked: caption,
    aria: caption,
    takesProof: false,
    proofWhy: null,
  };
}

/** The sheet for any card the dock shows. */
export function sheetOf(
  card: ActionCardWire | ActionPlanCardWire | AskCardWire,
  withdrawal?: WithdrawalWire["review"],
): SheetModel {
  if (card.kind === "action_plan") return planSheet(card);
  if (card.kind === "ask") return askSheet(card);
  return actionSheet(card, withdrawal);
}
