import {
  ArrowDownUp,
  AtSign,
  Bell,
  BookUser,
  Brain,
  DatabaseBackup,
  Eye,
  FolderOpen,
  Globe,
  HeartPulse,
  KeyRound,
  Laptop,
  Layers,
  LifeBuoy,
  ListChecks,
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
  Stethoscope,
  SunMoon,
  UserRound,
  Volume2,
  type LucideIcon,
} from "lucide-react";

import { BrainMark } from "@/components/brains/brain-mark";
import { WashMark } from "@/components/brand/marks";
import { hasMark } from "@/components/integrations/integration-mark";
import { paneOf, type SettingsSearchItem } from "@/components/settings/settings-search";
import { useYourBrain } from "@/lib/data/brains";

/**
 * Each setting search finds, as a glyph of what it is, by its target: two from one pane ("Your
 * AI", "Which AI goes first") wore one glyph that told them apart from nothing (2026-12-02
 * council). Every setting has its own; one added later wears its pane's until it does.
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
  "setting-model": Layers,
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
  "setting-every-check": ListChecks,
  // A diagnosis, not a terminal: the pane's own glyph was the palette's one developer-tool
  // cue (2026-12-02 shell council).
  "setting-triage": Stethoscope,
  "setting-networks": Network,
  "setting-logs": ScrollText,
  "setting-files": FolderOpen,
  "setting-backup": DatabaseBackup,
};

/**
 * A setting's glyph in search (see GLYPHS). Your AI is the owner's own AI's logo (Claude Code's,
 * Codex's), as the AI pane draws it, since that is what the setting picks; an AI with no logo
 * (the demo's) wears a round wash mark in its place, as every logo in the list is round
 * (2026-12-02 shell council: the AI pane's square hairline tile was the one square among them).
 */
export function SettingMark({ setting }: { readonly setting: SettingsSearchItem }) {
  if (setting.target === "setting-brains") return <YourAiMark />;
  const Glyph = GLYPHS[setting.target] ?? paneOf(setting.section).icon;
  return <Glyph aria-hidden strokeWidth={1.75} />;
}

function YourAiMark() {
  const brain = useYourBrain();
  if (brain && hasMark(brain)) return <BrainMark id={brain} size={20} />;
  return (
    <WashMark size={20}>
      <Sparkles className="size-3" strokeWidth={1.75} />
    </WashMark>
  );
}
