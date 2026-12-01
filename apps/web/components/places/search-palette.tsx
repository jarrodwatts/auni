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
import { cn } from "@/lib/utils";
import { WithdrawDialog } from "@/components/withdraw/withdraw-dialog";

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

/** The places search offers again once they've been opened: Money, Apps, Needs you, or a chat. */
const PLACE_PATH = /^\/app(?:\/apps|\/needs-you|\/chat\/[^/]+)?$/u;

/**
 * Search lives in one palette over everything, a Halo sheet opened by ⌘K (Ctrl+K) anywhere, by
 * the sidebar's search, or from More on a phone. It remembers where the person goes so an empty
 * search can offer it back.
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
          {/* A lighter veil than a dialog's: the palette is a glance, not a stop. */}
          <DialogPrimitive.Overlay className={cn(dialogOverlayClass, "opacity-50")} />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed top-[max(8px,env(safe-area-inset-top))] left-1/2 z-50 flex max-h-[min(600px,calc(100dvh-16px))] w-[calc(100vw-16px)] max-w-[560px] -translate-x-1/2 flex-col overflow-hidden rounded-sheet bg-sheet text-ink shadow-float outline-none duration-200 ease-in-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98 sm:top-[max(min(20vh,calc(92vh-600px)),8vh)] motion-reduce:animate-none"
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
