import {
  ArrowDownUp,
  AtSign,
  Bell,
  BookUser,
  Brain,
  DatabaseBackup,
  Eye,
  Globe,
  HeartPulse,
  KeyRound,
  Laptop,
  LifeBuoy,
  ListOrdered,
  Monitor,
  Network,
  Newspaper,
  Power,
  QrCode,
  RefreshCw,
  ScrollText,
  Send,
  Smartphone,
  Sparkles,
  SunMoon,
  UserRound,
  Volume2,
  type LucideIcon,
} from "lucide-react";

import { paneOf, type SettingsSearchItem } from "@/components/settings/settings-search";

/**
 * Each setting search finds, as a glyph of what it is, by its target: two from one pane ("Your
 * AI", "Which AI goes first") wore one glyph that told them apart from nothing (2026-12-02
 * council). One not named here wears its pane's.
 */
const GLYPHS: Readonly<Record<string, LucideIcon>> = {
  "setting-name": UserRound,
  "setting-time-zone": Globe,
  "setting-brief": Newspaper,
  "setting-home": Bell,
  "setting-known": BookUser,
  "setting-x": AtSign,
  "setting-watched": Eye,
  "setting-look": SunMoon,
  "setting-thinking": Brain,
  "setting-money-sound": Volume2,
  "setting-brains": Sparkles,
  "setting-first-brain": ListOrdered,
  "setting-addresses": QrCode,
  "setting-wallet-moves": ArrowDownUp,
  "setting-keys": KeyRound,
  "setting-phone": Smartphone,
  "setting-running": Power,
  "setting-telegram": Send,
  "setting-browsers": Monitor,
  "setting-handover": Laptop,
  "setting-checks": HeartPulse,
  "setting-version": RefreshCw,
  "setting-help": LifeBuoy,
  "setting-networks": Network,
  "setting-logs": ScrollText,
  "setting-backup": DatabaseBackup,
};

/** A setting's glyph in search (see GLYPHS). */
export function SettingMark({ setting }: { readonly setting: SettingsSearchItem }) {
  const Glyph = GLYPHS[setting.target] ?? paneOf(setting.section).icon;
  return <Glyph aria-hidden strokeWidth={1.75} />;
}
