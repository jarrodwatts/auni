"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ReportPane } from "@/components/feedback/report-dialog";
import { AutoHeight } from "@/components/motion/auto-height";
import { Tips } from "@/components/page/page";
import { useRefreshMe } from "@/components/personalization/use-me";
import { Dialog, DialogContent, SheetBar, focusDialogTitle } from "@/components/ui/dialog";
import type { SettingsSection } from "@/lib/app-links";
import { durations, easings, reducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { AiPane } from "./ai-pane";
import { DevelopersPane } from "./developers-pane";
import { DevicesPane } from "./devices-pane";
import { HealthPane } from "./health-pane";
import { NetworksPane } from "./networks";
import { JumpedTo, type Jump } from "./settings-layout";
import { SettingsNav } from "./settings-nav";
import { paneOf, type SettingsSearchItem } from "./settings-search";
import { WalletKeysPane } from "./wallet-keys-dialog";
import { WalletPane } from "./wallet-pane";
import { YouPane } from "./you-pane";

/** How Settings moves between its panes: a step the browser's Back undoes, or not. */
export type SettingsStep = "push" | "replace" | "back";

const PANES: Record<SettingsSection, () => React.JSX.Element | null> = {
  you: YouPane,
  ai: AiPane,
  wallet: WalletPane,
  devices: DevicesPane,
  health: HealthPane,
  developers: DevelopersPane,
  networks: NetworksPane,
  report: ReportPane,
  keys: WalletKeysPane,
};

/**
 * Settings, as one Halo sheet with one thing in it at a time: its list (`?settings=open`), the
 * panes with what needs the owner at a row's end, or a pane, pushed over it. As tall as what it
 * holds, easing as that changes: on a computer's screen 448px wide (every sheet's width: Report a
 * problem's, Add money's, Withdraw's, so its keys pane reads as theirs) and in the middle of the
 * window, so a pane of another height grows or shrinks about that middle in one settle; on a phone
 * up from the bottom edge as every sheet is, as tall as its pane and no taller. Its bar is every
 * sheet's (SheetBar): the title in the middle, the list's Close, and on a pane Back to what it
 * opens from with Close still at its end (the page behind closes it too, as Escape does). The
 * list's search opens from the keyboard (`/`, Cmd/Ctrl+F): five rows need no field at rest.
 *
 *   +------------------------------+      +------------------------------+
 *   |          Settings          x |      |  <          You            x |
 *   |  [ (S) You                > ]|      |  [ Name             Sam  > ] |
 *   |  [ AI                     > ]|  ->  |  [ What Auni knows       > ] |
 *   |  [ Wallet                 > ]|      |                              |
 *   |  [ Devices                > ]|      |  [ Daily brief  8:00 am  > ] |
 *   |  [ (Auni) Health        1 > ]|      |                              |
 *   +------------------------------+      +------------------------------+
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
  // one it opens from (the list, Health for For developers, For developers for Networks), by the
  // browser's own Back when that's where they came from, else in this pane's place.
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

  // Where a search or a link landed is lit until the owner does anything: the setting scrolls
  // itself into view once drawn, which may be only once its pane's data is in, and Auni's light
  // fills it softly from then (LANDING) until a press or a key, when it fades.
  useEffect(() => {
    if (!jumped?.lit) return undefined;
    const { n } = jumped;
    const done = () => setJumped((now) => (now?.n === n ? { ...now, lit: false } : now));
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

  const sheet = useSheetPlace();
  const Pane = listing ? null : PANES[section];
  const parent = listing ? null : (paneOf(section).parent ?? null);
  const back = () => onSectionChange(parent, trail.from === parent ? "back" : "replace");
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        ref={sheet}
        sheetOnPhone
        className={cn(
          "flex max-h-[calc(100dvh-96px)] w-[calc(100vw-32px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md sm:p-0 max-sm:max-h-[calc(100dvh-72px)] max-sm:p-0",
          // A computer: where `useSheetPlace` puts its top, the middle of the window.
          "sm:top-[var(--sheet-top,48px)] sm:translate-y-0",
        )}
        showCloseButton={false}
        onOpenAutoFocus={focusDialogTitle}
        aria-describedby={undefined}
      >
        <Tips>
          <SheetBar
            title={
              listing ? (
                "Settings"
              ) : (
                <>
                  <span className="sr-only">Settings: </span>
                  {paneOf(section).label}
                </>
              )
            }
            onClose={close}
            closeLabel="Close settings"
            {...(listing
              ? {}
              : {
                  onBack: back,
                  backLabel: parent ? `Back to ${paneOf(parent).label}` : "All settings",
                  backAndClose: true,
                })}
            className="pb-1"
          />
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

/** How near a computer's sheet comes to the window's top and foot, as every dialog's does. */
const EDGE = 48;

/**
 * Where a computer's sheet stands: in the middle of the window, from how tall it is as laid out
 * (bar and pane), never nearer its top than EDGE. A pane of another height moves the top as
 * AutoHeight eases the height, on the same curve over the same time, so the sheet grows or
 * shrinks about its middle in one settle and never jumps; with reduced motion it steps. On a
 * phone it rises from the foot (dialog.tsx), so this top is a computer's alone. A ref for the
 * sheet, which is drawn only once the dialog opens.
 */
function useSheetPlace() {
  return useCallback((sheet: HTMLDivElement | null) => {
    const bar = sheet?.querySelector<HTMLElement>("[data-slot='sheet-bar']");
    // AutoHeight's content: the pane, whichever it is, as laid out.
    const pane = sheet?.querySelector<HTMLElement>("[data-slot='auto-height'] > div");
    if (!sheet || !bar || !pane) return undefined;
    const place = () => {
      const height = bar.offsetHeight + pane.offsetHeight;
      const top = Math.max(EDGE, (window.innerHeight - height) / 2);
      sheet.style.setProperty("--sheet-top", `${Math.round(top)}px`);
    };
    place();
    // Where it opens is its first place; after that, a move eases with the height.
    if (!reducedMotion()) sheet.style.transition = `top ${durations.resize}ms ${easings.settle}`;
    const observer = new ResizeObserver(place);
    observer.observe(pane);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);
}
