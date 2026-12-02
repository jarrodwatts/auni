"use client";

import { Import, KeyRound, Plus } from "lucide-react";
import { useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { depositAddresses, networkNames } from "@/components/money/portal/deposit-addresses";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Tip } from "@/components/page/page";
import { useAddMissingKey, useMe, useRefreshMe } from "@/components/personalization/use-me";
import { Address } from "@/components/ui/address";
import { CopyButton } from "@/components/ui/copy-button";
import { useApps } from "@/lib/data/apps";
import { depositNetworks } from "@/lib/data/portfolio";

import { BringSolanaDialog } from "./bring-solana-dialog";
import { SettingLink, SettingsGroup } from "./settings-layout";

/**
 * Your wallet: the addresses it takes money on, each whole in groups of four under the network
 * it's named by (one for every EVM network, led by Monad, one for Solana), and its keys: shown
 * only after the owner proves it's them, added to where one network is missing, or a Solana key
 * of their own brought in. Adding money and withdrawing are Money's.
 */
export function WalletPane() {
  const me = useMe();
  const { wallets, walletLacks, bringSolana } = me;
  const apps = useApps();
  const refreshMe = useRefreshMe();
  const addKey = useAddMissingKey();
  const { openSettings } = useAppDialogs();
  const [open, setOpen] = useState<"bring" | null>(null);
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
          <p className="px-4 py-3.5 text-body text-ink-2 sm:text-ui">Made with your first take</p>
        )}
      </SettingsGroup>

      <SettingsGroup
        id="setting-keys"
        label="Your keys"
        note={
          addKey.isSuccess || added
            ? "New address ready. Back it up from Show private keys."
            : addKey.isError
              ? "Couldn't create that address. Try again."
              : undefined
        }
      >
        <SettingLink
          icon={<KeyRound strokeWidth={1.75} />}
          label="Show private keys"
          tip={`${keeper?.does ?? `Kept on ${me.reach.machine}`}. Auni checks it's you before it shows them.`}
          disabled={!has}
          onClick={() => openSettings("keys")}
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
            icon={<Import strokeWidth={1.75} />}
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
    </>
  );
}

/**
 * One address as the owner checks one: its header, the coin of the network it's named by (Monad
 * for the EVM address, which takes money on eight more, every one named one hover away and read
 * aloud; Solana's) and where it works in words ("Monad + 8 networks", "Solana"), then the whole
 * address in groups of four, in two even lines where the sheet is narrow, with Copy beside it
 * (every copy's pill, CopyButton; under it at its end where a phone has no room beside it). Both
 * addresses are drawn the same way.
 *
 *   (M) Monad + 8 networks
 *   0x3dFf BD72 50bf F2cD 4F57                     ( ⧉ Copy )
 *   8a31 5cfA 55e8 31c0 cFF3
 */
function AddressCard({ address, networks }: ReturnType<typeof depositAddresses>[number]) {
  const [first] = networks;
  if (!first) return null;
  const more = networks.length - 1;
  const named = networkNames(networks);
  return (
    <div className="flex flex-col gap-2 px-4 pt-3.5 pb-4">
      <Tip tip={more > 0 ? named : undefined}>
        <span className="flex min-h-6 min-w-0 items-center gap-2.5 self-start">
          <NetworkMark network={first} size={24} coin />
          <span className="min-w-0 truncate text-body font-medium text-ink sm:text-ui">
            {first.networkName}
            {more > 0 ? ` + ${more} networks` : null}
            {more > 0 ? <span className="sr-only">: {named}</span> : null}
          </span>
        </span>
      </Tip>
      {/* Copy beside what it copies; where the two don't fit on a line, under it at its end. */}
      <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-3">
        <Address value={address} halves className="self-stretch sm:flex-1 sm:self-auto" />
        <CopyButton
          value={address}
          variant="secondary"
          size="xs"
          named={`your ${more > 0 ? "EVM" : first.networkName} address`}
          className="-me-1 bg-raised"
        />
      </div>
    </div>
  );
}
