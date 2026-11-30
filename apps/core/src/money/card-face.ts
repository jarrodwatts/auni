import {
  AMOUNT,
  formatExactUsd,
  isAsk,
  LETS_LINE,
  permissionsSaid,
  SUMMARY_VERBS,
  type ActionCardWire,
  type CardFace,
} from "@auni/shared";

import type { ActionRow } from "../db/schema.ts";
import type { AppLogo } from "./app-logo.ts";
import { LINES, sentTo, unpinnedGrant, type Cost, type Effect } from "./effect.ts";
import { feeLabel } from "./format.ts";
import { lostSaid } from "./gone-for-good.ts";
import { moneyOf, type ActionPreview } from "./recipe.ts";
import { parseUnits } from "./usd.ts";

// What a money card says (see CardFace in @auni/shared), for the moves core makes itself: a
// trade, a withdrawal, a transaction the agent built for an app it named, and the plain face of
// any move that writes none of its own. An app's move writes its face in its own folder. No
// face types a dollar figure of the card's amount: it says AMOUNT where the amount goes, and
// fillFace puts in the amount core priced.

type Figure = CardFace["figures"][number];

/** A face's figures, in order, without those that have nothing to say. */
export function figures(...entries: readonly (Figure | null)[]): Figure[] {
  return entries.filter((entry): entry is Figure => entry !== null && !!entry.value);
}

function sentence(...parts: readonly (string | null)[]): string | null {
  return parts.filter(Boolean).join(" ") || null;
}

/** What a face needs to know of the card it is written for, beyond its own numbers. */
interface Said {
  /** Core's plain sentence for the move. */
  readonly summary: string;
  /** Whether the card moves any money: one that moves none says no amount anywhere. */
  readonly moves: boolean;
}

/** What a face is told of the preview it is written for (see Said). */
function saidOf(preview: Pick<ActionPreview, "summary" | "amountUsd" | "details">): Said {
  const money = moneyOf({ amountUsd: preview.amountUsd, details: preview.details ?? {}, run: {} });
  return { summary: preview.summary, moves: parseUnits(money?.usd ?? "0", 6) !== 0n };
}

/** A preview with the face `write` gives it, told what its card says of its money (see Said). */
export function withFace(preview: ActionPreview, write: (said: Said) => CardFace): ActionPreview {
  return { ...preview, card: write(saidOf(preview)) };
}

/** A buy or a sale of a token or a tokenized stock, as the swap priced it. */
export interface TradeTerms {
  readonly side: "buy" | "sell";
  /** The token's ticker: "NVDAx", "JUP". */
  readonly symbol: string;
  /**
   * What a token that isn't a stock is called, which the card says with its symbol beside it
   * ("Tether Gold", "XAUt0 on Monad"); absent or null for one that goes by its symbol.
   */
  readonly name?: string | null;
  /** The service it goes through, by its own name. */
  readonly through?: string | null;
  /**
   * A tokenized stock reads as shares of the company, by its name with its ticker beside it,
   * whichever chain it settles on: "Coinbase", "COIN".
   */
  readonly stock: { readonly company: string; readonly ticker: string } | null;
  /** Auni's key ("monad", "solana"), or the chain's own name for any other. */
  readonly chain: string;
  /** A buy's estimate of the tokens it gets: "0.27"; a sell's with no worst case, named: "1.75 USDT". */
  readonly receive: string | null;
  /** Tokens going out: a sell's, or what a buy pays when it isn't dollars: "1.5 NVDAx". */
  readonly selling: string | null;
  /** A sell's worst case: "$48.10", or "48.1 USDC". */
  readonly atLeast: string | null;
  /** One token's price now: "$184.20". */
  readonly price: string | null;
  /** What it costs, each part said apart: its network fee, and what it loses to the market. */
  readonly costs: readonly Cost[];
}

const CHAINS: Record<string, string> = { monad: "Monad", solana: "Solana" };

/**
 * Each cost by its own name, as a card says it, on a lone card or a plan alike: "Price impact
 * $0.25", "Network fee $0.02".
 */
export function costFigures(costs: readonly Cost[]): { label: string; value: string }[] {
  return costs.map(({ label, usd }) => ({
    label: label.charAt(0).toUpperCase() + label.slice(1),
    value: feeLabel(usd),
  }));
}

export function tradeFace(terms: TradeTerms, said: Pick<Said, "moves">): CardFace {
  // A tokenized stock reads as the company; its token ticker ("NVDAx") means nothing to a person.
  const name = terms.stock?.company ?? terms.name ?? terms.symbol;
  const chain = CHAINS[terms.chain] ?? terms.chain;
  // Which chain a stock settles on is plumbing; a person owns the stock, which its ticker names.
  const context = terms.stock
    ? `${terms.stock.ticker}, a tokenized stock`
    : terms.name
      ? `${terms.symbol} on ${chain}`
      : `On ${chain}`;
  const price = terms.price;
  const via = terms.through ? { label: "Via", value: terms.through } : null;
  const costs = costFigures(terms.costs);
  // A stock is counted in its own ticker ("1.43 NVDA"), as a person owns it, never its token's.
  const unit = terms.stock?.ticker ?? terms.symbol;
  const selling =
    terms.selling && terms.stock && terms.selling.endsWith(` ${terms.symbol}`)
      ? `${terms.selling.slice(0, -terms.symbol.length)}${unit}`
      : terms.selling;
  if (terms.side === "sell") {
    return {
      title: `Sell ${name}`,
      // A sale that couldn't be priced has no amount to name, so it names what it sells.
      action: said.moves ? `Sell ${AMOUNT}` : `Sell ${name}`,
      working: `Selling ${name}`,
      context,
      figures: figures(
        selling ? { label: "You sell", value: selling, role: "pays" } : null,
        terms.atLeast
          ? { label: "You get, at least", value: terms.atLeast, role: "gets" }
          : terms.receive
            ? { label: "You get, about", value: terms.receive, role: "gets" }
            : null,
        price ? { label: "Price", value: price } : null,
        ...costs,
        via,
      ),
      finePrint: null,
      price,
      receipt: { title: `Sold ${name}`, detail: context, amount: "back" },
    };
  }
  const receive = terms.receive ? `${terms.receive} ${unit}` : null;
  return {
    title: `Buy ${name} for ${AMOUNT}`,
    action: `Buy ${AMOUNT}`,
    working: `Buying ${name}`,
    context,
    figures: figures(
      // A trade of one token for another pays in the token, not dollars.
      { label: "You pay", value: selling ?? AMOUNT, role: "pays" },
      receive ? { label: "You get, about", value: receive, role: "gets" } : null,
      price ? { label: "Price", value: price } : null,
      ...costs,
      via,
    ),
    finePrint: null,
    price,
    receipt: {
      title: `Bought ${name}`,
      detail: receive ? `About ${receive}` : context,
      amount: "spent",
    },
  };
}

/** Cash leaving Auni, as the withdrawal priced it. */
export interface WithdrawalTerms {
  /** The destination, shortened: "0x1a2B…fa0b". */
  readonly to: string;
  readonly network: string;
  /** When it lands: "In seconds", "In about a minute". */
  readonly arrives: string;
  /** What moving it between networks costs, taken from what arrives: "$0.07". */
  readonly fee: string | null;
}

/** Cash leaving Auni: where it goes, on which network, and when it gets there. */
export function withdrawalFace(terms: WithdrawalTerms, said: Pick<Said, "summary">): CardFace {
  return {
    title: said.summary,
    action: `Withdraw ${AMOUNT}`,
    working: "Sending it out",
    context: null,
    figures: figures(
      { label: "To", value: terms.to },
      { label: "Network", value: terms.network },
      { label: "Arrives", value: terms.arrives },
    ),
    // The SOL a withdrawal on Solana buys for its fee is said as every card's purchase of a
    // fee's coin is (fee-coin-said.ts), not here.
    finePrint: terms.fee ? `Includes a ${terms.fee} fee to move it between networks.` : null,
    receipt: {
      title: said.summary.replace(/^Withdraw\b/u, "Withdrew"),
      detail: `To ${terms.to}`,
      amount: null,
    },
  };
}

/** One token a transaction sends or gets: "18.97" "WPRL" "Wrapped Pearl" "$25.00". */
interface AppLeg {
  readonly amount: string;
  readonly symbol: string;
  readonly name: string | null;
  /** What it is worth at the market price; null when it has none. */
  readonly usd: string | null;
}

/**
 * A transaction the agent built for an app it named. The name, site and logo only dress the
 * card and are never checked; every number is the simulation's.
 */
export interface AppTerms {
  readonly app: string;
  /** Its site, bare: "example.org". */
  readonly site: string | null;
  readonly logo: AppLogo | null;
  /** The card the agent's word for it draws, when the simulation fits; null is the plain one. */
  readonly layout: "buy" | "sell" | "deposit" | "move" | null;
  readonly chain: string;
  /** Where a move lands: "Ethereum". */
  readonly toChain: string | null;
  readonly sends: readonly AppLeg[];
  readonly gets: readonly AppLeg[];
  /** One token's price as the trade pays it: "$1.318". */
  readonly price: string | null;
  /** What comes back against what goes, at market prices: "0.4% worse". */
  readonly vsMarket: string | null;
  /** The gas the wallet pays itself, in dollars: "$0.80". */
  readonly networkFee: string | null;
  /** A permission it leaves behind, as what it lets someone do: "0x1a2b…9f8e spend your USDC". */
  readonly leaves: string | null;
  /** Whose wallets what it sends goes to, as the simulation saw; empty when Auni can't name them. */
  readonly to: readonly string[];
  /** What the contract it calls is, where Auni can name it: "Kintsu's staking contract". */
  readonly via: string | null;
  /**
   * The contract (on Solana, the program) it calls, in full, so a misnamed app can be spotted
   * and the address checked before the tap. Null when it calls none of its own.
   */
  readonly contract: string | null;
  /** The title the app that read it gave, which names the card in any layout; null for none. */
  readonly title: string | null;
  /** A line from the app that read it, that no simulation shows; null for none. */
  readonly finePrint: string | null;
  /** Whether an app whose own contracts the transaction calls named it, and not the agent. */
  readonly vouched: boolean;
  /** The agent's own sentence about it, which nothing checked; null for none. */
  readonly note: string | null;
  /** The app of Auni's the agent's name is, which doesn't know this contract; null for none. */
  readonly unknownTo: string | null;
}

const leg = ({ amount, symbol }: AppLeg) => `${amount} ${symbol}`;

/**
 * What one token is worth, said beside it, or that Auni can't price it, where a card would
 * otherwise leave its worth to be guessed; several together aren't summed.
 */
const worth = (legs: readonly AppLeg[]) =>
  legs.length === 1 ? (legs[0]!.usd ?? "Auni can't price it") : null;

/**
 * A transaction the agent built for an app it named, in that app's colours. The
 * layout is core's, which drew it only when the simulation fit; every number
 * is the simulation's at market prices. A permission left behind is always said.
 */
export function appFace(terms: AppTerms, said: Said): CardFace {
  return {
    ...appWords(terms, said),
    ...(terms.title ? { title: terms.title } : {}),
    logo: logoOf(terms),
    ...(terms.vouched ? {} : { checks: checksOf(terms) }),
  };
}

/** The heading over what a simulation showed, on a card nothing else vouches for. */
const CHECKED = "Observed in simulation";
/** The heading over the agent's own sentence there, which says what it is before it is read. */
const UNCHECKED = "Auni's note (unverified)";

/**
 * What a card no app vouches for says of itself (see CardFace.checks): which of its words Auni
 * checked, the agent's sentence apart from them, and why it reads this way. The app's name is
 * the agent's word, so the line that uses it claims nothing about the app.
 */
function checksOf({ app, note, unknownTo }: AppTerms): NonNullable<CardFace["checks"]> {
  return {
    checked: CHECKED,
    unchecked: note ? { heading: UNCHECKED, says: note } : null,
    why: unknownTo
      ? `Auni's ${unknownTo} app doesn't know this contract, so Auni simulated it to show what it does.`
      : `No app for ${app} yet, so Auni simulated it to show what it does.`,
  };
}

/**
 * The app's own mark, which its card wears whatever the transaction trades: its logo, or with
 * none its name alone, so a stake and its unstake both wear the service's initial and never the
 * initials of the token each trades.
 */
function logoOf({ logo, app }: AppTerms): NonNullable<CardFace["logo"]> {
  return { src: logo?.src ?? null, inset: logo?.inset ?? false, name: app.slice(0, 40) };
}

function appWords(terms: AppTerms, said: Said): CardFace {
  const act = (verb: string) => (said.moves ? `${verb} ${AMOUNT}` : verb);
  const onChain = `${terms.app} on ${terms.chain}`;
  // A permission it leaves is said by withLeaves, as on every card.
  const safe = terms.leaves ? null : "It leaves nothing able to spend your money afterwards.";
  const fee = terms.networkFee ? `Network fee about ${terms.networkFee}.` : null;
  const via = sentence(terms.finePrint, terms.via ? `It goes through ${terms.via}.` : null);
  // The app's name may be the agent's word, so the contract it calls is said too, whole, to
  // catch a misnamed one: no app vouches for this card, so the owner may want to check it.
  const contract = terms.contract
    ? { label: terms.chain === "Solana" ? "Program" : "Contract", value: terms.contract }
    : null;
  const [sent, got] = [terms.sends[0], terms.gets[0]];
  // What leaves and arrives, as the simulation saw it. The card's amount is what leaves at
  // the listed prices (see leavesUsd), so the two can't disagree.
  const sends = (label: string) =>
    terms.sends.length
      ? {
          label,
          value: terms.sends.map(leg).join(", "),
          note: worth(terms.sends),
          role: "pays" as const,
        }
      : null;
  const gets = (label: string) =>
    terms.gets.length
      ? {
          label,
          value: terms.gets.map(leg).join(", "),
          note: worth(terms.gets),
          role: "gets" as const,
        }
      : null;
  if ((terms.layout === "buy" || terms.layout === "sell") && sent && got) {
    const buys = terms.layout === "buy";
    const name = buys ? (got.name ?? got.symbol) : (sent.name ?? sent.symbol);
    return {
      title: `${buys ? "Buy" : "Sell"} ${name}`,
      note: buys ? "to spend" : "to sell",
      action: act(buys ? "Buy" : "Sell"),
      working: `${buys ? "Buying" : "Selling"} ${name}`,
      context: onChain,
      figures: figures(
        { label: buys ? "You pay" : "You sell", value: leg(sent), role: "pays" },
        { label: "You get, about", value: leg(got), role: "gets" },
        terms.price ? { label: "Price", value: terms.price } : null,
        terms.vsMarket ? { label: "Vs market", value: terms.vsMarket } : null,
        terms.networkFee ? { label: "Network fee", value: terms.networkFee } : null,
        contract,
      ),
      finePrint: via,
      price: terms.price,
      receipt: buys
        ? { title: `Bought ${name}`, detail: `About ${leg(got)}`, amount: "spent" }
        : { title: `Sold ${name}`, detail: `About ${leg(got)} back`, amount: null },
    };
  }
  if (terms.layout === "deposit" && sent && got) {
    const title = `Put ${sent.symbol} into ${terms.app}`;
    return {
      title,
      note: "to put in",
      action: act("Put in"),
      working: `Putting ${sent.symbol} into ${terms.app}`,
      context: onChain,
      // Only what the simulation shows: whether it earns or can be taken out is the app's to say.
      figures: figures(sends("You put in"), gets("You get back"), contract),
      finePrint: sentence(safe, fee, via),
      receipt: { title, detail: onChain, amount: "spent" },
    };
  }
  if (terms.layout === "move" && sent && terms.toChain) {
    return {
      title: `Move ${sent.symbol} to ${terms.toChain}`,
      note: "to move",
      action: act("Move"),
      working: `Moving ${sent.symbol} to ${terms.toChain}`,
      context: terms.app,
      figures: figures(sends("You send"), gets("You get here"), contract),
      scene: { kind: "route", from: terms.chain, sends: leg(sent), to: terms.toChain },
      finePrint: sentence("Bridges usually take a few minutes to land.", fee, via),
      // Done here is sent on its way; the other chain has it a few minutes later.
      receipt: {
        title: `Sent ${sent.symbol} to ${terms.toChain}`,
        detail: "Usually lands in a few minutes",
        amount: "spent",
      },
    };
  }
  // Any other move is the agent's own title, with what goes and comes back beside their worth.
  // One that sends with nothing back says where to, or that nothing comes back: it is what the
  // simulation saw, and why a tap can't vouch for it.
  const back = gets("You get") ?? (sent ? sentTo(terms.to) : null);
  const [verb = "", ...rest] = said.summary.split(" ");
  const known = SUMMARY_VERBS[verb];
  const context = `${terms.site ?? terms.app} on ${terms.chain}`;
  return {
    title: said.summary,
    note: `to ${verb.toLowerCase()}`,
    action: known ? act(verb) : said.moves ? `Send ${AMOUNT}` : "Send transaction",
    working: known ? `${known.doing} ${rest.join(" ")}` : "Working on it",
    context,
    figures: figures(sends("You send"), back, contract),
    finePrint: sentence(safe, fee, via),
    receipt: {
      title: known ? [known.past, ...rest].join(" ") : said.summary,
      detail: context,
      amount: said.moves ? "spent" : null,
    },
  };
}

/** The most a card's warning or one of its leaves says, and a line's value (see cardFaceSchema). */
const WARNING_MOST = 500;
export const LINE_MOST = 500;

/**
 * A card's warning that says `first` whole, then `rest` as far as a card takes: what core must
 * say (a permission, money gone for good) goes first, so a cut only ever reaches the rest.
 */
export function warnedFirst(first: string | null, rest: string | null | undefined): string | null {
  return sentence(first, rest ?? null)?.slice(0, WARNING_MOST) ?? null;
}

/**
 * A face that says each thing the move leaves behind, in core's words from its effect, whoever
 * wrote it: a face says the move's terms, and the permissions it grants can't depend on its writer
 * remembering them. Each is its own entry, so none is ever cut short or dropped for another. An
 * order the owner places (a stop-loss) is one of the move's terms, which a lone card says among
 * its figures; a plan, which shows no figures, says it here (see Grant.order).
 */
export function withLeaves(face: CardFace, effect: Pick<Effect, "grants">): CardFace {
  if (effect.grants.length === 0) return face;
  return {
    ...face,
    leaves: effect.grants.map(({ lets, order }) => ({
      says: permissionsSaid([lets]),
      ...(order ? { order } : {}),
    })),
  };
}

/**
 * Why a move gets no card, or null. It measures the longest a card draws of what the move leaves:
 * every permission and order in one sentence, as a card with no face of its own says its Lets line
 * (see plainFace), each entry a face says (withLeaves) and the Lets line a plan and a channel show
 * being part of it. Nothing of it is cut, so a card says all a move leaves whole, or there is no
 * card.
 */
export function tooMuchToShow(effect: Pick<Effect, "grants">): string | null {
  if (effect.grants.length === 0) return null;
  return permissionsSaid(effect.grants.map(({ lets }) => lets)).length > WARNING_MOST
    ? `It leaves ${effect.grants.length} permissions, more than one card can show whole, so no card was made. Each transaction can leave fewer.`
    : null;
}

/** What a move's row recorded of the card it was allowed on. */
type OldCard = Pick<ActionRow, "lines" | "card" | "cardFormat" | "tool" | "proposalId" | "details">;

/**
 * The first card format (CARD_FORMAT) that showed every lasting permission a move leaves: a move
 * allowed on one at or after it was allowed having seen them all, whatever later formats changed.
 */
const SHOWS_PERMISSIONS = 2;

/**
 * Whether a card left out a lasting permission one of its moves leaves, so the owner allowed it
 * unseen. A row that pinned a permission over the main wallet by less than all it is, as every
 * card did until format 4 (by its short words alone, which another can share), is taken back
 * whatever it showed (see unpinnedGrant). A card from SHOWS_PERMISSIONS on said every other
 * permission. One before it is judged by its recorded Lets line: a plan's card drew no move's
 * Lets line, and a lone move's card showed it whole only when core drew its face from its lines
 * and the line fit (LINE_MOST, where a figure was cut), or the move's own words warned of it
 * whole, as the card drew them: after what it sends for good, and cut where a warning was
 * (lossWarning in action-card.ts). Such an old row doesn't mark which of what it lets is an order
 * its face showed among its terms (Grant.order), so each counts as a permission.
 */
export function leftOutPermission(legs: readonly OldCard[]): boolean {
  return legs.some((leg) => {
    if (isAsk(leg.tool)) return false;
    if (unpinnedGrant(leg.details)) return true;
    const lets = leg.lines.find(({ label }) => label === LETS_LINE)?.value;
    if (!lets || leg.cardFormat >= SHOWS_PERMISSIONS) return false;
    if (leg.proposalId !== null) return true;
    if (leg.card === null) return lets.length > LINE_MOST;
    return !warnedFirst(lostSaid(leg), leg.card.warning)?.includes(lets);
  });
}

/** What the plain face reads of a card: core's sentence, its lines, and its money as the card carries it. */
type PlainCard = Pick<ActionCardWire, "summary" | "lines" | "amount" | "flow">;

/**
 * The plain face, for a move that writes none of its own: core's sentence, and the lines core
 * wrote from the move's effect, in its order: what it gives, gets, costs and lets, each whole,
 * since what a transaction sends, and where, is never hidden. It is made where a card is built,
 * from the card as it stands, so it says where money landed (`lands`, from its run) once core
 * knows.
 */
export function plainFace(card: PlainCard, lands: string | null = null): CardFace {
  const moves = card.amount.baseUnits !== "0";
  // Money coming back (a close) is what the move returns, never what it acts on: "Close", not "Close $41".
  const actsOn = moves && card.flow !== "back";
  const [verb = "", ...rest] = card.summary.split(" ");
  const known = SUMMARY_VERBS[verb];
  // Core's sentence may say the dollars itself ("Put $10.00 into savings"); the receipt says them once.
  const said = card.summary.includes(
    formatExactUsd(card.amount.baseUnits, card.amount.currency.decimals),
  );
  const lets = card.lines.find(({ label }) => label === LINES.lets)?.value;
  const figured = card.lines.filter(({ label }) => label !== LINES.lets);
  return {
    title: card.summary,
    action: known ? (actsOn ? `${verb} ${AMOUNT}` : verb) : actsOn ? `Move ${AMOUNT}` : "Make move",
    working: known ? `${known.doing} ${actsOn ? AMOUNT : rest.join(" ")}` : "Working on it",
    context: null,
    figures: figured.length
      ? figured.map(({ label, value }) => ({ label, value }))
      : figures(moves ? { label: "Amount", value: AMOUNT } : null),
    finePrint: null,
    // What it leaves, where every card says it (see withLeaves), whole: the fit check measured
    // this sentence (tooMuchToShow). Only a card from before it, never allowed again as it was
    // shown (leftOutPermission), can run past what a card takes, and is cut there.
    ...(lets ? { leaves: [{ says: permissionsSaid([lets]).slice(0, WARNING_MOST) }] } : {}),
    receipt: {
      title: known ? [known.past, ...rest].join(" ") : card.summary,
      // Where the money is now, when core said; the amount only when the title doesn't.
      detail: lands ? `Arrives as ${lands}` : null,
      // What came back is said once there is any (see fillFace), so a sale says it when it fills.
      amount: card.flow === "back" ? "back" : !moves ? null : said ? null : "spent",
    },
  };
}

const cut = (text: string, most: number) =>
  text.length > most ? `${text.slice(0, most - 1)}…` : text;
const cutOr = <Absent extends null | undefined>(text: string | Absent, most: number) =>
  typeof text === "string" ? cut(text, most) : text;

/**
 * A face cut to the lengths a card takes (see cardFaceSchema), so words that came from outside
 * (a market's question, a token's name, the agent's sentence) can never make a card that fails
 * to draw. Nothing is dropped but the tail of a line too long to read, and nothing the move
 * leaves behind is cut at all.
 */
export function fitted(face: CardFace): CardFace {
  const { note, logo, scene, warning, leaves, price, pick, checks } = face;
  return {
    title: cut(face.title, 500),
    ...(note === undefined ? {} : { note: cut(note, 40) }),
    action: cut(face.action, 120),
    working: cut(face.working, 500),
    context: cutOr(face.context, 500),
    figures: face.figures.map((figure) => ({
      label: cut(figure.label, 60),
      value: cut(figure.value, LINE_MOST),
      ...(figure.note === undefined ? {} : { note: cutOr(figure.note, 40) }),
      ...(figure.role ? { role: figure.role } : {}),
      ...(figure.tone ? { tone: figure.tone } : {}),
    })),
    ...(scene
      ? {
          scene: {
            kind: scene.kind,
            from: cut(scene.from, 40),
            sends: cut(scene.sends, 120),
            to: cut(scene.to, 40),
          },
        }
      : {}),
    ...(logo ? { logo } : {}),
    finePrint: cutOr(face.finePrint, 500),
    ...(warning === undefined ? {} : { warning: cutOr(warning, 500) }),
    // Never cut: each is core's own sentence, bounded where it is written (see withLeaves).
    ...(leaves ? { leaves } : {}),
    ...(checks
      ? {
          checks: {
            checked: cut(checks.checked, 80),
            unchecked: checks.unchecked && {
              heading: cut(checks.unchecked.heading, 80),
              says: cut(checks.unchecked.says, 160),
            },
            why: cut(checks.why, 200),
          },
        }
      : {}),
    ...(price === undefined ? {} : { price: cutOr(price, 40) }),
    ...(pick
      ? {
          pick: {
            name: cut(pick.name, 500),
            tag: cutOr(pick.tag, 40),
            ...(pick.verbs ? { verbs: pick.verbs } : {}),
          },
        }
      : {}),
    receipt: {
      title: cut(face.receipt.title, 500),
      detail: cutOr(face.receipt.detail, 500),
      amount: face.receipt.amount,
    },
  };
}
