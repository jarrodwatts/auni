// The frame adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/
// AppRouteModal.tsx and routes/_chat.settings.tsx, commit 50a1a636). MIT License, Copyright (c)
// 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Tips } from "@/components/page/page";
import { useRefreshMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, focusDialogTitle } from "@/components/ui/dialog";
import type { SettingsSection } from "@/lib/app-links";

import { AiPane } from "./ai-pane";
import { DevicesPane } from "./devices-pane";
import { HealthPane } from "./health-pane";
import { JumpedTo, type Jump } from "./settings-layout";
import { SettingsNav } from "./settings-nav";
import { paneOf, type SettingsSearchItem } from "./settings-search";
import { WalletPane } from "./wallet-pane";
import { YouPane } from "./you-pane";

/** How long where a search landed shows that it landed there. */
const FLASH_MS = 2_400;

/** How Settings moves between its panes: a step the browser's Back undoes, or not. */
export type SettingsStep = "push" | "replace" | "back";

const PANES: Record<SettingsSection, () => React.JSX.Element> = {
  you: YouPane,
  ai: AiPane,
  wallet: WalletPane,
  devices: DevicesPane,
  health: HealthPane,
};

/**
 * T3's route modal: a large panel 40px in from the window (24 under 1024px, the whole screen on
 * a phone) over the frosted app, the nav down its side, and the open pane under a breadcrumb,
 * "Settings / You", with the close at its end. Under 768px the nav is a rail of icons. The
 * address says which pane is open (`?settings=you`); `?settings=open` is the first.
 */
export function SettingsDialog({
  open,
  section,
  landing,
  onSectionChange,
  onOpenChange,
}: {
  readonly open: boolean;
  /** The pane open, or null for the first. */
  readonly section: SettingsSection | null;
  /** The setting the link that opened it names (an old pane's, as `?settings=network`). */
  readonly landing: string | null;
  readonly onSectionChange: (section: SettingsSection | null, step: SettingsStep) => void;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const refreshMe = useRefreshMe();
  const [jumped, setJumped] = useState<Jump | null>(null);
  const [expanded, setExpanded] = useState(false);
  const jumps = useRef(0);
  const page = useRef<HTMLDivElement>(null);
  const shown = section ?? "you";

  // A link naming a setting lands on it as a search does (n 0, as a search's are 1 and up).
  const [linked, setLinked] = useState<string | null>(null);
  if (landing !== linked) {
    setLinked(landing);
    if (landing !== null) setJumped({ n: 0, target: landing, lit: true });
  }

  useEffect(() => {
    if (open) refreshMe();
  }, [open, refreshMe]);

  // Where a search landed pulses for a moment (the setting scrolls itself into view once drawn).
  useEffect(() => {
    if (!jumped?.lit) return undefined;
    const done = window.setTimeout(() => setJumped({ ...jumped, lit: false }), FLASH_MS);
    return () => window.clearTimeout(done);
  }, [jumped]);

  const go = (next: SettingsSection) => {
    setJumped(null);
    setExpanded(false);
    if (next !== shown) page.current?.scrollTo({ top: 0 });
    onSectionChange(next, "replace");
  };
  const jump = (item: SettingsSearchItem) => {
    go(item.section);
    jumps.current += 1;
    setJumped({ n: jumps.current, target: item.target, lit: true });
  };
  const close = () => {
    setJumped(null);
    setExpanded(false);
    onOpenChange(false);
  };

  const Pane = PANES[shown];
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        className="flex h-[calc(100dvh-48px)] max-h-[960px] w-[calc(100vw-48px)] max-w-[1280px] gap-0 overflow-hidden border-border bg-background p-0 shadow-modal max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:pt-[env(safe-area-inset-top)] max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-[1280px] lg:h-[calc(100dvh-80px)] lg:w-[calc(100vw-80px)]"
        showCloseButton={false}
        onOpenAutoFocus={focusDialogTitle}
        onEscapeKeyDown={(event) => {
          // The rail's search, open over the page, closes first.
          if (expanded) {
            event.preventDefault();
            setExpanded(false);
          }
        }}
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">Settings</DialogTitle>
        <Tips>
          <SettingsNav
            current={shown}
            expanded={expanded}
            onExpandedChange={setExpanded}
            onPick={go}
            onJump={jump}
          />
          <section className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-13 flex-none items-center gap-3 border-b border-border ps-4 pe-2 sm:h-12 sm:ps-5">
              <ol
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-2.5 text-touch font-medium sm:gap-3 sm:text-ui"
              >
                <li className="whitespace-nowrap text-muted-foreground">Settings</li>
                <li aria-hidden className="font-normal text-icon-muted">
                  /
                </li>
                <li aria-current="page" className="truncate text-foreground">
                  {paneOf(shown).label}
                </li>
              </ol>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close settings"
                onClick={close}
                className="ms-auto"
              >
                <X aria-hidden />
              </Button>
            </header>
            <div
              ref={page}
              className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable_both-edges] mask-t-from-[calc(100%-24px)]"
            >
              <div
                key={shown}
                className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-3.5 pt-5 pb-12 sm:px-6 sm:pt-6"
              >
                <JumpedTo.Provider value={jumped}>
                  <Pane />
                </JumpedTo.Provider>
              </div>
            </div>
          </section>
        </Tips>
      </DialogContent>
    </Dialog>
  );
}
