import {
  Bug,
  HeartPulse,
  KeyRound,
  Network,
  Smartphone,
  SquareTerminal,
  UserRound,
  WalletMinimal,
  type LucideIcon,
} from "lucide-react";

import type { SettingsSection } from "@/lib/app-links";

import { AiMark } from "./marks";

/** One of Settings' panes, as its list shows it. */
export interface SettingsPane {
  readonly id: SettingsSection;
  readonly label: string;
  readonly icon: LucideIcon;
  /** The pane it opens from, where it isn't the list's own. */
  readonly parent?: SettingsSection;
}

export const SETTINGS_PANES: readonly SettingsPane[] = [
  { id: "you", label: "You", icon: UserRound },
  { id: "ai", label: "AI", icon: AiMark },
  { id: "wallet", label: "Wallet", icon: WalletMinimal },
  { id: "devices", label: "Devices", icon: Smartphone },
  { id: "health", label: "Health", icon: HeartPulse },
  { id: "keys", label: "Private key", icon: KeyRound, parent: "wallet" },
  { id: "developers", label: "For developers", icon: SquareTerminal, parent: "health" },
  { id: "networks", label: "Networks", icon: Network, parent: "developers" },
  { id: "report", label: "Report a problem", icon: Bug, parent: "health" },
];

/** One thing a search in Settings finds: where it is, and the words it's found by. */
export interface SettingsSearchItem {
  readonly section: SettingsSection;
  /** The id of the setting, group or disclosure it lands on. */
  readonly target: string;
  readonly title: string;
  readonly words: readonly string[];
}

export const SETTINGS_SEARCH_ITEMS: readonly SettingsSearchItem[] = [
  {
    section: "you",
    target: "setting-name",
    title: "Name",
    words: ["name", "profile", "call"],
  },
  {
    section: "you",
    target: "setting-brief",
    title: "Daily brief",
    words: ["brief", "digest", "summary", "morning", "daily", "weekdays", "schedule"]
      // Its time sits at its end, on the owner's clock.
      .concat(["time", "time zone", "timezone", "clock"]),
  },
  {
    section: "you",
    target: "setting-home",
    title: "Where Auni messages you",
    words: ["notifications", "alerts", "notices", "home channel", "telegram", "messages"],
  },
  {
    section: "you",
    target: "setting-known",
    title: "What Auni knows",
    words: ["memory", "context", "profile", "interests", "personalization", "summary"],
  },
  {
    section: "you",
    target: "setting-x",
    title: "X handle",
    words: ["twitter", "x", "social", "handle", "personalization", "ideas"],
  },
  {
    section: "you",
    target: "setting-look",
    title: "Look",
    words: ["theme", "dark", "light", "look", "appearance", "mode", "colour", "color"],
  },
  {
    section: "you",
    target: "setting-thinking",
    title: "Show thinking",
    words: ["thinking", "reasoning", "steps", "chat"],
  },
  // The money moment.
  {
    section: "you",
    target: "setting-money-sound",
    title: "Sound",
    words: ["sound", "chime", "audio", "mute", "quiet", "vibrate", "haptics", "money lands"],
  },
  {
    section: "ai",
    target: "setting-brains",
    title: "AI",
    words: ["brain", "ai", "claude", "codex", "chatgpt", "model", "sign in", "login", "install"],
  },
  {
    section: "ai",
    target: "setting-model",
    title: "Model",
    words: ["model", "opus", "sonnet", "gpt", "default", "new take", "smarter", "faster"],
  },
  {
    section: "ai",
    target: "setting-first-brain",
    title: "Which AI goes first",
    words: ["preferred", "brain", "claude", "codex", "order", "usage limit", "fallback"],
  },
  {
    section: "wallet",
    target: "setting-addresses",
    title: "Your addresses",
    words: ["address", "evm", "solana", "deposit", "receive", "copy", "monad", "base"],
  },
  {
    section: "wallet",
    target: "setting-watched",
    title: "Other wallets",
    words: ["watch", "watch-only", "wallet", "metamask", "rabby", "ens", "holdings", "elsewhere"],
  },
  {
    section: "wallet",
    target: "setting-keys",
    title: "Show private keys",
    words: ["keys", "private key", "backup", "export", "seed", "reveal", "solana key", "import"],
  },
  {
    section: "devices",
    target: "setting-phone",
    title: "Add a device",
    words: [
      "phone",
      "browser",
      "device",
      "mobile",
      "tailscale",
      "remote",
      "https",
      "qr",
      "away",
      "laptop",
      "use auni on your phone",
    ],
  },
  {
    section: "devices",
    target: "setting-running",
    title: "Run in the background",
    words: [
      "keep running",
      "always on",
      "background",
      "service",
      "reboot",
      "restart",
      "systemd",
      "launchd",
      "sleep",
    ],
  },
  {
    section: "devices",
    target: "setting-telegram",
    title: "Telegram",
    words: ["telegram", "chat", "bot", "channel", "messaging", "pair"],
  },
  {
    section: "devices",
    target: "setting-browsers",
    title: "Signed-in browsers",
    words: ["pair", "pairing link", "sign in", "browsers", "sessions", "sign out", "revoke"],
  },
  {
    section: "devices",
    target: "setting-handover",
    title: "Move Auni to another computer",
    words: ["handover", "move", "migrate", "server", "mac mini", "always on", "computer"],
  },
  {
    section: "health",
    target: "setting-checks",
    title: "Health checks",
    words: ["doctor", "health", "fix", "repair", "check", "broken", "diagnostics", "problem"],
  },
  {
    section: "health",
    target: "setting-version",
    title: "Version and updates",
    words: ["version", "update", "upgrade", "release", "about"],
  },
  {
    section: "health",
    target: "setting-help",
    title: "Get help",
    words: ["help", "bug", "report", "issue", "github", "source", "security", "safe"],
  },
  {
    section: "networks",
    target: "setting-networks",
    title: "Networks",
    words: ["rpc", "alchemy", "api key", "node", "network", "custom rpc", "chain", "developers"],
  },
  {
    section: "developers",
    target: "setting-every-check",
    title: "Checks",
    words: ["checks", "diagnostics", "all", "developers"],
  },
  {
    section: "developers",
    target: "setting-triage",
    title: "Ask your AI what's wrong",
    words: ["triage", "debug", "terminal", "bug report", "developers"],
  },
  {
    section: "developers",
    target: "setting-files",
    title: "Logs and files",
    words: [
      "logs",
      "debug",
      "errors",
      "data folder",
      "settings file",
      "env",
      "path",
      "where",
    ].concat(["developers"]),
  },
  {
    section: "developers",
    target: "setting-backup",
    title: "Back up and restore",
    words: ["export", "import", "backup", "restore", "developers"],
  },
];

export function paneOf(section: SettingsSection): SettingsPane {
  return SETTINGS_PANES.find(({ id }) => id === section)!;
}

/**
 * What a search finds: every item that has each word typed, in its title, its words or its
 * pane's name; one whose title starts with what was typed first.
 */
export function searchSettings(query: string): readonly SettingsSearchItem[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return [];
  const tokens = typed.split(/\s+/u);
  const scored = SETTINGS_SEARCH_ITEMS.flatMap((item) => {
    const title = item.title.toLowerCase();
    const words = item.words.join(" ");
    const hay = `${title} ${words} ${paneOf(item.section).label.toLowerCase()}`;
    if (!tokens.every((token) => hay.includes(token))) return [];
    const score = title.startsWith(typed)
      ? 3
      : title.includes(typed)
        ? 2
        : item.words.some((word) => word.startsWith(typed))
          ? 1
          : 0;
    return [{ item, score }];
  });
  return scored.toSorted((a, b) => b.score - a.score).map(({ item }) => item);
}
