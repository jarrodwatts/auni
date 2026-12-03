import type { ActivityItemWire, ThreadId } from "@auni/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Take } from "@/lib/data/takes";

import { MoneyScreen } from "./money-screen";

const TAKE = "00000000-0000-4000-8000-00000000000a" as ThreadId;

const move = (id: string, title: string, threadId: string | null = null) =>
  ({
    id,
    kind: "move",
    category: "trade",
    title,
    subtitle: "",
    unread: false,
    unconfirmed: null,
    amount: null,
    threadId,
    at: "2026-11-20T00:00:00.000Z",
    logo: null,
    receipt: { steps: [], story: null },
  }) as ActivityItemWire;

/** What each read answers in a test: the account's moves, each take's own, balances and takes. */
const reads = vi.hoisted(() => ({
  everything: [] as ActivityItemWire[],
  byTake: new Map<string, ActivityItemWire[]>(),
  balancesFailed: false,
  takes: [] as Take[],
}));

vi.mock("@/components/activity/use-activity", () => ({
  useActivity: (only: string | null = null) => ({
    data: { items: only === null ? reads.everything : (reads.byTake.get(only) ?? []), unread: 0 },
  }),
}));
vi.mock("./use-portfolio", () => ({
  usePortfolio: () =>
    reads.balancesFailed ? { isError: true, data: undefined, refetch: () => {} } : { data: {} },
  useTakes: () => ({ data: { takes: reads.takes, cash: [], loose: [] } }),
  useValueHistory: () => ({ data: undefined }),
}));
vi.mock("@/components/money/money-provider", () => ({
  useMoney: () => ({
    loading: false,
    portfolio: reads.balancesFailed ? undefined : { empty: false },
  }),
}));
vi.mock("@/components/places/place-header", () => ({ PlaceHeader: () => <h1>Money</h1> }));
vi.mock("@/components/places/use-places", () => ({
  usePlaces: () => ({ chats: [], archived: [] }),
}));
vi.mock("@/components/places/open-place", () => ({
  PlaceLink: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/components/app/use-start-conversation", () => ({ useStartNew: () => undefined }));
vi.mock("@/components/app/app-dialogs", () => ({ useAppDialogs: () => ({ addMoneyHref: "/" }) }));
vi.mock("./money-overview", () => ({
  MoneyOverview: () => <p>Your money</p>,
  MoneyActions: () => null,
}));
vi.mock("@/components/withdraw/withdraw-dialog", () => ({ WithdrawDialog: () => null }));
vi.mock("./holding-groups", () => ({ CashRow: () => null, OtherRow: () => null }));
vi.mock("./recent", () => ({
  Recent: ({ activity }: { activity: { data: { items: ActivityItemWire[] } } }) => (
    <ul>
      {activity.data.items.map((item) => (
        <li key={item.id}>Recent: {item.title}</li>
      ))}
    </ul>
  ),
}));

const holding = (id: string, name: string, value = 0n) =>
  ({
    id,
    name,
    detail: null,
    logoUrl: null,
    value: { baseUnits: String(value), currency: { symbol: "USDC", decimals: 6 } },
    todayChangeBaseUnits: null,
    change: null,
    savings: false,
  }) as unknown as Take["holdings"][number];

beforeEach(() => {
  reads.everything = [];
  reads.byTake = new Map();
  reads.balancesFailed = false;
  reads.takes = [];
});

describe("MoneyScreen", () => {
  it("keeps the receipts it could read when the balances couldn't load", () => {
    reads.balancesFailed = true;
    reads.everything = [move("w", "Withdrew $20")];

    const page = renderToStaticMarkup(<MoneyScreen openTake={null} />);

    expect(page).toContain("Couldn&#x27;t load your balances. Your money is untouched.");
    expect(page).toContain("Recent: Withdrew $20");
  });

  // A take of one thing opened to a wash card whose only news was "Open chat" (councils,
  // 2026-12-02): its row is its chat, one tap, and opens nothing. It is named by its one holding
  // when that's shorter than its title (its first message, so often a sentence), and the way says
  // the chat's own name to a screen reader. Linked to from its chat, it stays where it stands.
  it("makes a take of one thing its chat, named by its one holding", () => {
    reads.takes = [
      {
        threadId: "00000000-0000-4000-8000-00000000000b" as ThreadId,
        title: "Keep my idle cash earning",
        value: 0n,
        change: null,
        holdings: [holding("aave", "Savings on Aave")],
      },
      {
        threadId: TAKE,
        title: "Buy $30 of gold",
        value: 0n,
        change: null,
        holdings: [holding("xaut", "Tether Gold")],
      },
    ];

    const page = renderToStaticMarkup(<MoneyScreen openTake={TAKE} />);

    expect(page.indexOf("Savings on Aave")).toBeLessThan(page.indexOf("Tether Gold"));
    const gold = page.slice(page.indexOf("Tether Gold"));
    expect(gold).toContain('<span class="sr-only">. Open chat: Buy $30 of gold</span>');
    expect(page).not.toContain("aria-expanded");
  });

  // An opened take says the way to its chat under its name, beside what it made and since when
  // (councils, 2026-12-02): the link stands over the row's button, never inside it, and the button
  // is named by the take's name and worth. Each thing it holds wears its share's shade.
  it("opens a take of several where it stands, its way to its chat beside its button", () => {
    reads.takes = [
      {
        threadId: TAKE,
        title: "Double down on AI",
        value: 2_697_300_000n,
        change: { amount: -2_700_000n, percent: -0.1 },
        holdings: [
          holding("nvda", "Nvidia", 1_798_200_000n),
          holding("tsla", "Tesla", 899_100_000n),
        ],
      },
    ];

    const page = renderToStaticMarkup(<MoneyScreen openTake={TAKE} />);

    const button = /<button[^>]*aria-expanded="true"[^>]*>(.*?)<\/button>/u.exec(page);
    expect(button?.[0]).toContain(`aria-labelledby="take-${TAKE}-name take-${TAKE}-value"`);
    expect(button?.[1]).toBe("");
    expect(page).toContain('Open chat<span class="sr-only">: Double down on AI</span>');
    expect(page).toContain("−$2.70 since you bought");
    expect(page.match(/bg-ink-3/gu)).toHaveLength(2);
  });
});
