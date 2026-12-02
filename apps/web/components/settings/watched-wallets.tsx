"use client";

import { Binoculars, LoaderCircle, Plus, X } from "lucide-react";
import { useState } from "react";

import { useOwner } from "@/components/auth/owner-provider";
import {
  useAddWatchedWallet,
  useMe,
  useRemoveWatchedWallet,
} from "@/components/personalization/use-me";
import { shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { browserWallet, connect } from "@/lib/browser-wallet";
import { cn } from "@/lib/utils";

import { ADD, Disclosure, Refusal, refusal, RowButton, SETTINGS_INPUT } from "./settings-layout";

/**
 * The owner's wallets elsewhere, as Wallet's row: binoculars (Auni watches them; an eye under Show
 * private keys read as the same reveal), how many Auni watches at its end ("Add" until one is),
 * opening in place to each and the field another goes in.
 */
export function OtherWallets() {
  const me = useMe();
  const wallets = me.watchedWallets.length;
  return (
    <Disclosure
      id="setting-watched"
      row
      icon={<Binoculars />}
      title="Other wallets"
      hint={wallets > 0 ? String(wallets) : ADD}
    >
      <Watched />
    </Disclosure>
  );
}

/**
 * Wallets of the owner's elsewhere, which Auni may read and never move: each as its short form
 * (a list's), then the field another goes in, and what Auni sees there.
 */
function Watched() {
  const me = useMe();
  const { setOwner } = useOwner();
  const add = useAddWatchedWallet();
  const remove = useRemoveWatchedWallet();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const holdings = me.profileSignals?.watchedHoldings ?? [];
  const wallets = me.watchedWallets;

  const watch = async (address: string, label?: string) => {
    setError(null);
    if (!address.trim()) return;
    try {
      setOwner(await add.mutateAsync({ address: address.trim(), ...(label ? { label } : {}) }));
      setTyped("");
    } catch (caught) {
      setError(refusal(caught, "Enter a 0x address, name.eth, or Solana address."));
    }
  };
  const fromBrowser = async () => {
    const provider = browserWallet();
    if (!provider) return;
    setConnecting(true);
    setError(null);
    try {
      await watch(await connect(provider), "Browser wallet");
    } catch (caught) {
      setError(refusal(caught, "Your browser wallet didn't share an address."));
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {wallets.map((wallet) => (
        <div
          key={wallet.address}
          className="flex h-11 items-center gap-2 rounded-field bg-well ps-4 pe-1.5"
        >
          <span className="min-w-0 flex-1 truncate text-body text-ink sm:text-ui">
            {wallet.label ? <span className="me-2">{wallet.label}</span> : null}
            <span className="font-mono text-ink-2">{shortAddress(wallet.address)}</span>
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Stop watching ${wallet.label ?? wallet.address}`}
            disabled={remove.isPending}
            onClick={async () => setOwner(await remove.mutateAsync(wallet.address))}
            className="text-ink-2"
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      {wallets.length < 5 ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void watch(typed);
          }}
        >
          <input
            aria-label="A wallet address to watch"
            value={typed}
            placeholder="0x…, name.eth or Solana"
            autoCapitalize="none"
            autoCorrect="off"
            disabled={add.isPending}
            onChange={(event) => {
              setTyped(event.target.value);
              setError(null);
            }}
            className={cn(
              SETTINGS_INPUT,
              "min-w-[200px] flex-1 @lg/row:w-auto",
              typed && "font-mono",
            )}
          />
          <Button type="submit" size="sm" disabled={!typed.trim() || add.isPending}>
            {add.isPending ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Plus aria-hidden />
            )}
            Watch
          </Button>
          {browserWallet() ? (
            <RowButton disabled={connecting || add.isPending} onClick={() => void fromBrowser()}>
              From my browser wallet
            </RowButton>
          ) : null}
        </form>
      ) : null}
      {error ? <Refusal>{error}</Refusal> : null}
      {holdings.length > 0 ? (
        <p className="text-caption text-ink-2">
          Auni sees{" "}
          {holdings
            .slice(0, 6)
            .map(({ symbol }) => symbol)
            .join(", ")}
          {holdings.length > 6 ? ` and ${holdings.length - 6} more` : ""}
        </p>
      ) : null}
    </div>
  );
}
