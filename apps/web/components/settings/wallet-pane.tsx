"use client";

import { Check, Copy, Import, KeyRound, Plus } from "lucide-react";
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
 * Your wallet: the addresses it takes money on, each whole in groups of four, as two even lines,
 * under the marks of the networks it works on (one for every EVM network, one for Solana), and
 * its keys: shown only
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
          <p className="px-4 py-3.5 text-body text-ink-2 sm:text-ui">Made with your first take</p>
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
          icon={<KeyRound strokeWidth={1.75} />}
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
      <WalletKeysDialog
        open={open === "keys"}
        onOpenChange={(next) => setOpen(next ? "keys" : null)}
      />
    </>
  );
}

/** How many networks' marks a shared address shows before the rest are a count. */
const MARKS_SHOWN = 3;

/**
 * One address as the owner checks one: the marks of the networks it takes money on (Monad's
 * first; past three, how many more, each named one hover away), or the one network's mark and
 * name; a copy beside them, and the whole address under them in groups of four, two even lines.
 *
 *   (M)(B)(A) +6                                (copy)
 *   0x3dFf BD72 50bf F2cD 4F57
 *   8a31 5cfA 55e8 31c0 cFF3
 */
function AddressCard({ address, networks }: ReturnType<typeof depositAddresses>[number]) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === address;
  const [first] = networks;
  if (!first) return null;
  const many = networks.length > 1;
  const more = networks.length - MARKS_SHOWN;
  return (
    <div className="flex flex-col gap-2 px-4 pt-3 pb-4">
      <div className="flex min-h-9 items-center gap-3">
        <Tip tip={many ? networkNames(networks) : undefined}>
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <span aria-hidden className="flex flex-none -space-x-1">
              {networks.slice(0, many ? MARKS_SHOWN : 1).map((network) => (
                // Each cut out of the wash, so tucked together they stay discs.
                <span key={network.key} className="flex rounded-full ring-2 ring-wash">
                  <NetworkMark network={network} size={24} />
                </span>
              ))}
            </span>
            <span className="min-w-0 truncate text-body font-medium text-ink sm:text-ui">
              {many ? (
                <>
                  {more > 0 ? (
                    <span aria-hidden className="text-ink-2 tabular-nums">
                      +{more}
                    </span>
                  ) : null}
                  <span className="sr-only">{networkNames(networks)}</span>
                </>
              ) : (
                first.networkName
              )}
            </span>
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
      <Address value={address} halves />
      {clipboard.blocked ? (
        <p role="alert" className="text-caption text-ink-2">
          Copying was blocked. Select it to copy it.
        </p>
      ) : null}
    </div>
  );
}
