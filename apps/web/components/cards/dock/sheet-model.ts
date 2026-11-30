import {
  AMOUNT,
  appListing,
  ASK_LINE,
  askSummary,
  formatExactUsd,
  NETWORKS,
  SUMMARY_VERBS,
  type ActionCardWire,
  type ActionPlanCardWire,
  type AskCardWire,
  type CardFace,
  type CardWire,
  type WithdrawalWire,
} from "@auni/shared";

import { cardMark, planPermissions, type MoneyCardMark } from "../money/action-card-content";
import { isAddress } from "../money/full-address";
import { headline, sum } from "../money/pick-money";
import { doneTitle } from "../ask-face";

/**
 * What a waiting card's sheet says, read from the card core sealed (direction.md 1 and 5): one
 * caption (what happens, to what), one big number, one line of the other side in its own unit,
 * at most one warning core flagged, and everything else one tap away in its details. Every word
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
  readonly amount: string;
}

export interface SheetModel {
  /** The card's own id. */
  readonly id: string;
  readonly kind: "action" | "plan" | "ask";
  /** What a tap allows or declines: the action's id, or the plan's proposal. */
  readonly target: string;
  readonly marks: readonly SheetMark[];
  /** The verb and the thing: "Buy Nvidia". */
  readonly caption: string;
  /** The one big thing: the money at stake, or for a move with none, its one figure. */
  readonly hero: {
    readonly value: string;
    /** Said muted before it when it's an estimate: "about", "at least". */
    readonly qualifier: string | null;
    /** A sum of money, drawn big; else words, drawn a size down. */
    readonly money: boolean;
  };
  /** The other side, in its own unit ("about 1.43 NVDA"), or a plan's legs. */
  readonly sub: string | null;
  readonly legs: readonly SheetLeg[];
  /** The one thing core flags that stays at rest, for the card's whole life. */
  readonly warning: { readonly icon: "key" | "alert" | "shield"; readonly text: string } | null;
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

/** Whether a card is one the dock shows while it waits: a money move, a plan, or an ask with a tap. */
export function docksIn(card: CardWire): card is ActionCardWire | ActionPlanCardWire | AskCardWire {
  if (card.kind === "action" || card.kind === "action_plan") return true;
  // A secret is typed into its own private field, in the thread, never tapped.
  return card.kind === "ask" && card.ask !== "request_secret";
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
 * The other side of the move, in its own unit (direction.md 5): what a buy gets ("about 1.43
 * NVDA"), what a sale, a close or a stake gives ("310 shares", "0.0163 BTC, 3x", "60 MON"). Only
 * "about" is said before it, since the hero is the estimate the owner weighs; a bound ("up to",
 * "at least") is the details'. A move with no exchange says its first figure ("Take-profit
 * $3,050.00").
 */
export function subOf(figures: readonly Figure[], amount: string, verb: string): string | null {
  const shown = figures.map((figure) => ({
    ...figure,
    value: figure.value.replaceAll(AMOUNT, amount),
  }));
  const pays = shown.find((figure) => figure.role === "pays");
  const gets = shown.find((figure) => figure.role === "gets");
  const other = [pays, gets].filter(
    (side): side is NonNullable<typeof side> => side !== undefined && side.value !== amount,
  );
  // Neither side is the dollars: a buy names what it gets, anything else what it gives.
  const side = other.length === 1 ? other[0] : other.length > 1 ? (verb === "buy" ? gets : pays) : null;
  if (side) {
    const short = shortQuantity(side.value);
    return sureOf(side) === "about" ? `about ${short}` : short;
  }
  const first = shown.find(
    (figure) => !figure.role && figure.value !== amount && !isAddress(figure.value),
  );
  return first ? `${first.label} ${first.value}` : null;
}

/**
 * A quantity as a sheet's sub line says it: its number to three significant figures, and whole
 * from 100 up ("1.4297 NVDA" reads "1.43 NVDA", "0.01627 BTC, 3x" reads "0.0163 BTC, 3x"). One
 * not led by a number reads as it is. The exact figure is in the details.
 */
export function shortQuantity(value: string): string {
  const match = /^(\d[\d,]*(?:\.\d+)?)(.*)$/su.exec(value);
  if (!match) return value;
  const number = Number(match[1]!.replaceAll(",", ""));
  if (!Number.isFinite(number)) return value;
  const short =
    number >= 100
      ? Math.round(number).toLocaleString("en-US")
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
 * The one warning a sheet keeps at rest, most serious first: money the move would lose for good,
 * a lasting permission it leaves, a move nothing vouches for but its simulation, or one that
 * takes proof the owner is here.
 */
function warningOf(card: ActionCardWire): SheetModel["warning"] {
  const face = card.card;
  if (face.warning) return { icon: "alert", text: face.warning };
  if (face.leaves?.some((left) => !left.order)) return { icon: "key", text: "Leaves a permission" };
  if (face.checks) return { icon: "shield", text: face.checks.checked };
  if (card.takesProof) return { icon: "key", text: "Checks it's you" };
  return null;
}

/**
 * Everything else the tap agrees to, each whole: core's own lines (what it gives, gets, costs
 * and lets), then every figure the hero and sub line don't already say, and the face's notes.
 */
function detailsOf(card: ActionCardWire, amount: string): DetailRow[] {
  const face = card.card;
  const rows: DetailRow[] = card.lines.map(({ label, value }) => ({
    label,
    value,
    ...(label === "Lets" ? { strong: true } : {}),
  }));
  for (const figure of face.figures) {
    if (figure.role) continue;
    const value = figure.value.replaceAll(AMOUNT, amount);
    if (rows.some((row) => row.label === figure.label && row.value === value)) continue;
    rows.push({
      label: figure.label,
      value: figure.note ? `${value} (${figure.note})` : value,
      ...(isAddress(value) ? { address: true } : {}),
      ...(figure.tone ? { tone: figure.tone } : {}),
    });
  }
  const said = (value: string | null | undefined, label: string, strong = false) => {
    if (value) rows.push({ label, value, prose: true, ...(strong ? { strong: true } : {}) });
  };
  said(face.warning, "Warning", true);
  for (const left of face.leaves ?? [])
    said(left.says, left.order ? "Leaves an order" : "Leaves", !left.order);
  said(face.buysFirst, "Also buys");
  said(face.finePrint, "Note");
  said(face.checks?.why, face.checks?.checked ?? "Checked");
  if (face.checks?.unchecked) said(face.checks.unchecked.says, face.checks.unchecked.heading);
  if (card.takesProof) said(card.proofWhy ?? "Allowing this checks it's you first.", "Proof");
  return rows;
}

/** A sheet for one money move. `withdrawal` is a withdrawal's review, once read. */
function actionSheet(card: ActionCardWire, withdrawal?: WithdrawalWire["review"]): SheetModel {
  const face = card.card;
  const units = BigInt(card.amount.baseUnits);
  const amount = usd(units, card.amount.currency.decimals);
  const money = units > 0n;
  const pick = face.pick;
  const caption = pick
    ? `${captionOf(face.title)}: ${marketName(pick.name)}`
    : captionOf(face.title);
  const verbs = verbsOf(captionOf(face.title));
  // A move that moves no money (a stop it sets) is about its one figure.
  const lone = face.figures.find((figure) => !figure.role);
  const hero = money
    ? { value: amount, qualifier: qualifierOf(card.flow), money: true }
    : { value: lone?.value ?? captionOf(face.title), qualifier: null, money: Boolean(lone) };
  let sub = money ? subOf(face.figures, amount, verbs.verb) : (lone?.label ?? null);
  let warning = warningOf(card);
  const details = detailsOf(card, amount);
  if (withdrawal) {
    const network = NETWORKS[withdrawal.network].name;
    // The network sits at rest: money sent on the wrong one is lost.
    sub = `USDC on ${network}`;
    if (withdrawal.lookalike)
      warning = { icon: "alert", text: "Looks like an address you used before" };
    else if (withdrawal.newAddress) warning = { icon: "key", text: "New address" };
    details.unshift(
      { label: "To", value: withdrawal.address, address: true },
      { label: "Network", value: network },
    );
    if (withdrawal.lookalike)
      details.unshift({
        label: "Careful",
        value: `This looks like ${withdrawal.lookalike}, an address you sent to before, but the middle is different. Check every character.`,
        prose: true,
        strong: true,
      });
  }
  const venue = appListing(card.venue)?.name;
  if (venue && !details.some((row) => row.value.includes(venue)))
    details.push({ label: "Via", value: venue });
  return {
    id: card.id,
    kind: "action",
    target: card.actionReference,
    marks: [cardMark(card)],
    caption,
    hero,
    sub,
    legs: [],
    warning,
    context: pick ? null : face.context,
    details: pick ? [{ label: "Market", value: pick.name, prose: true }, ...details] : details,
    ...verbs,
    commit: "hold",
    tapLabel: face.action.replaceAll(AMOUNT, amount),
    receipt: {
      title: face.receipt.title,
      amount: face.receipt.amount === null || !money ? null : amount,
    },
    asked: caption,
    aria: [
      caption,
      hero.qualifier ? `${hero.qualifier} ${hero.value}` : hero.value,
      sub,
      warning?.text,
    ]
      .filter(Boolean)
      .join(", "),
    takesProof: card.takesProof === true || withdrawal?.newAddress === true,
    proofWhy: card.proofWhy ?? null,
  };
}

/**
 * A market's question as the thing a caption names: "Will the Fed cut rates in December?" reads
 * "Fed cut rates in December". The whole question is the first item in its details.
 */
function marketName(question: string): string {
  return question.replace(/^Will\s+(?:the\s+)?/iu, "").replace(/\?$/u, "");
}

/** A plan's leg by the name it goes by: its pick's name, else what its logo shows. */
const legName = (leg: ActionPlanCardWire["legs"][number]) =>
  leg.name ?? leg.logoName ?? captionOf(leg.card.title);

/** "Nvidia and Tesla", "Nvidia, Tesla and Apple". */
function listed(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** A sheet for a plan: several moves, one tap, one total. */
function planSheet(card: ActionPlanCardWire): SheetModel {
  const decimals = card.legs[0]?.amount.currency.decimals ?? 6;
  const flow = headline(card.legs);
  const total = usd(sum(card.legs, flow), decimals);
  const verbs = verbsOf(card.action);
  const names = card.legs.map(legName);
  // Two or three picks read as themselves; more as the plan's own name.
  const caption =
    names.length <= 3 && verbs.verb !== "allow"
      ? `${card.action.split(" ")[0]} ${listed(names)}`
      : card.title;
  const legs: SheetLeg[] = card.legs.map((leg) => ({
    key: leg.actionReference,
    name: legName(leg),
    mark: cardMark(leg),
    amount: usd(leg.amount.baseUnits, decimals),
  }));
  const details: DetailRow[] = [
    ...card.moves.map((move) => ({ label: "First", value: move.name, prose: true })),
    ...card.legs.map((leg) => {
      const amount = usd(leg.amount.baseUnits, decimals);
      const other = subOf(leg.card.figures, amount, verbsOf(captionOf(leg.card.title)).verb);
      return {
        label: legName(leg),
        value: [amount, other].filter(Boolean).join(", "),
        mark: cardMark(leg),
      };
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
    ? { icon: "alert" as const, text: "Can lose money for good" }
    : leaves
      ? { icon: "key" as const, text: "Leaves a permission" }
      : null;
  const qualifier = flow === "back" ? "about" : null;
  return {
    id: card.id,
    kind: "plan",
    target: card.proposalId,
    marks: legs.slice(0, 3).map((leg) => leg.mark),
    caption,
    hero: { value: total, qualifier, money: true },
    sub: null,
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
      legs.map((leg) => `${leg.name} ${leg.amount}`).join(", "),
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
    caption,
    hero,
    sub: budget ? "to spend unasked" : null,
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

/** The sheet for any card the dock shows. */
export function sheetOf(
  card: ActionCardWire | ActionPlanCardWire | AskCardWire,
  withdrawal?: WithdrawalWire["review"],
): SheetModel {
  if (card.kind === "action_plan") return planSheet(card);
  if (card.kind === "ask") return askSheet(card);
  return actionSheet(card, withdrawal);
}
