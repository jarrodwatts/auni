"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChartPie,
  LayoutGrid,
  Plus,
  Settings2,
} from "lucide-react";
import { useMemo } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartNew } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { APPS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";

import type { SearchItem } from "./search-items";

interface Action {
  readonly item: SearchItem;
  /** The other words people reach for when they mean it. */
  readonly names: readonly string[];
  /** One of the three the palette offers before anything is typed. */
  readonly quick?: boolean;
}

/**
 * What search can do besides find: a new take, money in and out, and the app's own places, each
 * with the names it answers to. Nothing typed, the first three lead the palette as tiles; the
 * places are found by name.
 */
export function useSearchActions(withdraw: () => void): readonly Action[] {
  const { openAddMoney, openSettings } = useAppDialogs();
  const startNew = useStartNew();
  return useMemo(
    () => [
      {
        item: {
          key: "action:new",
          title: "New take",
          mark: <Plus aria-hidden />,
          href: "/app/new",
          onClick: startNew,
        },
        names: ["start", "chat", "thread", "ask", "idea", "new"],
        quick: true,
      },
      {
        item: {
          key: "action:add-money",
          title: "Add money",
          mark: <ArrowDownToLine aria-hidden />,
          run: () => openAddMoney(),
        },
        names: ["deposit", "fund", "top up", "buy"],
        quick: true,
      },
      {
        item: {
          key: "action:withdraw",
          title: "Withdraw",
          mark: <ArrowUpFromLine aria-hidden />,
          run: withdraw,
        },
        names: ["cash out", "take out", "send", "move money out"],
        quick: true,
      },
      {
        item: {
          key: "action:money",
          title: "Money",
          mark: <ChartPie aria-hidden />,
          href: "/app",
        },
        names: ["portfolio", "home", "balance", "cash", "holdings", "positions", "activity"],
      },
      {
        item: {
          key: "action:needs-you",
          title: "Needs you",
          mark: <Auni state="needs-you" size={16} />,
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
          mark: <Settings2 aria-hidden />,
          run: () => openSettings(),
        },
        names: ["profile", "account", "wallet", "preferences"],
      },
    ],
    [openAddMoney, openSettings, startNew, withdraw],
  );
}
