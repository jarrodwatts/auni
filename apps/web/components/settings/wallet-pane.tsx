"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import {
  depositAddresses,
  networkNames,
  networksInBrief,
} from "@/components/money/portal/deposit-addresses";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { useAddMissingKey, useMe, useRefreshMe } from "@/components/personalization/use-me";
import { shortAddress } from "@/components/ui/address";
import { WithdrawDialog } from "@/components/withdraw/withdraw-dialog";
import { Tip } from "@/components/page/page";
import { useApps } from "@/lib/data/apps";
import { depositNetworks } from "@/lib/data/portfolio";

import { BringSolanaDialog } from "./bring-solana-dialog";
import { Setting, SETTINGS_BUTTON, SettingLink, SettingsGroup } from "./settings-layout";
import { WalletKeysDialog } from "./wallet-keys-dialog";

/** The most network marks shown beside one address. */
const MARKS = 5;

/**
 * Your wallet: the addresses it receives on (one for every EVM network, one for Solana), money
 * in and out, and the keys: shown only after the owner proves it's them, added to where one
 * network is missing, or a Solana key of their own brought in.
 */
export function WalletPane() {
  const me = useMe();
  const { wallets, walletLacks, bringSolana } = me;
  const apps = useApps();
  const refreshMe = useRefreshMe();
  const addKey = useAddMissingKey();
  const { openAddMoney } = useAppDialogs();
  const [open, setOpen] = useState<"withdraw" | "keys" | "bring" | null>(null);
  const [added, setAdded] = useState(false);
  const addresses = depositAddresses(depositNetworks(wallets));
  const has = addresses.length > 0;
  // Which wallet app keeps the keys, in its own words: "Keeps your keys on this computer".
  const keeper = apps.data?.apps.find(({ jobs, inUse }) => inUse && jobs.includes("keys"));

  return (
    <>
      <SettingsGroup
        id="setting-addresses"
        title="Your addresses"
        note={
          <Tip tip="Auni signs only the moves you allow">
            <span className="inline-flex items-center gap-1.5">
              <Lock aria-hidden className="size-3.5" />
              {keeper?.does ?? `Keys stay on ${me.reach.machine}`}
              <span className="sr-only">. Auni signs only the moves you allow.</span>
            </span>
          </Tip>
        }
      >
        {has ? (
          addresses.map(({ address, networks }) => (
            <AddressRow key={address} address={address} networks={networks} />
          ))
        ) : (
          <p className="px-3.5 py-3 text-caption leading-[1.5] text-ink-2 sm:px-4">
            No wallet yet. Auni makes one when you send your first take.
          </p>
        )}
      </SettingsGroup>

      <SettingsGroup id="setting-wallet-moves" title="Money">
        <SettingLink
          icon={<ArrowDownLeft />}
          label="Add money"
          tip="From an exchange or another wallet"
          onClick={() => openAddMoney()}
        />
        <SettingLink
          icon={<ArrowUpRight />}
          label="Withdraw"
          tip="To an exchange or another wallet"
          disabled={!has}
          onClick={() => setOpen("withdraw")}
        />
      </SettingsGroup>

      <SettingsGroup
        id="setting-keys"
        title="Your keys"
        note={
          addKey.isSuccess || added
            ? "Your new address is ready. Open Show your keys to back it up with the others."
            : addKey.isError
              ? "Couldn't create that address. Try again."
              : undefined
        }
      >
        <SettingLink
          icon={<ShieldCheck />}
          label="Show your keys"
          tip="To back them up. Auni checks it's you first."
          disabled={!has}
          onClick={() => setOpen("keys")}
        />
        {walletLacks ? (
          <SettingLink
            icon={<Plus />}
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
            icon={<KeyRound />}
            label="Use a Solana key you already have"
            tip="Paste it into a private field. Your AI never sees it."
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
      <WithdrawDialog
        open={open === "withdraw"}
        onOpenChange={(next) => setOpen(next ? "withdraw" : null)}
      />
      <WalletKeysDialog
        open={open === "keys"}
        onOpenChange={(next) => setOpen(next ? "keys" : null)}
      />
    </>
  );
}

/**
 * One address: its first network's mark, its ends in mono, the networks it receives on as small
 * marks (their names one hover away), and a way to copy it whole.
 */
function AddressRow({ address, networks }: ReturnType<typeof depositAddresses>[number]) {
  const [copied, setCopied] = useState(false);
  const [first] = networks;
  const more = networks.length - MARKS;
  return (
    <Setting
      lead={first ? <NetworkMark network={first} size={20} /> : undefined}
      label={<span className="font-mono">{shortAddress(address)}</span>}
      hint={
        networks.length > 1 ? (
          <Tip tip={networkNames(networks)}>
            <span className="inline-flex items-center gap-1.5">
              <span className="flex items-center">
                {networks.slice(0, MARKS).map((network, index) => (
                  <NetworkMark
                    key={network.key}
                    network={network}
                    size={14}
                    className="ring-[1.5px] ring-paper"
                    style={{ marginLeft: index === 0 ? 0 : -4, zIndex: MARKS - index }}
                  />
                ))}
              </span>
              {more > 0 ? <span className="tabular-nums">+{more}</span> : null}
              <span className="sr-only">{networksInBrief(networks)}</span>
            </span>
          </Tip>
        ) : undefined
      }
    >
      <button
        type="button"
        aria-label={`Copy your ${networks[0]?.networkName ?? ""} address`}
        onClick={() => {
          void navigator.clipboard.writeText(address);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1_800);
        }}
        className={SETTINGS_BUTTON}
      >
        {copied ? (
          <Check aria-hidden className="size-3.5" />
        ) : (
          <Copy aria-hidden className="size-3.5" />
        )}
        {copied ? "Copied" : "Copy"}
      </button>
    </Setting>
  );
}
