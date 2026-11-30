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
  receipt: { title: "Bought Nvidia", detail: "About 1.4297 shares", amount: "spent" },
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
        { role: "gets", label: "You get, about", value: "1.4297 shares" },
        { label: "Price", value: "$174.69" },
        { label: "Price impact", value: "$0.25" },
        { label: "Via", value: "KyberSwap" },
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
  tool: "polymarket_order",
  venue: "polymarket",
  logoUrl: "/logos/polymarket.svg",
  logoName: null,
  summary: 'Sell 310 Yes shares on "Will the Fed cut rates in December?"',
  amount: usdc(191.68),
  flow: "back",
  lines: [
    { label: "You give", value: "310 Yes shares" },
    { label: "You get", value: "at least $191.69 in your Polymarket wallet" },
  ],
  card: face({
    title: "Sell Yes",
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
  amount: usdc(573.34),
  flow: "back",
  lines: [{ label: "You give", value: "your 3x BTC long (0.01627 BTC)" }],
  card: face({
    title: "Close your BTC long",
    action: "Close long",
    context: "Hyperliquid",
    figures: [
      { label: "Closes", value: "0.01627 BTC" },
      { label: "Gain so far", value: "+$73.47", tone: "gain" },
    ],
    receipt: { title: "Closed your BTC long", detail: null, amount: "back" },
  }),
});

export const STAKE = action({
  id: "card-stake",
  actionReference: "act-stake",
  tool: "send_evm_transaction",
  venue: "auni",
  amount: usdc(24.3),
  lines: [{ label: "You give", value: "60 MON ($24.30)" }],
  card: face({
    title: "Stake 60 MON with Kintsu",
    action: "Stake {amount}",
    context: "kintsu.xyz on Monad",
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
    receipt: { title: "Staked 60 MON with Kintsu", detail: null, amount: "spent" },
  }),
});

export const STOPS = action({
  id: "card-stops",
  actionReference: "act-stops",
  tool: "hyperliquid_set_stops",
  venue: "hyperliquid",
  amount: usdc(0),
  lines: [{ label: "Lets", value: "Hyperliquid take profit on your ETH position at $3,050.00" }],
  card: face({
    title: "Set a take-profit on your ETH short",
    action: "Set take-profit",
    figures: [
      { label: "Take-profit", value: "$3,050.00" },
      { label: "Price now", value: "$3,388.21" },
    ],
    leaves: [{ says: "From now on, it lets Hyperliquid take profit at $3,050.00.", order: true }],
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
