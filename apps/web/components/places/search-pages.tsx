"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChartPie,
  Hand,
  LayoutGrid,
  Settings,
  SquarePen,
} from "lucide-react";
import { useMemo } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartNew } from "@/components/app/use-start-conversation";
import { useMoney } from "@/components/money/money-provider";
import { APPS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";
import { formatUsdcBalance } from "@/lib/money";

import type { SearchItem } from "./search-items";
import { shortcut } from "./sidebar-rows";

interface Action {
  readonly item: SearchItem;
  /** The other words people reach for when they mean it. */
  readonly names: readonly string[];
}

/**
 * What search can do besides find: T3's Actions. A new take, money in and out, and the app's own
 * places, each with the names it answers to. Nothing typed, they lead the palette.
 */
export function useSearchActions(withdraw: () => void): readonly Action[] {
  const { openAddMoney, openSettings } = useAppDialogs();
  const startNew = useStartNew();
  const { portfolio } = useMoney();
  const total = portfolio ? formatUsdcBalance(BigInt(portfolio.totalUsd.baseUnits)) : null;
  return useMemo(() => {
    const keys = (keys: string) => <span className="tracking-wide">{keys}</span>;
    return [
      {
        item: {
          key: "action:new",
          title: "New take",
          mark: <SquarePen aria-hidden />,
          end: keys(shortcut({ mod: true, shift: true, key: "O" })),
          href: "/app/new",
          onClick: startNew,
        },
        names: ["start", "chat", "thread", "ask", "idea", "new"],
      },
      {
        item: {
          key: "action:add-money",
          title: "Add money",
          mark: <ArrowDownToLine aria-hidden />,
          run: () => openAddMoney(),
        },
        names: ["deposit", "fund", "top up", "buy"],
      },
      {
        item: {
          key: "action:withdraw",
          title: "Withdraw",
          mark: <ArrowUpFromLine aria-hidden />,
          run: withdraw,
        },
        names: ["cash out", "take out", "send", "move money out"],
      },
      {
        item: {
          key: "action:money",
          title: "Money",
          mark: <ChartPie aria-hidden />,
          end: total,
          href: "/app",
        },
        names: ["portfolio", "home", "balance", "cash", "holdings", "positions", "activity"],
      },
      {
        item: {
          key: "action:needs-you",
          title: "Needs you",
          mark: <Hand aria-hidden />,
          href: NEEDS_YOU_HREF,
        },
        names: ["waiting", "cards", "approve", "allow", "inbox", "review"],
      },
      {
        item: {
          key: "action:apps",
          title: "Apps",
          mark: <LayoutGrid aria-hidden />,
          href: APPS_HREF,
        },
        names: ["connect", "services", "venues", "keys", "api key", "plugins"],
      },
      {
        item: {
          key: "action:settings",
          title: "Settings",
          mark: <Settings aria-hidden />,
          run: () => openSettings(),
        },
        names: ["profile", "account", "wallet", "preferences"],
      },
    ];
  }, [openAddMoney, openSettings, startNew, total, withdraw]);
}
