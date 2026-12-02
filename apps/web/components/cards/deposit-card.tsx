"use client";

import { DEPOSIT_WAIT_MS, NETWORKS, type DepositCardWire, type NetworkKey } from "@auni/shared";
import { Wallet } from "lucide-react";
import { useEffect, useState } from "react";

import type { Report } from "@/components/brand/direction";
import { useAuniReport, useAuniReporter } from "@/components/brand/director";
import { AddressBlock } from "@/components/money/money-sheet";
import { useMoney } from "@/components/money/money-provider";
import { NetworkMark } from "@/components/money/portal/network-mark";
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
import { coinArt } from "@/lib/coin-art";
import { useMediaQuery } from "@/lib/use-viewport";
import { cn } from "@/lib/utils";

import { movedLine } from "./arrival-card";
import { QuietRow } from "./dock/receipt-row";
import { EventMark } from "./event-mark";

/**
 * Where to send money in, as wait_for_deposit shows it: a card in the thread, open on the owner's
 * own address as they send to it, drawn with Add money's own parts: what to send and where, as
 * the coin's mark with the network's tucked over its edge and the network's name (what a sender
 * picks by name in their exchange; a coin Auni doesn't watch is lost to it), the code on a white
 * tile, the address whole in two even lines (AddressBlock), and Copy address, the ink pill, its
 * width. One wash card, the receipt it folds to once the money lands, so what is centred is
 * centred on its own surface, not loose in the answer's column. On a computer the code leads, for
 * the phone that scans it; on a phone, the address and Copy come first, as the owner sends from
 * that phone, and the code, smaller, after them. On several networks, a row for each address.
 * Once core lands it, the same stub is its receipt ("Arrived  $750"), and Auni's reply under it
 * says what's next. A day on, its wait is over (core tells later money in their main chat): it
 * still holds their addresses, folded, and watches for nothing. Nothing on it says it waits: Auni
 * does, beside its answer (the director: waiting on the owner while it watches, glad once as the
 * money lands), and a screen reader hears it.
 *
 *   ╭──────────────────────────────╮      ╭──────────────────────────╮
 *   │         ($(B) Base           │      │        ($(B) Base        │
 *   │         ┌────────┐           │      │ 0x3dFf BD72 50bf F2cD 4F57│
 *   │         │  code  │           │      │ 8a31 5cfA 55e8 31c0 cFF3 │
 *   │         └────────┘           │      │ (   ⧉  Copy address    ) │
 *   │  0x3dFf BD72 50bf F2cD 4F57  │      │        ┌──────┐          │
 *   │  8a31 5cfA 55e8 31c0 cFF3    │      │        │ code │          │
 *   │  (    ⧉  Copy address     )  │      │        └──────┘          │
 *   ╰──────────────────────────────╯      ╰──────────────────────────╯
 *              a computer                            a phone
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

  const phone = useMediaQuery(PHONE);
  const [shownAt] = useState(Date.now);
  const watching = landed === null && shownAt - Date.parse(card.updatedAt) < DEPOSIT_WAIT_MS;
  // A row drawn from history already landed is simply there; one landing on screen is said.
  const [drawnLanded] = useState(landed !== null);
  // Read the money more often while it waits on screen, so what lands shows sooner.
  useEffect(() => (watching ? watchDeposits() : undefined), [watching, watchDeposits]);
  // While it watches, Auni waits on the owner's money with them; once it lands here, it is glad,
  // once (the money arrived: done, never a gain). Said and taken back, so the moment is the
  // director's to time and no move docked later is outranked by it.
  useAuniReport(watching ? WAITS : null);
  const tell = useAuniReporter();
  const landedHere = landed !== null && !drawnLanded;
  useEffect(() => {
    if (!landedHere) return;
    tell(LANDED);
    tell(null);
  }, [landedHere, tell]);

  if (landed) {
    // As any money in reads (ArrivalCard): what happened, then its amount at the end.
    const total = formatUsdcBalance(dollarsToBaseUnits(landed.usdValue));
    return (
      <>
        <QuietRow
          mark={<EventMark coin={landed.moved[0]?.symbol ?? null} network={landed.network} />}
          title="Arrived"
          amount={total}
          more={<p className="text-ui text-ink-2 tabular-nums">{movedLine(landed)}</p>}
        />
        <span aria-live="polite" className="sr-only">
          {drawnLanded ? "" : `${total} arrived: ${movedLine(landed)}.`}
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

  // While it waits, its one address is what the owner came for: open, with nothing to fold, one
  // wash card centred on itself, as Add money's sheet is: what to send on which network, the
  // code on its white tile, the address, and Copy address as the ink pill the card's width. A
  // token asked for by name says so under it.
  if (one && ready && watching && where)
    return (
      <>
        <section
          aria-label={title}
          className="my-1 flex w-full max-w-sm min-w-0 flex-col items-center gap-3 rounded-sheet bg-wash p-5 text-center"
        >
          <div className="flex min-w-0 flex-col items-center pb-1">
            <SendWhat
              network={where}
              coin={card.tokens.length === 0 ? sentCoin(where.key) : null}
            />
            {card.tokens.length > 0 ? (
              <p className="text-ui text-pretty text-ink-2">{card.title}</p>
            ) : null}
            <span className="sr-only">{title}. Waiting for it to land.</span>
          </div>
          <QrCodeCanvas
            // On a phone the owner sends from, the address comes first, the code after it.
            className="bg-plate p-2.5 max-sm:order-last"
            label={`QR code for your ${networkNames(one.networks)} address`}
            size={phone ? PHONE_CODE : CODE}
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
 * One network's address, as it is sent to: whole, in two even lines of groups (Add money's
 * AddressBlock), and right under it Copy address, every copy's pill (CopyButton): `centred` is
 * the wait's own card, where it is the one action, the card's width; in a folded stub, a row's
 * pill.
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
        "flex w-full min-w-0 flex-col",
        centred ? "items-stretch gap-4" : "items-start gap-3",
      )}
    >
      <AddressBlock address={address} align={centred ? "center" : "start"} />
      <CopyButton
        value={address}
        label="Copy address"
        named={`your ${names} address`}
        size={centred ? "md" : "sm"}
        className={centred ? "w-full" : undefined}
      />
    </div>
  );
}

/** While it watches for the owner's money, something here waits on them. */
const WAITS: Report = { kind: "card" };

/** A phone, where the owner copies the address on the screen they send from. */
const PHONE = "(max-width: 639px)";
/** The code's side: big enough for a camera across a desk; on a phone, a step smaller, after. */
const CODE = 152;
const PHONE_CODE = 112;

/**
 * What to send, and on which network, as Add money names money: the coin's mark with the
 * network's tucked over its edge, then the network's name ("($(B) Base"). A coin Auni has no art
 * for is the network's mark alone; the words a screen reader hears name the coins.
 */
function SendWhat({
  network,
  coin,
}: {
  readonly network: Pick<DepositNetwork, "key" | "logo" | "networkName">;
  /** The coin's logo, or null for the network's mark alone. */
  readonly coin: string | null;
}) {
  return (
    <p
      data-networks={network.key}
      className="flex h-8 items-center gap-2 text-body font-medium text-ink sm:h-7 sm:text-ui"
    >
      <span aria-hidden className="flex flex-none items-center">
        {coin ? <LogoImage fallback={null} size={20} src={coin} /> : null}
        <NetworkMark
          network={network}
          size={20}
          className={coin ? "-ms-1 outline-2 outline-wash" : undefined}
        />
      </span>
      {network.networkName}
    </p>
  );
}

/**
 * The coin money in on a network is sent as, by its art: its dollar (USDC, else USDT), else its
 * own coin. Null where Auni has no art for it.
 */
function sentCoin(network: NetworkKey): string | null {
  const { usdc, usdt, coin } = NETWORKS[network];
  return coinArt(usdc ? "USDC" : usdt ? "USDT" : coin.asset.symbol);
}
/** The money came in while the owner was here. */
const LANDED: Report = { kind: "move", moment: "landed" };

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
