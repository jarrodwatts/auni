"use client";

import { DEPOSIT_WAIT_MS, NETWORKS, type DepositCardWire, type NetworkKey } from "@auni/shared";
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
import { CopyButton } from "@/components/ui/copy-button";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import type { DepositNetwork } from "@/lib/data/portfolio";
import { dollarsToBaseUnits } from "@/lib/data/usdc";
import { formatUsdcBalance } from "@/lib/money";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { Address } from "@/components/ui/address";
import { cn } from "@/lib/utils";

import { movedLine } from "./arrival-card";
import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Where to send money in, as wait_for_deposit shows it: a card in the thread, the network's logo
 * and what to send where, by name ("USDC or ETH on Base": the wrong coin or network costs money,
 * and the network is what a sender picks by name in their exchange, so it is said, not only
 * drawn), open on the owner's own address as they send to it, drawn as Add money draws it: one
 * centred stack of the code on its wash tile, the address whole in two even lines of five
 * groups, and Copy address under it, the ink pill, as wide as a phone's at every width. On
 * several networks, a row for each address. Once core lands it, the same stub is its receipt
 * ("$750 arrived"), and Auni's reply under it says what's next. A day on, its wait is over (core
 * tells later money in their main chat): it still holds their addresses, folded, and watches for
 * nothing. Nothing on it says it waits: Auni's words above it do ("I'll tell you the moment it
 * lands"), and a screen reader hears it.
 *
 *          (B) USDC or ETH on Base
 *              ┌────────┐
 *              │  code  │
 *              └────────┘
 *      0x3dFf BD72 50bf F2cD 4F57
 *       8a31 5cfA 55e8 31c0 cFF3
 *   (       ⧉  Copy address        )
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
  // Money in general ("Add money") is the coins this network's address takes, by name.
  const what = where && card.tokens.length === 0 ? coinsOn(where.key) : card.title;
  const title = where ? `${what} on ${where.networkName}` : card.title;
  const said = (
    <span aria-live="polite" className="sr-only">
      {copied ? `Copied your ${networkNames(copied.networks)} address.` : ""}
    </span>
  );
  const copy = (address: string) => () => clipboard.copy(address);

  // While it waits, its one address is what the owner came for: open, with nothing to fold, drawn
  // as Add money draws it, one centred stack on the paper: what to send where, the code on its
  // wash tile, the address, and Copy address as the ink pill the stack's width.
  if (one && ready && watching && where)
    return (
      <>
        <section
          aria-label={title}
          className="my-1 flex w-full max-w-sm min-w-0 flex-col items-center gap-4 text-center"
        >
          <div className="flex min-w-0 items-center justify-center gap-2.5">
            {mark}
            <p className="min-w-0 py-0.5 text-body text-pretty text-ink">{title}</p>
            <span className="sr-only">Waiting for it to land.</span>
          </div>
          <QrCodeCanvas
            label={`QR code for your ${networkNames(one.networks)} address`}
            size={144}
            value={one.address}
          />
          <SendTo address={one.address} names={networkNames(one.networks)} centred />
        </section>
        {said}
      </>
    );

  return (
    <>
      <QuietRow
        mark={mark}
        title={title}
        status={watching ? "Waiting for it to land" : null}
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
                <SendTo address={one.address} names={networkNames(one.networks)} />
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
 * halves, and right under it Copy address, every copy's pill (CopyButton): `centred` is the
 * wait's own stack, where it is the one action, the stack's width, as Add money's is; in a
 * folded stub, a row's pill.
 */
function SendTo({
  address,
  names,
  centred = false,
}: {
  readonly address: string;
  readonly names: string;
  readonly centred?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-3",
        centred ? "items-stretch" : "items-start",
      )}
    >
      <Address
        value={address}
        className={cn("max-w-[26ch] select-all", centred && "mx-auto justify-center text-center")}
      />
      <CopyButton
        value={address}
        label="Copy address"
        named={`your ${names} address`}
        size={centred ? "lg" : "sm"}
        className={centred ? "w-full" : undefined}
      />
    </div>
  );
}

/** The coins a network's address takes, by name: its dollars (USDC, then USDT), then its own. */
function coinsOn(network: NetworkKey): string {
  const { usdc, usdt, coin } = NETWORKS[network];
  const names = [usdc ? "USDC" : null, usdt ? "USDT" : null, coin.asset.symbol].filter(
    (name) => name !== null,
  );
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names.join("");
}

/** The networks a card offers: the one they'll send on, or every one. */
function offeredOn(
  networks: readonly DepositNetwork[],
  key: NetworkKey | null,
): readonly DepositNetwork[] {
  return key ? networks.filter((entry) => entry.key === key) : networks;
}
