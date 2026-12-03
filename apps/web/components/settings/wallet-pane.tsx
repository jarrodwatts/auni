"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { depositAddresses, networkNames } from "@/components/money/portal/deposit-addresses";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Tip } from "@/components/page/page";
import { useAddMissingKey, useMe, useRefreshMe } from "@/components/personalization/use-me";
import { Address } from "@/components/ui/address";
import { CopyButton } from "@/components/ui/copy-button";
import { useApps } from "@/lib/data/apps";
import { depositNetworks, type DepositNetwork } from "@/lib/data/portfolio";

import { BringSolanaDialog } from "./bring-solana-dialog";
import { SettingLink, SettingsGroup } from "./settings-layout";
import { OtherWallets } from "./watched-wallets";

/**
 * Your wallet: the addresses it takes money on, each whole in groups of four under the networks
 * it works on (one for every EVM network, led by Monad, one for Solana), and its keys: shown
 * only after the owner proves it's them, added to where one network is missing, or a Solana key
 * of their own brought in; then the owner's wallets elsewhere, which Auni only watches. Adding
 * money and withdrawing are Money's.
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
        label="Your keys and other wallets"
        note={
          addKey.isSuccess || added
            ? "New address ready. Back it up from Private keys."
            : addKey.isError
              ? "Couldn't create that address. Try again."
              : undefined
        }
      >
        <SettingLink
          label="Private keys"
          tip={`${keeper?.does ?? `Kept on ${me.reach.machine}`}. Auni checks it's you before it shows them.`}
          disabled={!has}
          onClick={() => openSettings("keys")}
        />
        {walletLacks ? (
          <SettingLink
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
            label="Bring your Solana key"
            tip="Pasted into a private field your AI never sees"
            onClick={() => setOpen("bring")}
          />
        ) : null}
        <OtherWallets />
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
 * One address as the owner checks one: where it works shown, not listed (the coin of the network
 * it's named by and its name, and for the EVM address a few of the other networks' coins tucked
 * behind one another and how many more, "+5 v" in ink-2, every network named one tap or hover away
 * and read aloud), Copy at that line's end as its mark and word (no capsule to weigh against the
 * coins), then the whole address in groups of four, in two even lines. Both addresses are drawn
 * the same way.
 *
 *   (M) Monad (B(A(P +5 v                             ⧉ Copy
 *   0x3dFf BD72 50bf F2cD 4F57
 *   8a31 5cfA 55e8 31c0 cFF3
 */
function AddressCard({ address, networks }: ReturnType<typeof depositAddresses>[number]) {
  const [first, ...rest] = networks;
  if (!first) return null;
  const named = networkNames(networks);
  return (
    <div className="flex flex-col gap-2 px-4 pt-3 pb-4">
      <div className="flex min-h-8 items-center gap-3">
        <Tip tip={rest.length > 0 ? named : undefined}>
          <span
            tabIndex={rest.length > 0 ? 0 : undefined}
            className="-mx-1.5 flex min-h-8 min-w-0 items-center gap-2 rounded-full px-1.5 focus-ring"
          >
            <NetworkMark network={first} size={24} coin />
            <span className="flex-none text-body font-medium text-ink sm:text-ui">
              {first.networkName}
              {rest.length > 0 ? <span className="sr-only">, and {networkNames(rest)}</span> : null}
            </span>
            {rest.length > 0 ? <NetworkStack networks={rest} /> : null}
          </span>
        </Tip>
        <CopyButton
          value={address}
          variant="ghost"
          size="xs"
          named={`your ${rest.length > 0 ? "EVM" : first.networkName} address`}
          className="ms-auto -me-2.5 text-ink-2 hover:text-ink sm:-me-2"
        />
      </div>
      <Address value={address} halves />
    </div>
  );
}

/** How many of the other networks show as coins; the rest are counted after them. */
const SHOWN = 3;

/**
 * How far each coin in a stack sits from the one before it, as a share of its size: enough of
 * each shows that its mark reads.
 */
const STEP = 0.72;

/**
 * The other networks an address takes money on, as a few of their coins tucked behind one another,
 * the first in front, each cut from the wash it sits on (as Money's Other row tucks its pair), then
 * how many more there are. Every one is named by the tip over the line it ends.
 */
function NetworkStack({ networks }: { readonly networks: readonly DepositNetwork[] }) {
  const size = 18;
  const shown = networks.slice(0, SHOWN);
  const more = networks.length - shown.length;
  return (
    <span aria-hidden className="flex flex-none items-center gap-1.5">
      <span className="flex items-center p-0.5">
        {shown.map((network, index) => (
          <span
            key={network.key}
            className="relative flex rounded-full ring-2 ring-wash"
            style={{
              zIndex: shown.length - index,
              marginLeft: index === 0 ? 0 : -Math.round(size * (1 - STEP)),
            }}
          >
            <NetworkMark network={network} size={size} coin />
          </span>
        ))}
      </span>
      {more > 0 ? (
        <span className="flex items-center gap-0.5 text-body font-medium text-ink-2 tabular-nums sm:text-ui">
          +{more}
          {/* It opens: every network by name (2026-12-03 council: "+5" alone read as a count). */}
          <ChevronDown aria-hidden className="size-3.5 text-ink-3" />
        </span>
      ) : null}
    </span>
  );
}
