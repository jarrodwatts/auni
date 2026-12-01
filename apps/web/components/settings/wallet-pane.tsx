"use client";

import { Check, Copy, KeyRound, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { depositAddresses, networkNames } from "@/components/money/portal/deposit-addresses";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Tip } from "@/components/page/page";
import { useAddMissingKey, useMe, useRefreshMe } from "@/components/personalization/use-me";
import { Address } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { useApps } from "@/lib/data/apps";
import { depositNetworks } from "@/lib/data/portfolio";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { BringSolanaDialog } from "./bring-solana-dialog";
import { SettingLink, SettingsGroup } from "./settings-layout";
import { WalletKeysDialog } from "./wallet-keys-dialog";

/**
 * Your wallet: the addresses it takes money on, each whole in groups of four under the marks of
 * the networks it works on (one for every EVM network, one for Solana), and its keys: shown only
 * after the owner proves it's them, added to where one network is missing, or a Solana key of
 * their own brought in. Adding money and withdrawing are Money's.
 */
export function WalletPane() {
  const me = useMe();
  const { wallets, walletLacks, bringSolana } = me;
  const apps = useApps();
  const refreshMe = useRefreshMe();
  const addKey = useAddMissingKey();
  const [open, setOpen] = useState<"keys" | "bring" | null>(null);
  const [added, setAdded] = useState(false);
  const addresses = depositAddresses(depositNetworks(wallets));
  const has = addresses.length > 0;
  // Which wallet app keeps the keys, in its own words: "Keeps your keys on this computer".
  const keeper = apps.data?.apps.find(({ jobs, inUse }) => inUse && jobs.includes("keys"));

  return (
    <>
      <SettingsGroup id="setting-addresses" label="Your addresses">
        {has ? (
          addresses.map(({ address, networks }) => (
            <AddressCard key={address} address={address} networks={networks} />
          ))
        ) : (
          <p className="px-4 py-3.5 text-body text-ink-2 sm:text-ui">
            Made with your first take
          </p>
        )}
      </SettingsGroup>

      <SettingsGroup
        id="setting-keys"
        label="Your keys"
        note={
          addKey.isSuccess || added
            ? "New address ready. Back it up from Show your keys."
            : addKey.isError
              ? "Couldn't create that address. Try again."
              : undefined
        }
      >
        <SettingLink
          icon={<ShieldCheck strokeWidth={1.75} />}
          label="Show your keys"
          tip={`${keeper?.does ?? `Kept on ${me.reach.machine}`}. Auni checks it's you before it shows them.`}
          disabled={!has}
          onClick={() => setOpen("keys")}
        />
        {walletLacks ? (
          <SettingLink
            icon={<Plus strokeWidth={1.75} />}
            label={
              walletLacks === "solana"
                ? "Add a Solana address"
                : "Add an address for Monad, Base, and more"
            }
            tip="A new key, kept beside the one you have"
            disabled={addKey.isPending}
            onClick={() => addKey.mutate()}
          />
        ) : null}
        {bringSolana ? (
          <SettingLink
            icon={<KeyRound strokeWidth={1.75} />}
            label="Bring your Solana key"
            tip="Pasted into a private field your AI never sees"
            onClick={() => setOpen("bring")}
          />
        ) : null}
      </SettingsGroup>

      {bringSolana ? (
        <BringSolanaDialog
          field={bringSolana}
          open={open === "bring"}
          onOpenChange={(next) => setOpen(next ? "bring" : null)}
          onDone={() => {
            setOpen(null);
            setAdded(true);
            refreshMe();
          }}
        />
      ) : null}
      <WalletKeysDialog
        open={open === "keys"}
        onOpenChange={(next) => setOpen(next ? "keys" : null)}
      />
    </>
  );
}

/**
 * One address as the owner checks one: the network it's for (its mark and name), or for one that
 * takes money on several, how many (its first marks, each named one hover away); a copy beside
 * that, and the whole address under it in groups of four.
 */
function AddressCard({ address, networks }: ReturnType<typeof depositAddresses>[number]) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === address;
  const [first] = networks;
  if (!first) return null;
  // One network is named; one address for several says how many, its first marks before it.
  const many = networks.length > 1;
  const marks = networks.slice(0, 3);
  return (
    <div className="flex flex-col gap-2.5 px-4 pt-3 pb-4">
      <div className="flex min-h-10 items-center gap-3">
        <span className="flex flex-none items-center">
          {marks.map((network, index) => (
            <NetworkMark
              key={network.key}
              network={network}
              size={24}
              className={index > 0 ? "-ms-2 ring-2 ring-wash" : "ring-2 ring-wash"}
              style={{ zIndex: marks.length - index }}
            />
          ))}
        </span>
        <Tip tip={many ? networkNames(networks) : undefined}>
          <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
            {many ? `${networks.length} networks` : first.networkName}
            {many ? <span className="sr-only">: {networkNames(networks)}</span> : null}
          </span>
        </Tip>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => clipboard.copy(address)}
          aria-label={copied ? "Copied" : `Copy your ${many ? "EVM" : first.networkName} address`}
          className="-me-1.5 text-ink-2"
        >
          {copied ? <Check aria-hidden className="text-ink" /> : <Copy aria-hidden />}
        </Button>
      </div>
      <Address value={address} />
      {clipboard.blocked ? (
        <p role="alert" className="text-caption text-ink-2">
          Copying was blocked. Select it to copy it.
        </p>
      ) : null}
    </div>
  );
}
