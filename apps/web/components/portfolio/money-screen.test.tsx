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

  // Opened by a link from its chat, a take used to lead the list, so the row the owner meant
  // moved away from where they knew it (council, 2026-12-02). It opens where it stands. A take of
  // one thing is named by it when that's shorter than its title (its first message, so often a
  // sentence), and its way to its chat says the chat's own name to a screen reader.
  it("opens a take linked to where it stands, named by its one holding", () => {
    const holding = (id: string, name: string) =>
      ({
        id,
        name,
        detail: null,
        logoUrl: null,
        value: { baseUnits: "0", currency: { symbol: "USDC", decimals: 6 } },
        todayChangeBaseUnits: null,
        change: null,
        savings: false,
      }) as unknown as Take["holdings"][number];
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
    expect(gold).toContain('Open chat<span class="sr-only">: Buy $30 of gold</span>');
    expect(page.match(/aria-expanded="true"/gu)).toHaveLength(1);
  });

  // An opened take says the way to its chat under its name, beside what it made (council,
  // 2026-12-02): the link stands over the row's button, never inside it, and the button is named
  // by the take's name and worth.
  it("keeps a take's way to its chat beside its row's button, not inside it", () => {
    reads.takes = [
      {
        threadId: TAKE,
        title: "Double down on AI",
        value: 2_697_300_000n,
        change: { amount: -2_700_000n, percent: -0.1 },
        holdings: [],
      },
    ];

    const page = renderToStaticMarkup(<MoneyScreen openTake={TAKE} />);

    const button = /<button[^>]*aria-expanded="true"[^>]*>(.*?)<\/button>/u.exec(page);
    expect(button?.[0]).toContain(`aria-labelledby="take-${TAKE}-name take-${TAKE}-value"`);
    expect(button?.[1]).toBe("");
    expect(page).toContain('Open chat<span class="sr-only">: Double down on AI</span>');
    expect(page).toContain("−$2.70 (0.1%)");
  });
});
