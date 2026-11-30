"use client";

import { DEPOSIT_WAIT_MS, type DepositCardWire, type NetworkKey } from "@auni/shared";
import { Wallet } from "lucide-react";
import { useEffect, useState } from "react";

import { useMoney } from "@/components/money/money-provider";
import {
  depositAddresses,
  networkNames,
  PLACEHOLDERS,
  watchedTokens,
} from "@/components/money/portal/deposit-addresses";
import {
  addressRowsClass,
  AddressRow,
  RowSkeleton,
} from "@/components/money/portal/portal-parts";
import { LogoImage, NoMark } from "@/components/brand/marks";
import { buttonVariants } from "@/components/ui/button";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import type { DepositNetwork } from "@/lib/data/portfolio";
import { dollarsToBaseUnits } from "@/lib/data/usdc";
import { formatUsdcBalance } from "@/lib/money";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

import { movedLine } from "./arrival-card";
import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";
import { FullAddress } from "./money/full-address";

/**
 * Where to send money in, as wait_for_deposit shows it: a quiet row in the thread, the network's
 * logo and "Add money", waiting until it lands, with the owner's own address (its code, and one
 * tap to copy) open under it while it waits, since that is what they came for. On several
 * networks, a row for each address. Once core lands it, the same row says what came in ("$750
 * arrived"), and Auni's reply under it says what's next. A day on, its wait is over (core tells
 * later money in their main chat): it still holds their addresses, folded, and watches for
 * nothing.
 */
export function DepositCard({ card }: { readonly card: DepositCardWire }) {
  const { depositNetworks, watchDeposits } = useMoney();
  const { landed, network } = card;
  // Stand-in addresses hold the rows' places until the account's wallets are ready.
  const ready = depositNetworks.length > 0;
  const promised = offeredOn(ready ? depositNetworks : PLACEHOLDERS, network);
  const addresses = depositAddresses(promised);
  const clipboard = useClipboardCopy();
  const find = (address: string | null) =>
    addresses.find((entry) => entry.address === address) ?? null;
  const copied = find(clipboard.copiedValue);
  // Several addresses: the one whose code is open, as Add money draws it.
  const [opened, setOpened] = useState<string | null>(null);
  const qr = find(opened);
  // One network is named once, by its logo, and its one address leads with its code.
  const one = network !== null && promised.length === 1 ? (addresses[0] ?? null) : null;

  const [shownAt] = useState(Date.now);
  const watching = landed === null && shownAt - Date.parse(card.updatedAt) < DEPOSIT_WAIT_MS;
  // A row drawn from history already landed is simply there; one landing on screen is said.
  const [drawnLanded] = useState(landed !== null);
  // Read the money more often while it waits on screen, so what lands shows sooner.
  useEffect(() => (watching ? watchDeposits() : undefined), [watching, watchDeposits]);

  if (landed) {
    const total = `${formatUsdcBalance(dollarsToBaseUnits(landed.usdValue))} arrived`;
    return (
      <>
        <QuietRow
          icon="check"
          mark={<EventMark coin={landed.moved[0]?.symbol ?? null} network={landed.network} />}
          title={total}
          more={
            <p className="text-caption text-muted-foreground tabular-nums">{movedLine(landed)}</p>
          }
        />
        <span aria-live="polite" className="sr-only">
          {drawnLanded ? "" : `${total}: ${movedLine(landed)}.`}
        </span>
      </>
    );
  }

  return (
    <>
      <QuietRow
        icon={watching ? "ring" : "none"}
        mark={
          promised[0] && network ? (
            <LogoImage fallback={<NoMark size={18} />} size={18} src={promised[0].logo} />
          ) : (
            <span className="flex size-[18px] flex-none items-center justify-center rounded-full bg-glyph-plate text-glyph-ink">
              <Wallet aria-hidden className="size-3" strokeWidth={2.25} />
            </span>
          )
        }
        title={card.title}
        status={watching ? "Waiting" : null}
        startOpen={watching}
        more={
          <div className="flex flex-col gap-3">
            {one && ready ? (
              <OneAddress
                address={one.address}
                copied={copied === one}
                names={networkNames(one.networks)}
                onCopy={() => clipboard.copy(one.address)}
              />
            ) : (
              <>
                <div className={addressRowsClass}>
                  {ready
                    ? addresses.map((entry) => (
                        <AddressRow
                          key={entry.address}
                          blocked={clipboard.blocked}
                          copied={copied === entry}
                          entry={entry}
                          on={qr === entry}
                          onToggleQr={() =>
                            setOpened(opened === entry.address ? null : entry.address)
                          }
                          onCopy={() => clipboard.copy(entry.address)}
                        />
                      ))
                    : addresses.map((entry) => <RowSkeleton key={entry.address} />)}
                </div>
                {qr ? (
                  <div className="flex flex-col items-center gap-3">
                    <QrCodeCanvas
                      label={`QR code for your ${networkNames(qr.networks)} address`}
                      size={168}
                      value={qr.address}
                    />
                    <p className="max-w-[320px] text-center font-mono text-caption break-all text-ink select-all">
                      {qr.address}
                    </p>
                  </div>
                ) : null}
              </>
            )}
            {[
              ...watchedTokens(card.tokens),
              ...(promised.length > 1 ? ["Only send on these networks."] : []),
            ].map((line) => (
              <p key={line} className="text-caption text-pretty text-muted-foreground">
                {line}
              </p>
            ))}
            {clipboard.blocked ? (
              <p role="alert" className="text-caption text-muted-foreground">
                Copying was blocked. Select the address to copy it.
              </p>
            ) : null}
          </div>
        }
      />
      <span aria-live="polite" className="sr-only">
        {copied ? `Copied your ${networkNames(copied.networks)} address.` : ""}
      </span>
    </>
  );
}

/** One network's address, as it is sent to: its code beside it in full, and one tap to copy it. */
function OneAddress({
  address,
  copied,
  names,
  onCopy,
}: {
  readonly address: string;
  readonly copied: boolean;
  readonly names: string;
  readonly onCopy: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <QrCodeCanvas
        className="flex-none"
        label={`QR code for your ${names} address`}
        size={128}
        value={address}
      />
      <div className="flex min-w-0 flex-1 basis-56 flex-col items-start gap-3">
        <div className="min-w-0">
          <p className="text-caption text-muted-foreground">Your {names} address</p>
          <FullAddress address={address} className="mt-1 block text-ui leading-6 select-all" />
        </div>
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Copy your ${names} address`}
          className={cn(buttonVariants({ size: "sm", variant: "secondary" }), "grid")}
        >
          {/* Both words share one cell, so the button never changes width. */}
          <span className={cn("[grid-area:1/1]", copied && "invisible")}>Copy address</span>
          <span className={cn("[grid-area:1/1]", !copied && "invisible")}>Copied</span>
        </button>
      </div>
    </div>
  );
}

/** The networks a card offers: the one they'll send on, or every one. */
function offeredOn(
  networks: readonly DepositNetwork[],
  key: NetworkKey | null,
): readonly DepositNetwork[] {
  return key ? networks.filter((entry) => entry.key === key) : networks;
}
