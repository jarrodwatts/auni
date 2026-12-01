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
import { addressRowsClass, AddressRow, RowSkeleton } from "@/components/money/portal/portal-parts";
import { LogoImage, NoMark } from "@/components/brand/marks";
import { buttonVariants } from "@/components/ui/button";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import type { DepositNetwork } from "@/lib/data/portfolio";
import { dollarsToBaseUnits } from "@/lib/data/usdc";
import { formatUsdcBalance } from "@/lib/money";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { Address } from "@/components/ui/address";
import { cn } from "@/lib/utils";

import { movedLine } from "./arrival-card";
import { QuietRow, Working } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Where to send money in, as wait_for_deposit shows it: a stub in the thread, the network's logo,
 * "Add money on Base" and Auni at work beside "Waiting", open while it waits on the owner's own
 * address as they send to it: its code, the address whole in groups of four, and Copy. On several
 * networks, a row for each address. Once core lands it, the same stub is its receipt ("$750
 * arrived"), and Auni's reply under it says what's next. A day on, its wait is over (core tells
 * later money in their main chat): it still holds their addresses, folded, and watches for
 * nothing.
 *
 *   ╭──────────────────────────────────────────────╮
 *   │ (B)  Add money on Base                       │
 *   │      ◌ Waiting                               │
 *   │ ┌────────┐                                   │
 *   │ │  code  │  0x3dFf BD72 50bf F2cD 4F57       │
 *   │ │        │  8a31 5cfA 55e8 31c0 cFF3         │
 *   │ └────────┘  [Copy address]                   │
 *   ╰──────────────────────────────────────────────╯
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
  // One network is named once, by its logo and in the title, and its one address leads with its
  // code.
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
          mark={<EventMark coin={landed.moved[0]?.symbol ?? null} network={landed.network} />}
          title={total}
          more={<p className="text-ui text-ink-2 tabular-nums">{movedLine(landed)}</p>}
        />
        <span aria-live="polite" className="sr-only">
          {drawnLanded ? "" : `${total}: ${movedLine(landed)}.`}
        </span>
      </>
    );
  }

  const where = promised[0] && network ? promised[0] : null;
  const mark = where ? (
    <LogoImage fallback={<NoMark size={28} />} size={28} src={where.logo} />
  ) : (
    <span className="flex size-7 flex-none items-center justify-center rounded-full bg-raised text-ink">
      <Wallet aria-hidden className="size-3.5" strokeWidth={2.25} />
    </span>
  );
  const title = where ? `${card.title} on ${where.networkName}` : card.title;
  const said = (
    <span aria-live="polite" className="sr-only">
      {copied ? `Copied your ${networkNames(copied.networks)} address.` : ""}
    </span>
  );
  const copy = (address: string) => () => clipboard.copy(address);

  // While it waits, its one address is what the owner came for: open, with nothing to fold.
  if (one && ready && watching)
    return (
      <>
        <section
          aria-label={title}
          className="my-1 grid min-w-0 gap-x-6 gap-y-5 rounded-field bg-wash p-4 sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          {/* A phone centres it all, the address being the one thing here; wider, it reads as a
              receipt does, its code beside it. */}
          <div className="flex min-w-0 flex-col items-center gap-0.5 sm:items-start">
            <p className="flex items-center gap-3 text-body text-ink">
              <span className="flex h-7 flex-none items-center">{mark}</span>
              {title}
            </p>
            <p className="text-ui text-ink-2 sm:ps-10">
              <Working />
              Waiting
            </p>
          </div>
          <QrCodeCanvas
            className="justify-self-center bg-plate sm:col-start-2 sm:row-span-2 sm:row-start-1"
            label={`QR code for your ${networkNames(one.networks)} address`}
            size={128}
            value={one.address}
          />
          <SendTo
            address={one.address}
            copied={copied === one}
            names={networkNames(one.networks)}
            onCopy={copy(one.address)}
            className="sm:self-end sm:ps-10"
          />
        </section>
        {said}
      </>
    );

  return (
    <>
      <QuietRow
        mark={mark}
        title={title}
        status={
          watching ? (
            <>
              <Working />
              Waiting
            </>
          ) : null
        }
        startOpen={watching}
        wide={!one}
        more={
          <div className="flex flex-col gap-3">
            {one && ready ? (
              <div className="flex flex-col items-start gap-4">
                <QrCodeCanvas
                  className="bg-plate"
                  label={`QR code for your ${networkNames(one.networks)} address`}
                  size={128}
                  value={one.address}
                />
                <SendTo
                  address={one.address}
                  copied={copied === one}
                  names={networkNames(one.networks)}
                  onCopy={copy(one.address)}
                />
              </div>
            ) : (
              <>
                <div className={cn(addressRowsClass, "bg-raised")}>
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
                          onCopy={copy(entry.address)}
                        />
                      ))
                    : addresses.map((entry) => <RowSkeleton key={entry.address} />)}
                </div>
                {qr ? (
                  <div className="flex flex-col items-center gap-3">
                    <QrCodeCanvas
                      className="bg-plate"
                      label={`QR code for your ${networkNames(qr.networks)} address`}
                      size={160}
                      value={qr.address}
                    />
                    <Address value={qr.address} className="max-w-[26ch] text-center select-all" />
                  </div>
                ) : null}
              </>
            )}
            {[
              ...watchedTokens(card.tokens),
              ...(promised.length > 1 ? ["Only send on these networks."] : []),
            ].map((line) => (
              <p key={line} className="text-ui text-pretty text-ink-2">
                {line}
              </p>
            ))}
            {clipboard.blocked ? (
              <p role="alert" className="text-ui text-ink-2">
                Copying was blocked. Select the address to copy it.
              </p>
            ) : null}
          </div>
        }
      />
      {said}
    </>
  );
}

/**
 * One network's address, as it is sent to: whole, five groups a line so it reads as two even
 * halves, and one tap to copy it (the whole width on a phone, the main thing to do there).
 */
function SendTo({
  address,
  copied,
  names,
  onCopy,
  className,
}: {
  readonly address: string;
  readonly copied: boolean;
  readonly names: string;
  readonly onCopy: () => void;
  readonly className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-4 sm:items-start", className)}>
      <Address value={address} className="max-w-[26ch] text-center select-all sm:text-start" />
      <button
        type="button"
        onClick={onCopy}
        aria-label={`Copy your ${names} address`}
        className={cn(buttonVariants({ size: "sm", variant: "primary" }), "grid w-full sm:w-auto")}
      >
        {/* Both words share one cell, so the button never changes width. */}
        <span className={cn("[grid-area:1/1]", copied && "invisible")}>Copy address</span>
        <span className={cn("[grid-area:1/1]", !copied && "invisible")}>Copied</span>
      </button>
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
