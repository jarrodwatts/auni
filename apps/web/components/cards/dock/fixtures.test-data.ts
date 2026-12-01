import type {
  ActionCardWire,
  ActionPlanCardWire,
  AskCardWire,
  CardFace,
  WithdrawalWire,
} from "@auni/shared";

/** Cards as the demo's owner has them, for the dock's tests. */

const usdc = (dollars: number) => ({
  currency: { code: "USDC", decimals: 6 },
  baseUnits: String(Math.round(dollars * 1_000_000)),
});

const face = (overrides: Partial<CardFace>): CardFace => ({
  title: "Buy Nvidia for {amount}",
  action: "Buy {amount}",
  working: "Buying Nvidia",
  context: "NVDA, a tokenized stock",
  figures: [],
  finePrint: null,
  receipt: { title: "Bought Nvidia", detail: "About 1.4297 NVDA", amount: "spent" },
  ...overrides,
});

const action = (overrides: Record<string, unknown>): ActionCardWire =>
  ({
    id: "card-1",
    kind: "action",
    title: "Buy about $250 of Nvidia xStock on Monad",
    updatedAt: "2026-11-11T12:00:00.000Z",
    actionReference: "act-1",
    tool: "stock_trade",
    venue: "stocks",
    logoUrl: "https://example.com/nvda.png",
    logoName: "Nvidia",
    summary: "Buy about $250 of Nvidia xStock on Monad",
    lines: [
      { label: "You give", value: "$250 of USDC" },
      { label: "You get", value: "about 1.4297 NVDAx, at least 1.4154 NVDAx" },
      { label: "Costs", value: "$0.25 price impact" },
    ],
    details: {},
    card: face({
      figures: [
        { role: "pays", label: "You pay", value: "{amount}" },
        { role: "gets", label: "You get, about", value: "1.4297 NVDA" },
        { label: "Price", value: "$174.69" },
        { label: "Price impact", value: "$0.25" },
        { label: "Via", value: "A swap route" },
      ],
    }),
    amount: usdc(250),
    flow: "in",
    status: "awaiting_permission",
    error: null,
    ...overrides,
  }) as ActionCardWire;

export const BUY = action({});

export const SELL = action({
  id: "card-sell",
  actionReference: "act-sell",
  tool: "bet_order",
  venue: "auni",
  logoUrl: "/logos/bets.svg",
  logoName: null,
  summary: 'Sell 310 Yes shares on "Will the Fed cut rates in December?"',
  amount: usdc(191.68),
  flow: "back",
  lines: [
    { label: "You give", value: "310 Yes shares" },
    { label: "You get", value: "at least $191.69 in your betting wallet" },
  ],
  card: face({
    title: "Sell Yes",
    note: "at least, if all 310 sell",
    action: "Sell up to 310 shares",
    context: "Will the Fed cut rates in December?",
    figures: [
      { role: "pays", label: "You sell, up to", value: "310 shares" },
      { role: "gets", label: "You get, at least", value: "{amount}" },
      { label: "Price", value: "64¢" },
    ],
    pick: { name: "Will the Fed cut rates in December?", tag: "Yes" },
    receipt: { title: "Sold Yes", detail: null, amount: "back" },
  }),
});

export const CLOSE = action({
  id: "card-close",
  actionReference: "act-close",
  tool: "hyperliquid_close",
  venue: "hyperliquid",
  logoUrl: "https://app.hyperliquid.xyz/coins/BTC.svg",
  logoName: "BTC",
  amount: usdc(573.34),
  flow: "back",
  lines: [
    { label: "You give", value: "your 3x BTC long (0.01627 BTC) ($1,573.10)" },
    { label: "You get", value: "about $573.34 in your Hyperliquid cash" },
  ],
  card: face({
    title: "Close your 3x BTC long",
    note: "back, if it all closes",
    action: "Close long",
    context: "Hyperliquid",
    figures: [
      { role: "pays", label: "Size", value: "0.01627 BTC" },
      { label: "Gain", value: "+$73.47", tone: "gain" },
      { label: "Worst price", value: "$95,720" },
      { label: "Stop-loss, take-profit", value: "Cancelled" },
    ],
    receipt: { title: "Closed your BTC long", detail: null, amount: "back" },
  }),
});

export const STAKE = action({
  id: "card-stake",
  actionReference: "act-stake",
  tool: "send_evm_transaction",
  venue: "auni",
  logoUrl: null,
  logoName: "Kintsu Staked Monad",
  amount: usdc(24.3),
  lines: [
    { label: "You give", value: "60 MON ($24.30)" },
    { label: "You get", value: "60 sMON ($24.30)" },
  ],
  card: face({
    title: "Stake 60 MON with Kintsu",
    action: "Stake {amount}",
    context: "kintsu.xyz on Monad",
    logo: { src: null, name: "Kintsu", inset: false },
    figures: [
      { role: "pays", label: "You send", value: "60 MON", note: "$24.30" },
      { role: "gets", label: "You get", value: "60 sMON", note: "$24.30" },
      { label: "Contract", value: "0xe00387bbAE7C24290Ccf40c841d5634C14b3c7cb" },
    ],
    checks: {
      checked: "Observed in simulation",
      unchecked: null,
      why: "No app for Kintsu yet, so Auni simulated it to show what it does.",
    },
    finePrint: "It leaves nothing able to spend your money afterwards.",
    receipt: { title: "Staked 60 MON with Kintsu", detail: null, amount: "spent" },
  }),
});

export const STOPS = action({
  id: "card-stops",
  actionReference: "act-stops",
  tool: "set_stops",
  venue: "auni",
  amount: usdc(0),
  lines: [{ label: "Lets", value: "the exchange take profit on your ETH position at $3,050.00" }],
  card: face({
    title: "Set a take-profit on your ETH short",
    action: "Set take-profit",
    figures: [
      { label: "Take-profit", value: "$3,050.00" },
      { label: "Price now", value: "$3,388.21" },
    ],
    leaves: [{ says: "From now on, it lets the exchange take profit at $3,050.00.", order: true }],
    receipt: { title: "Set a take-profit on your ETH short", detail: null, amount: null },
  }),
});

export const SEND = action({
  id: "card-send",
  actionReference: "act-send",
  tool: "withdraw_usdc",
  venue: "auni",
  amount: usdc(500),
  flow: "back",
  lines: [{ label: "You give", value: "$500 of USDC" }],
  card: face({
    title: "Withdraw {amount} to 0x7a3F…9c2E",
    action: "Withdraw {amount}",
    context: "To your exchange on Base",
    figures: [{ label: "Network", value: "Base" }],
    receipt: { title: "Withdrew to 0x7a3F…9c2E", detail: null, amount: "spent" },
  }),
});

export const NEW_ADDRESS: WithdrawalWire["review"] = {
  address: "0x7a3F9c2E41b8D05a6e17c3A982F4b1D6e3709c2E",
  network: "base",
  destination: "exchange",
  newAddress: true,
  lookalike: null,
};

const leg = (name: string, dollars: number, reference: string) => ({
  actionReference: reference,
  tool: "stock_trade",
  venue: "stocks",
  logoUrl: `https://example.com/${name}.png`,
  logoName: name,
  summary: `Buy about $${dollars} of ${name} xStock on Monad`,
  lines: [],
  details: {},
  card: face({
    title: `Buy ${name} for {amount}`,
    figures: [
      { role: "pays", label: "You pay", value: "{amount}" },
      { role: "gets", label: "You get, about", value: "2 shares" },
    ],
    receipt: { title: `Bought ${name}`, detail: null, amount: "spent" },
  }),
  amount: usdc(dollars),
  flow: "in",
  status: "awaiting_permission",
  name,
  line: null,
});

export const PLAN = {
  id: "card-plan",
  kind: "action_plan",
  title: "AI buildout picks",
  updatedAt: "2026-11-11T12:00:00.000Z",
  proposalId: "plan-1",
  action: "Buy both for {amount}",
  legs: [leg("Nvidia", 1800, "leg-1"), leg("Tesla", 900, "leg-2")],
  moves: [],
  costFigures: [{ label: "Price impact", value: "$2.70" }],
} as unknown as ActionPlanCardWire;

/** PLAN, paid for by a bridge that runs before its buys: its funding move. */
export const FUNDED = {
  ...PLAN,
  id: "card-funded",
  proposalId: "plan-funded",
  moves: [
    {
      actionReference: "move-1",
      name: "Move $2,700 to Monad",
      from: "your Base wallet",
      lands: "monad",
      status: "awaiting_permission",
    },
  ],
} as unknown as ActionPlanCardWire;

/** A plan that sells one thing and buys another, as core names it: "Sell and buy". */
export const MIXED = {
  ...PLAN,
  id: "card-mixed",
  proposalId: "plan-mixed",
  title: "Rotate Tesla into Nvidia",
  action: "Sell and buy",
  legs: [
    {
      ...leg("Tesla", 500, "leg-sell"),
      flow: "back",
      summary: "Sell about $500 of Tesla xStock on Monad",
      lines: [
        { label: "You give", value: "2 TSLA" },
        { label: "You get", value: "at least $352.80" },
      ],
      card: face({
        title: "Sell Tesla",
        action: "Sell 2 TSLA",
        figures: [
          { role: "pays", label: "You sell", value: "2 TSLA" },
          { role: "gets", label: "You get, at least", value: "$352.80" },
        ],
        receipt: { title: "Sold Tesla", detail: null, amount: "back" },
      }),
    },
    leg("Nvidia", 500, "leg-buy"),
  ],
  costFigures: [],
} as unknown as ActionPlanCardWire;

/** A send to an address nobody can spend from: core says the loss on the card. */
export const LOSS = action({
  id: "card-burn",
  actionReference: "act-burn",
  tool: "send_evm_transaction",
  venue: "auni",
  amount: usdc(1),
  details: { network: "Monad" },
  lines: [
    { label: "You send", value: "1 USDC ($1.00)" },
    { label: "To", value: "0x000000000000000000000000000000000000dEaD" },
  ],
  card: face({
    title: "Send 1 USDC to the burn address",
    action: "Send {amount}",
    context: null,
    figures: [
      { label: "You send", value: "1 USDC ($1.00)" },
      { label: "To", value: "0x000000000000000000000000000000000000dEaD" },
    ],
    warning:
      "Nobody can ever spend from 0x0000…dEaD, so whatever is sent there is gone for good, and no one can send it back.",
    receipt: { title: "Sent 1 USDC to the burn address", detail: null, amount: "spent" },
  }),
});

export const AUTONOMY = {
  id: "card-auto",
  kind: "ask",
  title: "Let this take trade on its own up to $4,000",
  updatedAt: "2026-11-11T12:00:00.000Z",
  actionReference: "act-auto",
  ask: "set_thread_autonomy",
  summary: "Let this take trade on its own up to $4,000",
  lines: [
    { label: "Budget", value: "$4,000" },
    { label: "How it acts", value: "Buys within that budget and sells of its own holdings" },
  ],
  action: "Auto up to $4,000",
  status: "awaiting_permission",
} as unknown as AskCardWire;

export const ROUTINE = {
  ...AUTONOMY,
  id: "card-routine",
  actionReference: "act-routine",
  ask: "save_routine",
  summary: "Save a routine: Friday check",
  lines: [{ label: "When to use it", value: "On Fridays" }],
  action: "Save Friday check",
} as unknown as AskCardWire;

export const SECRET = {
  ...AUTONOMY,
  id: "card-secret",
  actionReference: "act-secret",
  ask: "request_secret",
  summary: "Elfa API key",
  lines: [
    { label: "Auni says", value: "I could show you the week's stories pinned to the price." },
  ],
  action: "Save",
  app: "elfa",
  field: "keys:elfa",
} as unknown as AskCardWire;
