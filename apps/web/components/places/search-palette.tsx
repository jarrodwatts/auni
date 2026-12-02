"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useMe } from "@/components/personalization/use-me";
import { dialogOverlayClass } from "@/components/ui/dialog";
import { WithdrawDialog } from "@/components/withdraw/withdraw-dialog";
import { cn } from "@/lib/utils";

import { SearchPanel } from "./search-panel";
import { rememberRecentPlace } from "./stored-state";

interface SearchContextValue {
  /** Opens the ⌘K palette. */
  readonly openSearch: () => void;
  /** Withdraw straight from search: its own popup once there's a wallet, otherwise Settings' wallet. */
  readonly withdraw: () => void;
}

const SearchContext = createContext<SearchContextValue>({
  openSearch: () => undefined,
  withdraw: () => undefined,
});

export function useSearch(): SearchContextValue {
  return useContext(SearchContext);
}

/**
 * What the shell's own sheets (search, More) lay over the window: the paper, frosted, where a
 * dialog lays its ink scrim. Ways around are not questions: the page behind steps back, a little
 * out of focus, rather than greying, so nothing of it (an ink Add money, a figure, a chart's
 * line) competes with the sheet, yet it still reads as the place the owner goes back to (an 8px
 * blur; 12px all but erased it), and the sheet's one float shadow is what lifts it (2026-12-02
 * shell council: the grey scrim was the shadcn dialog left in the shell).
 */
export const VEIL_CLASS_NAME = cn(dialogOverlayClass, "bg-frost backdrop-blur-sm");

/** The places search offers again once they've been opened: Money, Apps, Needs you, or a chat. */
const PLACE_PATH = /^\/app(?:\/apps|\/needs-you|\/chat\/[^/]+)?$/u;

/**
 * Search lives in one sheet over everything, opened by ⌘K (Ctrl+K) anywhere, by the sidebar's
 * search or by Chats' on a phone. On a wide screen it hangs 12px under the page's bar, 480px wide
 * (as wide as its rows need), its field first, in the middle of the window, which its frost
 * covers, the sidebar too: the frame it stands in is the window, so it is centred there, not on
 * the page beside the sidebar as a dialog is (2026-12-02 shell council: it sat 132px right of
 * the frosted window's middle). Under the bar it covers what a page leads with (Money's total)
 * instead of cutting it in half at its edge, and above it there is only the bar. On a phone it
 * rises from where the tab bar stands, on the bar's gutters, its field at the thumb, as tall as
 * what answers. It remembers where the person goes so an empty search can offer it back.
 */
export function SearchProvider({ children }: { readonly children: ReactNode }) {
  // Each opening is a fresh search, even one reopened while the last is still fading out.
  const [palette, setPalette] = useState({ open: false, session: 0 });
  const setOpen = useCallback(
    (open: boolean | ((was: boolean) => boolean)) =>
      setPalette((was) => {
        const next = typeof open === "function" ? open(was.open) : open;
        if (next === was.open) return was;
        return { open: next, session: next ? was.session + 1 : was.session };
      }),
    [],
  );
  const [withdrawing, setWithdrawing] = useState(false);
  const { wallets } = useMe();
  const { openSettings } = useAppDialogs();
  const pathname = usePathname();

  useEffect(() => {
    if (PLACE_PATH.test(pathname)) rememberRecentPlace(pathname);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      if (event.key.toLocaleLowerCase() !== "k") return;
      event.preventDefault();
      setOpen((was) => !was);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const withdraw = useCallback(() => {
    if (wallets?.evm) setWithdrawing(true);
    else openSettings("wallet");
  }, [openSettings, wallets?.evm]);
  const value = useMemo(() => ({ openSearch: () => setOpen(true), withdraw }), [setOpen, withdraw]);
  const close = useCallback(() => setOpen(false), [setOpen]);

  return (
    <SearchContext value={value}>
      {children}
      <DialogPrimitive.Root open={palette.open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className={VEIL_CLASS_NAME} />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-1/2 z-50 flex max-h-[min(560px,calc(100dvh-24px))] w-[calc(100vw-32px)] max-w-[480px] -translate-x-1/2 flex-col overflow-hidden rounded-sheet bg-sheet text-ink shadow-float outline-none duration-200 ease-drawer data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 md:top-16 md:bottom-auto md:max-h-[min(520px,calc(100dvh-128px))] md:data-[state=closed]:slide-out-to-top-2 md:data-[state=open]:slide-in-from-top-2 motion-reduce:animate-none"
          >
            <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
            <SearchPanel key={palette.session} onDone={close} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <WithdrawDialog open={withdrawing} onOpenChange={setWithdrawing} />
    </SearchContext>
  );
}
