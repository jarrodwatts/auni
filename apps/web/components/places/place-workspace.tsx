// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/
// AppSidebarLayout.tsx and ui/sidebar.tsx, commit 50a1a636): the off-canvas sidebar, its fixed
// toggle and Mod+B. MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { PanelLeft, PanelLeftClose } from "lucide-react";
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
import { ConversationLaunchStage } from "@/components/app/conversation-launch-stage";
import { CloseMobileThreadMenuContext } from "@/components/app/mobile-thread-menu";
import { useLiveThreadRows } from "@/components/app/use-threads";
import { useFirstRun } from "@/components/first-run/use-first-run";
import { buttonVariants } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { ArrivingContext } from "./arriving";
import { SearchProvider } from "./search-palette";
import { Sidebar, sidebarWidthFor } from "./sidebar";
import { Hint, shortcut } from "./sidebar-rows";
import { useStoredChoice, useStoredFlag } from "./stored-state";
import { MoreSheet, TabBar } from "./tab-bar";
import { usePlaceRoute } from "./use-places";

/** T3's breakpoint: under it the sidebar gives way to the phone's tab bar. */
const WIDE = "(min-width: 768px)";

/** What the floating tab bar covers at a phone's foot: its 62px, its 12px lift and a breath. */
const TAB_BAR_ROOM = "calc(62px + 24px + env(safe-area-inset-bottom))";

/**
 * T3 Code's frame. On a wide screen the sidebar sits at the left, its toggle fixed at the
 * corner so it never moves, and hides fully off the page (Mod+B); the place fills the rest. On a
 * phone, one place at a time over the floating tab bar, and a chat pushed over it.
 *
 * The shell sets three variables for what's inside: `--sidebar-width`, `--header-start` (where a
 * header's words start on a wide screen, clear of the toggle) and `--tab-bar-room` (what the tab
 * bar covers at a phone's foot). A place whose list scrolls under the bar marks itself
 * `data-under-tabs` and pads its own end by that room; any other place is kept clear of it.
 */
export function PlaceWorkspace({ children }: { readonly children: ReactNode }) {
  useLiveThreadRows();
  return (
    <SearchProvider>
      <PlaceShell>
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
          <ConversationLaunchStage />
        </div>
      </PlaceShell>
    </SearchProvider>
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
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sidebarShown = !firstRun;

  const toggle = useCallback(
    (next = !open) => {
      // Focus in a sidebar going away would be lost in it: it goes to the toggle instead.
      if (!next && shell.current?.querySelector("aside")?.contains(document.activeElement))
        toggleRef.current?.focus();
      setOpen(next);
    },
    [open, setOpen],
  );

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
    "--header-start": sidebarShown && !open ? "52px" : "20px",
    "--tab-bar-room": tabs ? TAB_BAR_ROOM : "0px",
  } as CSSProperties;

  return (
    <ArrivingContext value={arriving}>
      <TooltipProvider>
        <div
          ref={shell}
          style={style}
          className="group/shell relative flex h-dvh overflow-hidden bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
        >
          {sidebarShown ? (
            <>
              <div className="hidden h-full md:flex">
                <Sidebar
                  open={open}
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
              <Hint label="Toggle sidebar" keys={shortcut({ mod: true, key: "B" })}>
                <button
                  ref={toggleRef}
                  type="button"
                  aria-label={open ? "Hide sidebar" : "Show sidebar"}
                  aria-expanded={open}
                  aria-keyshortcuts="Meta+B Control+B"
                  onClick={() => toggle()}
                  className={cn(
                    buttonVariants({ variant: "ghost-ink", size: "icon-sm" }),
                    "fixed top-3 left-[calc(env(safe-area-inset-left)+13px)] z-50 hidden md:inline-flex [&_svg]:opacity-80",
                  )}
                >
                  {open ? <PanelLeftClose aria-hidden /> : <PanelLeft aria-hidden />}
                </button>
              </Hint>
            </>
          ) : null}
          <main
            id={firstRun ? undefined : "main-content"}
            className="flex min-h-0 min-w-0 flex-1 flex-col bg-background max-md:[&:not(:has([data-under-tabs]))]:pb-(--tab-bar-room)"
          >
            {children}
          </main>
          {tabs ? (
            <CloseMobileThreadMenuContext value={closeMore}>
              <TabBar moreOpen={moreOpen} onMore={() => setMoreOpen(true)} />
              <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
            </CloseMobileThreadMenuContext>
          ) : null}
        </div>
      </TooltipProvider>
    </ArrivingContext>
  );
}
