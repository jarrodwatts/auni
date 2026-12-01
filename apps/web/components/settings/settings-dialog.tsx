"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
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

import { AiPane } from "./ai-pane";
import { DevelopersPane } from "./developers-pane";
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
  developers: DevelopersPane,
};

/**
 * Settings, as one Halo sheet with one thing in it at a time: its list (`?settings=open`), each
 * pane's row showing how that part stands, or a pane, pushed over it. As tall as what it holds
 * (easing as that changes), its top edge fixed: 600px wide on a computer's screen, 48px from the
 * window's top, so moving between the list and a pane never moves the sheet, only its foot; on
 * a phone, up from the bottom edge as every sheet is, clear of the bar above. Its bar has one way
 * on, with the title in the middle: the list's round close, or a pane's back to what it opens
 * from (the page behind closes it too, as Escape does). The list's search opens from the
 * keyboard (`/`, Cmd/Ctrl+F): five rows need no field at rest.
 *
 *   +--------------------------------------+      +--------------------------------------+
 *   |              Settings            (x) |      |  <             You                   |
 *   |  [ (S) Sam                     >  ]  |      |  [ (S) Sam                         ] |
 *   |  [ (C) AI              Claude  >  ]  |  ->  |  [ Daily brief  Every day Weekdays ] |
 *   |  [ Wallet        0x3dFf...cFF3 >  ]  |      |  [ Time                 08:00 UTC  ] |
 *   |  [ (!) Health   1 move needs.. >  ]  |      |  [ What Auni knows               >  ] |
 *   +--------------------------------------+      +--------------------------------------+
 */
export function SettingsDialog({
  open,
  section,
  landing,
  onSectionChange,
  onOpenChange,
}: {
  readonly open: boolean;
  /** The pane open, or null for the list. */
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
  const listing = section === null;

  // Where the owner was in Settings just before, while it stays open: a pane's back goes to the
  // one it opens from (the list, or Health for For developers), by the browser's own Back when
  // that's where they came from, else in this pane's place.
  const [trail, setTrail] = useState<{
    readonly open: boolean;
    readonly at: SettingsSection | null;
    readonly from?: SettingsSection | null;
  }>({ open, at: section });
  if (open !== trail.open) setTrail({ open, at: section });
  else if (open && section !== trail.at) setTrail({ open, at: section, from: trail.at });

  // A link naming a setting lands on it as a search does (n 0, as a search's are 1 and up).
  // The list's search, open from its bar; shut again whenever the list isn't showing.
  const [finding, setFinding] = useState(false);
  if (finding && (!open || !listing)) setFinding(false);
  const [linked, setLinked] = useState<string | null>(null);
  if (landing !== linked) {
    setLinked(landing);
    if (landing !== null) setJumped({ n: 0, target: landing, lit: true });
  }

  useEffect(() => {
    if (open) refreshMe();
  }, [open, refreshMe]);

  // Where a search landed washes in Auni's colour for a moment (the setting scrolls itself into
  // view once drawn). Where a link landed (n 0) stays washed until the owner does anything, as a
  // page's linked line stays marked: they came for it, and may look away first.
  useEffect(() => {
    if (!jumped?.lit) return undefined;
    const done = () => setJumped({ ...jumped, lit: false });
    if (jumped.n > 0) {
      const timer = window.setTimeout(done, FLASH_MS);
      return () => window.clearTimeout(timer);
    }
    window.addEventListener("pointerdown", done);
    window.addEventListener("keydown", done);
    return () => {
      window.removeEventListener("pointerdown", done);
      window.removeEventListener("keydown", done);
    };
  }, [jumped]);

  // Each pane and the list open at their top.
  useEffect(() => {
    page.current?.closest("[data-slot='auto-height']")?.scrollTo({ top: 0 });
  }, [section]);

  const go = (next: SettingsSection) => {
    setJumped(null);
    onSectionChange(next, "push");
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

  const Pane = listing ? null : PANES[section];
  const parent = listing ? null : (paneOf(section).parent ?? null);
  const back = () => onSectionChange(parent, trail.from === parent ? "back" : "replace");
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        sheetOnPhone
        className="flex max-h-[calc(100dvh-96px)] w-[calc(100vw-32px)] flex-col gap-0 overflow-hidden p-0 sm:top-12 sm:max-w-[600px] sm:translate-y-0 sm:p-0 max-sm:max-h-[calc(100dvh-72px)] max-sm:p-0"
        showCloseButton={false}
        onOpenAutoFocus={focusDialogTitle}
        aria-describedby={undefined}
      >
        <Tips>
          <header className="grid h-14 flex-none grid-cols-[48px_minmax(0,1fr)_48px] items-center px-2 sm:h-16 sm:px-3">
            {listing ? (
              <span />
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label={parent ? `Back to ${paneOf(parent).label}` : "All settings"}
                onClick={back}
                className="justify-self-start [&_svg]:size-5"
              >
                <ChevronLeft aria-hidden />
              </Button>
            )}
            <DialogTitle className="truncate text-center text-heading">
              {listing ? null : <span className="sr-only">Settings: </span>}
              {listing ? "Settings" : paneOf(section).label}
            </DialogTitle>
            {listing ? (
              <SheetClose
                aria-label="Close settings"
                onClick={close}
                className="justify-self-end"
              />
            ) : (
              <span />
            )}
          </header>
          <AutoHeight className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain mask-t-from-[calc(100%-12px)] mask-b-from-[calc(100%-24px)]">
            <div
              ref={page}
              key={section ?? "list"}
              className="flex flex-col gap-6 px-3 pt-3 pb-4 sm:px-6 sm:pb-7"
            >
              {Pane ? (
                <JumpedTo.Provider value={jumped}>
                  <Pane />
                </JumpedTo.Provider>
              ) : (
                <SettingsNav finding={finding} onFinding={setFinding} onPick={go} onJump={jump} />
              )}
            </div>
          </AutoHeight>
        </Tips>
      </DialogContent>
    </Dialog>
  );
}
