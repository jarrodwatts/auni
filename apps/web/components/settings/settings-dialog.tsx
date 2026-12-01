// The frame adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/
// AppRouteModal.tsx and routes/_chat.settings.tsx, commit 50a1a636). MIT License, Copyright (c)
// 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Tips } from "@/components/page/page";
import { useRefreshMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  SheetClose,
  focusDialogTitle,
} from "@/components/ui/dialog";
import type { SettingsSection } from "@/lib/app-links";
import { useMediaQuery } from "@/lib/use-viewport";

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
 * Settings, as one Halo sheet: 40px in from the window (24 under 1024px), the nav a wash stage
 * down its side, inset 12px so its corners follow the sheet's, and the open pane on the paper
 * beside it under its own title ("You"), with the sheet's round close. Nothing rules them apart:
 * wash meets paper. The pane scrolls under soft edges, never a straight cut. Under 768px it is
 * the whole screen and one thing at a time: the list (`?settings=open`), or a pane with a way
 * back to it. The address says which pane is open (`?settings=you`); wider, `open` is the first.
 *
 *   +-----------------------------------------------------------+
 *   | +-----------+                                         (x) |
 *   | | Search    |   You                                       |
 *   | | You       |                                             |
 *   | | Your AI   |   About you                                 |
 *   | | ...       |   [ Your name                   Sam    ]    |
 *   | +-----------+                                             |
 *   +-----------------------------------------------------------+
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
  const jumps = useRef(0);
  const page = useRef<HTMLDivElement>(null);
  const narrow = useMediaQuery("(max-width: 767px)");
  const shown = section ?? "you";
  // A phone opened on Settings itself shows the list a pane is picked from.
  const listing = narrow && section === null;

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
    onOpenChange(false);
  };

  const Pane = PANES[shown];
  const title = listing ? "Settings" : paneOf(shown).label;
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        className="flex h-[calc(100dvh-48px)] max-h-[960px] w-[calc(100vw-48px)] max-w-[1280px] gap-0 overflow-hidden bg-sheet p-0 shadow-float max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:rounded-none max-sm:pt-[env(safe-area-inset-top)] max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-[1280px] sm:p-0 lg:h-[calc(100dvh-80px)] lg:w-[calc(100vw-80px)]"
        showCloseButton={false}
        onOpenAutoFocus={focusDialogTitle}
        aria-describedby={undefined}
      >
        <Tips>
          {narrow ? null : <SettingsNav current={shown} onPick={go} onJump={jump} />}
          <section className="flex min-w-0 flex-1 flex-col">
            {/* The title stands on the pane's own edge, where its groups start; the close keeps
                the sheet's corner. */}
            <header className="relative flex h-16 flex-none items-center sm:h-[72px]">
              <div className="mx-auto flex w-full max-w-4xl min-w-0 items-center gap-2 ps-3.5 pe-16 sm:px-6">
                {narrow && !listing ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="All settings"
                    onClick={() => onSectionChange(null, "replace")}
                    className="-ms-2 [&_svg]:size-5"
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                ) : null}
                <DialogTitle className="min-w-0 truncate">
                  {listing ? null : <span className="sr-only">Settings: </span>}
                  {title}
                </DialogTitle>
              </div>
              <SheetClose
                aria-label="Close settings"
                onClick={close}
                className="absolute end-4 top-1/2 -translate-y-1/2 sm:end-5"
              />
            </header>
            {listing ? (
              <SettingsNav page current={null} onPick={go} onJump={jump} />
            ) : (
              <div
                ref={page}
                className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable_both-edges] mask-t-from-[calc(100%-16px)] mask-b-from-[calc(100%-40px)]"
              >
                <div
                  key={shown}
                  className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-3.5 pt-2 pb-16 sm:px-6"
                >
                  <JumpedTo.Provider value={jumped}>
                    <Pane />
                  </JumpedTo.Provider>
                </div>
              </div>
            )}
          </section>
        </Tips>
      </DialogContent>
    </Dialog>
  );
}
