"use client";

import "./portal.css";

import { isCash, NETWORKS, type DepositWire, type NetworkKey } from "@auni/shared";
import { Check, Copy } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState, type RefObject } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogTitle, SheetBar } from "@/components/ui/dialog";
import { Money } from "@/components/ui/money";
import type { FundingNeed } from "@/lib/app-links";
import { coinArt } from "@/lib/coin-art";
import type { DepositNetwork } from "@/lib/data/portfolio";
import { dollarsToBaseUnits } from "@/lib/data/usdc";
import { formatUsd, formatUsdcBalance, formatUsdcChange } from "@/lib/money";
import { QR_COLORS } from "@/lib/qr";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

import { landedTotal, stillNeeded } from "../deposit-watch";
import { AddressBlock, MoneySheetBody } from "../money-sheet";
import { NetworkSelect, type PickedNetwork } from "../network-picker";
import {
  depositAddresses,
  networkNamed,
  PLACEHOLDERS,
  type DepositAddress,
} from "./deposit-addresses";
import { NetworkMark } from "./network-mark";
import {
  ARRIVE_MS,
  COUNT_DELAY_MS,
  COUNT_UP_MS,
  NOD,
  play,
  PortalHero,
} from "./portal-parts";
import { useCountUp } from "./use-count-up";

/** How many of its own squares of clear light a code keeps all round, as QR codes ask. */
const QUIET_ZONE = 4;

/** Where money is simplest to send: dollars, on the network Auni is built around. */
const EASIEST: NetworkKey = "monad";

const USDC_LOGO = "/brand/tokens/usdc.svg";

/** "0.081", "250", "1,234.56": enough to recognise what was sent. */
const AMOUNT = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  maximumSignificantDigits: 4,
  roundingPriority: "morePrecision",
});

interface PortalProps {
  /** Every network money can arrive on; empty until the wallets are ready. */
  readonly networks: readonly DepositNetwork[];
  /** Every deposit that landed while it was open, newest first. */
  readonly landed: readonly DepositWire[];
  /** What a card is short of, when one opened it. */
  readonly need?: FundingNeed | null;
  /** The networks where a move can pay its network fee now; null until the money is read. */
  readonly feesPayable?: readonly NetworkKey[] | null;
  /**
   * Whether what lands is being counted yet (see useDepositWatch). The addresses never wait for
   * it: paying shouldn't, and money sent before it starts is in the wallet all the same.
   */
  readonly watching: boolean;
}

/**
 * Money in from an exchange or another wallet, as one centred scene:
 *
 *               Add money               (x)
 *              ( (M) Monad v )                 the network: the one choice that can lose money
 *            +----------------+
 *            |    [ code ]    |                its code, four squares clear all round: the pill
 *            +----------------+                names it, nothing sits on it
 *       0x3dFf BD72 50bf F2cD 4F57             the address whole, to check, under it
 *       8a31  5cfA  55e8  31c0  cFF3
 *      [        Copy address        ]
 *
 * What to send on each network is beside it in the network's list, and the watch for the money
 * is said to a screen reader alone. When money lands, the bar and the code fall away and a coin
 * of what arrived flies in from its network's mark to where the code was, which ticks; what came
 * in counts up under it, signed ("+$250"), with Done and, quiet under it, Add more. Money for a card is the USDC
 * on the network the card is short on, and nothing else: its amount leads, with "USDC on Base"
 * under it as that amount's caption, not a choice (other money comes in by Add money itself).
 * While what came in falls short, the amount is what's left and the watch goes on.
 */
export function Portal({
  landed,
  need: asked = null,
  networks,
  feesPayable = null,
  watching,
}: PortalProps) {
  // Money for a card is one asset on one network, so the sheet is locked to it: amount, code,
  // copy and watch all agree.
  const need = asked;
  // Stand-in addresses hold the places until the wallets are ready.
  const ready = networks.length > 0;
  const promised = ready ? networks : PLACEHOLDERS;
  const addresses = depositAddresses(promised);
  const [picked, setPicked] = useState<NetworkKey>(EASIEST);
  const network = promised.find(({ key }) => key === (need?.chain ?? picked)) ?? promised[0]!;
  const entry = addresses.find((each) => each.networks.includes(network)) ?? null;
  const clipboard = useClipboardCopy();
  const copied = entry !== null && clipboard.copiedValue === entry.address;

  const total = landedTotal(landed);
  const left = stillNeeded(need, landed);
  // How many had landed when the owner chose to add more: the code comes back until the next.
  const [addingAfter, setAddingAfter] = useState(0);
  // Done once something new landed and, for a card, once there's enough.
  const done = landed.length > addingAfter && left === 0n;
  const newest = landed[0] ?? null;
  const arrivingKey = done && newest ? networkNamed(promised, newest.network) : null;
  const arriving = promised.find(({ key }) => key === arrivingKey) ?? null;

  const coinMark = useRef<HTMLSpanElement>(null);
  const landedTitle = useRef<HTMLParagraphElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // What was focused goes inert as the amount takes its place: the news is where focus goes,
    // so a screen reader hears it, and no button is ringed that nobody reached by keyboard.
    if (done) landedTitle.current?.focus();
  }, [done]);
  // Money that isn't enough yet gets a nod from the card's coin; the amount says what's left.
  const shortLandings = left > 0n ? landed.length : 0;
  useEffect(() => {
    if (shortLandings > 0) play(coinMark.current, NOD, 700);
  }, [shortLandings]);

  const counted = useCountUp(
    done ? total : null,
    COUNT_UP_MS,
    arriving ? ARRIVE_MS + COUNT_DELAY_MS : COUNT_DELAY_MS,
  );
  const what = newest
    ? `${AMOUNT.format(Number(newest.amount))} ${newest.symbol} on ${newest.network}` +
      (landed.length > 1 ? `, and ${landed.length - 1} more` : "")
    : null;

  const chips = promised.map(({ key, networkName, logo }): PickedNetwork => ({
    key,
    name: networkName,
    logo,
    takes: coinsOn(key).join(", "),
  }));
  const { coin } = NETWORKS[network.key];

  return (
    <div
      className="auni-portal flex flex-col"
      data-qr={done ? undefined : ""}
      data-copied={copied ? "" : undefined}
      data-arriving={arriving ? "" : undefined}
      data-counting={done && counted !== null ? "" : undefined}
      data-landed={done ? "" : undefined}
    >
      {/* The bar folds away with the code once the money is in: Done is the way out then. */}
      <div className="auni-portal-fold" inert={done}>
        <div>
          <SheetBar
            title={need ? undefined : "Add money"}
            description={
              need
                ? forTheCard(need, left, landed.length > 0 ? what : null)
                : whatToSend(network.key)
            }
          />
        </div>
      </div>

      {/* Spaced by padding inside each fold, not a gap, so what folds away takes its space too.
          A card's amount is the sheet's title, so it starts just under the bar's close. */}
      <MoneySheetBody className={cn("auni-portal-body items-center gap-0", need && "pt-1 sm:pt-1")}>
        <div className="auni-portal-fold w-full" inert={done}>
          <div>
            <div className="flex justify-center pb-4 sm:pb-5">
              {need ? (
                <CardAmount need={need} left={left} network={network} coinMark={coinMark} />
              ) : (
                <NetworkSelect
                  label="Network to send on"
                  networks={chips.filter(({ key }) => isCash(key))}
                  more={chips.filter(({ key }) => !isCash(key))}
                  value={network.key}
                  onChange={setPicked}
                />
              )}
            </div>
          </div>
        </div>

        <PortalHero coin={newest?.symbol ?? null} arriving={arriving}>
          <QrCard addresses={ready ? addresses : []} shown={entry} />
        </PortalHero>

        <div className="auni-portal-swap w-full pt-5">
          <div className="auni-portal-fold auni-portal-before" inert={done}>
            <div className="flex flex-col items-center gap-3">
              {ready && entry ? (
                <AddressBlock address={entry.address} />
              ) : (
                <span aria-hidden className="flex flex-col items-center gap-2 py-0.5">
                  <span className="auni-loading-sheen block h-4 w-52 rounded-full" />
                  <span className="auni-loading-sheen block h-4 w-44 rounded-full" />
                </span>
              )}
              {/* Only where the wallet can't pay a fee yet (see feesPayable in core's fee-coin.ts). */}
              {feesPayable && !feesPayable.includes(network.key) ? (
                <p className="text-center text-caption text-ink-2">
                  Also send a little {network.key === "solana" ? "SOL" : coin.asset.symbol} for
                  fees.
                </p>
              ) : null}
              {clipboard.blocked ? (
                <p role="alert" className="text-center text-caption text-ink-2">
                  Copying was blocked. Select the address instead.
                </p>
              ) : null}
              <p role="status" className="sr-only">
                {!ready
                  ? "Preparing your wallet address"
                  : watching
                    ? `Watching for your transfer on ${network.networkName}`
                    : `Getting ready to watch for your transfer on ${network.networkName}`}
              </p>
            </div>
          </div>

          <div
            aria-hidden={!done}
            className="auni-portal-after flex flex-col items-center gap-1"
            inert={!done}
          >
            <p
              ref={landedTitle}
              tabIndex={-1}
              className="min-h-12 text-money text-ink outline-none"
            >
              {done && counted !== null ? <Money value={formatUsdcChange(counted)} /> : null}
              <span className="sr-only">{done ? ` arrived` : null}</span>
            </p>
            <p className="flex min-h-6 items-center justify-center gap-2 text-center text-body text-ink-2 sm:text-ui">
              {done && newest ? (
                <>
                  {arriving ? <ArrivedMark symbol={newest.symbol} network={arriving} /> : null}
                  {arrivedLine(newest, landed.length)}
                </>
              ) : null}
            </p>
          </div>
        </div>
      </MoneySheetBody>

      <div className="flex flex-col items-center gap-3 px-5 pb-5 sm:px-6 sm:pb-6">
        {done ? (
          // Every confirm's shape: the way on as one full-width pill, the other way as quiet
          // words under it.
          <div className="flex w-full flex-col items-stretch gap-1">
            <DialogClose asChild>
              <Button size="lg" className="w-full">
                Done
              </Button>
            </DialogClose>
            <Button
              size="lg"
              variant="ghost"
              className="text-ink-2 hover:text-ink"
              onClick={() => {
                setAddingAfter(landed.length);
                // The amount goes inert as the code comes back; the address is what's wanted next.
                requestAnimationFrame(() => copyButton.current?.focus());
              }}
            >
              Add more
            </Button>
          </div>
        ) : (
          <Button
            ref={copyButton}
            size="lg"
            className="w-full"
            disabled={!ready || !entry}
            onClick={() => {
              if (entry) clipboard.copy(entry.address);
            }}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy address"}
          </Button>
        )}
      </div>

      {/* Copies and landings are said apart, so neither cuts the other off. */}
      <span aria-live="polite" className="sr-only">
        {copied ? `Copied. Choose ${network.networkName} as the network when you send.` : ""}
      </span>
      <span aria-live="polite" className="sr-only">
        {newest ? `${formatUsdcBalance(total)} arrived: ${what}.` : ""}
      </span>
    </div>
  );
}

/**
 * What money for a card must be, as the sheet's hero and its title: the dollars at Halo's money
 * size, and close under them what to send them in, as their caption: USDC's coin and "USDC on
 * Base". The card needs that network, so it isn't a choice. Once some has come in, the dollars
 * are what's still to come ("$30", "more USDC on Base").
 */
function CardAmount({
  need,
  left,
  network,
  coinMark,
}: {
  readonly need: FundingNeed;
  readonly left: bigint;
  readonly network: DepositNetwork;
  /** The coin, which nods as money lands short. */
  readonly coinMark: RefObject<HTMLSpanElement | null>;
}) {
  const some = left > 0n && left < dollarsToBaseUnits(need.usd);
  return (
    <div className="flex flex-col items-center gap-1">
      <DialogTitle className="text-money text-ink">
        <span className="sr-only">Add </span>
        <Money value={some ? formatUsdcBalance(left) : formatUsd(need.usd)} />
      </DialogTitle>
      {/* The coin flies back out of here (data-networks) when money lands. */}
      <p
        data-networks={network.key}
        className="flex items-center gap-2 text-body font-medium text-ink sm:text-ui"
      >
        <span ref={coinMark} data-slot="network-stack" className="flex">
          <AssetLogo holding={{ logoUrl: USDC_LOGO }} size={20} />
        </span>
        {some ? "more " : ""}USDC on {network.networkName}
      </p>
    </div>
  );
}

/**
 * What landed, as its coin, or its network's mark for a coin Auni has no art for. The words
 * beside it name the network, so no badge says it again.
 */
function ArrivedMark({
  symbol,
  network,
}: {
  readonly symbol: string;
  readonly network: DepositNetwork;
}) {
  const art = coinArt(symbol);
  return art ? (
    <AssetLogo holding={{ logoUrl: art }} size={20} />
  ) : (
    <NetworkMark network={network} size={20} />
  );
}

/**
 * What landed, beside its mark: "USDC on Base" (its amount is the figure above it), or
 * "0.081 ETH on Base" for a coin whose dollars aren't its amount.
 */
function arrivedLine(newest: DepositWire, count: number) {
  const more = count > 1 ? `, and ${count - 1} more` : "";
  return `${newest.cash ? newest.symbol : `${AMOUNT.format(Number(newest.amount))} ${newest.symbol}`} on ${newest.network}${more}`;
}

/**
 * The coins Auni always recognises on a network (its USDC, its USDT and its own coin, see
 * coinName in core's coins.ts): "USDC", "USDT", "MON".
 */
function coinsOn(key: NetworkKey): readonly string[] {
  const { usdc, usdt, coin } = NETWORKS[key];
  return [usdc ? "USDC" : null, usdt ? "USDT" : null, coin.asset.symbol].filter(
    (name): name is string => name !== null,
  );
}

/**
 * What to send on a network, by the coins Auni always recognises there (coinsOn), then those a
 * token list or real trading vouches for (core's recognised.ts). The watch counts only those:
 * anyone can mint a token, so one Auni doesn't recognise lands in the wallet unannounced, and
 * the sheet says so.
 */
export function whatToSend(key: NetworkKey): string {
  const named = coinsOn(key);
  const coins = named.length > 1 ? `${named.slice(0, -1).join(", ")} or ${named.at(-1)}` : named[0];
  return `Send ${coins} on ${NETWORKS[key].name}, or another widely traded coin. Other coins still arrive, but may not show here.`;
}

/**
 * What Add money says of a card short of `need` to a screen reader, with `left` still to come
 * once `arrived` (what landed, by name) came in: what to send, then how far along it is.
 */
function forTheCard(need: FundingNeed, left: bigint, arrived: string | null): string {
  const on = NETWORKS[need.chain].name;
  const asked = dollarsToBaseUnits(need.usd);
  if (!arrived) return `Send ${formatUsd(need.usd)} USDC on ${on}, then go back to your card.`;
  if (left === 0n) return `${formatUsd(need.usd)} arrived, enough for your card.`;
  if (left < asked)
    return `${formatUsdcBalance(asked - left)} arrived. ${formatUsdcBalance(left)} more USDC on ${on} to go.`;
  // Only some other coin, or USDC on another network, came in: none of it is the card's cash.
  return `${arrived} arrived. Your card still needs ${formatUsdcBalance(left)} USDC on ${on}.`;
}

/**
 * Every address's code, drawn once each, on its wash tile, with nothing over it: the pill above
 * names the network. Only the one for the picked network shows, so picking another EVM network
 * keeps the same code (it is the same address), and Solana swaps it for its own.
 */
function QrCard({
  addresses,
  shown,
}: {
  readonly addresses: readonly DepositAddress[];
  readonly shown: DepositAddress | null;
}) {
  return (
    <div className="auni-portal-qr">
      {addresses.map((entry) => (
        <QrCanvas key={entry.address} entry={entry} on={entry.address === shown?.address} />
      ))}
    </div>
  );
}

function QrCanvas({ entry, on }: { readonly entry: DepositAddress; readonly on: boolean }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!canvas) return;
    // The bare address, nothing else, even for a card's $50: a link naming one chain would steer
    // the scanning wallet to that chain alone, and an EIP-681 payment link puts the token's
    // contract where some exchange apps read the destination, which would send the money to the
    // contract, gone. Nothing covers it, so the usual error correction: fewer, larger squares.
    // Its light is clear, so the tile's wash shows through, four of its own squares wide all
    // round (the quiet zone a camera needs, whatever size its squares are), and each square is
    // whole pixels, drawn at over twice the size it shows, for sharp screens.
    void QRCode.toCanvas(canvas, entry.address, {
      scale: 12,
      margin: QUIET_ZONE,
      errorCorrectionLevel: "M",
      color: QR_COLORS,
    });
  }, [canvas, entry.address]);
  return (
    <canvas
      ref={setCanvas}
      aria-hidden={on ? undefined : true}
      aria-label="QR code for this address"
      className="auni-portal-code"
      data-on={on ? "" : undefined}
      role="img"
    />
  );
}
