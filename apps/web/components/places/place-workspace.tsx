// The off-canvas sidebar and Mod+B are adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/AppSidebarLayout.tsx and ui/sidebar.tsx, commit 50a1a636). MIT
// License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { requestComposerFocus } from "@/components/app/composer";
import { ConversationLaunchStage, HeroFlight } from "@/components/app/conversation-launch-stage";
import { CloseMobileThreadMenuContext } from "@/components/app/mobile-thread-menu";
import { useLiveThreadRows } from "@/components/app/use-threads";
import { ThreadMarks } from "@/components/conversation/turn-mark";
import { useFirstRun } from "@/components/first-run/use-first-run";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { ArrivingContext } from "./arriving";
import { SearchProvider } from "./search-palette";
import { Sidebar, SidebarGlyph, sidebarWidthFor } from "./sidebar";
import { Hint, ICON_BUTTON_CLASS_NAME, shortcut } from "./sidebar-rows";
import { useStoredChoice, useStoredFlag } from "./stored-state";
import { TabBar } from "./tab-bar";
import { usePlaceRoute } from "./use-places";

/** Under this width the sidebar gives way to the phone's tab bar. */
const WIDE = "(min-width: 768px)";

/**
 * What the floating tab bar covers at a phone's foot: its 62px, its 12px lift and a breath. A
 * page keeps clear of it, unless it scrolls and says so (`data-under-tabs`): then it runs under
 * the bar to the screen's foot, and its own end pads this much so its last row clears the bar.
 */
const TAB_BAR_ROOM = "calc(62px + 24px + env(safe-area-inset-bottom))";

/**
 * The shell. On a wide screen the sidebar sits at the left and hides fully off the page (Mod+B,
 * or the two-line glyph beside its wordmark), leaving that glyph alone in the page's corner to
 * bring it back; the place fills the rest. On a phone, one place at a time above the floating tab
 * bar, which floats over what scrolls, and a chat pushed over it.
 *
 * The shell sets three variables for what's inside: `--sidebar-width`, `--header-start` (where a
 * header's words start on a wide screen, clear of the toggle) and `--tab-bar-room` (what the tab
 * bar covers at a phone's foot, which a page keeps clear, or a scroller pads its end by).
 */
export function PlaceWorkspace({ children }: { readonly children: ReactNode }) {
  useLiveThreadRows();
  // One timing for every tooltip in the shell, the search palette's rows among them.
  return (
    <TooltipProvider>
      <SearchProvider>
        <PlaceShell>
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Each chat's one Auni, the same from its launch stage into the chat itself. */}
            <ThreadMarks>
              {children}
              <ConversationLaunchStage />
              <HeroFlight />
            </ThreadMarks>
          </div>
        </PlaceShell>
      </SearchProvider>
    </TooltipProvider>
  );
}

const onWindowResize = (then: () => void) => {
  window.addEventListener("resize", then);
  return () => window.removeEventListener("resize", then);
};
const windowWidth = () => window.innerWidth;
/** On the server there is no window: the width saved is drawn as it is. */
const anyWidth = () => Number.POSITIVE_INFINITY;

function PlaceShell({ children }: { readonly children: ReactNode }) {
  const route = usePlaceRoute();
  const router = useRouter();
  const firstRun = useFirstRun();
  const [wasFirstRun, setWasFirstRun] = useState(firstRun);
  const [arriving, setArriving] = useState(false);
  if (wasFirstRun !== firstRun) {
    setWasFirstRun(firstRun);
    setArriving(!firstRun);
  }
  const [open, setOpen] = useStoredFlag("auni:sidebar-open", true);
  const [storedWidth, setStoredWidth] = useStoredChoice("auni:sidebar-width");
  // The width the owner left it at, fitted to this window as it is now.
  const viewport = useSyncExternalStore(onWindowResize, windowWidth, anyWidth);
  const width = sidebarWidthFor(storedWidth, viewport);
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const shell = useRef<HTMLDivElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const hideRef = useRef<HTMLButtonElement>(null);
  /** Focus was on a control that the toggle takes away: hand it to the one that replaces it. */
  const moveFocus = useRef(false);
  const sidebarShown = !firstRun;

  const toggle = useCallback(
    (next = !open) => {
      const active = document.activeElement;
      moveFocus.current = next
        ? active === showRef.current
        : Boolean(shell.current?.querySelector("aside")?.contains(active));
      setOpen(next);
    },
    [open, setOpen],
  );

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (open ? hideRef : showRef).current?.focus();
  }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLocaleLowerCase();
      if (event.shiftKey && key === "o") {
        event.preventDefault();
        router.push("/app/new");
        requestComposerFocus("new");
      } else if (!event.shiftKey && key === "b" && sidebarShown && matchMedia(WIDE).matches) {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [router, sidebarShown, toggle]);

  const tabs = !firstRun && route.kind !== "chat";
  const style = {
    "--sidebar-width": `${width}px`,
    "--header-start": sidebarShown && !open ? "60px" : "20px",
    "--tab-bar-room": tabs ? TAB_BAR_ROOM : "0px",
  } as CSSProperties;

  return (
    <ArrivingContext value={arriving}>
      <div
        ref={shell}
        style={style}
        className="group/shell relative flex h-dvh overflow-hidden bg-paper pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
      >
        {sidebarShown ? (
          <>
            <div className="hidden h-full md:flex">
              <Sidebar
                open={open}
                hideRef={hideRef}
                onResize={(next) =>
                  shell.current?.style.setProperty("--sidebar-width", `${next}px`)
                }
                onResized={(next) => setStoredWidth(String(next))}
                onReset={() => {
                  setStoredWidth(null);
                  // Back to the default, fitted to this window as every drawn width is.
                  shell.current?.style.setProperty(
                    "--sidebar-width",
                    `${sidebarWidthFor(null, window.innerWidth)}px`,
                  );
                }}
                onHide={() => toggle(false)}
              />
            </div>
            <Hint label="Show sidebar" keys={shortcut({ mod: true, key: "B" })}>
              <button
                ref={showRef}
                type="button"
                aria-label="Show sidebar"
                aria-expanded={false}
                aria-keyshortcuts="Meta+B Control+B"
                onClick={() => toggle(true)}
                className={cn(
                  ICON_BUTTON_CLASS_NAME,
                  "fixed top-1.5 left-[calc(env(safe-area-inset-left)+14px)] z-50 hidden size-10 text-ink [&_svg]:size-5",
                  !open && "md:inline-grid",
                )}
              >
                <SidebarGlyph shown={false} />
              </button>
            </Hint>
          </>
        ) : null}
        <main
          id={firstRun ? undefined : "main-content"}
          className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper [anchor-name:--auni-main] max-md:pb-(--tab-bar-room) max-md:has-[[data-under-tabs]]:pb-0"
        >
          {children}
        </main>
        {tabs ? (
          <CloseMobileThreadMenuContext value={closeMore}>
            <TabBar moreOpen={moreOpen} onMoreChange={setMoreOpen} />
          </CloseMobileThreadMenuContext>
        ) : null}
      </div>
    </ArrivingContext>
  );
}
