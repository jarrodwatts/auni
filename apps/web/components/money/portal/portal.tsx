"use client";

import "./portal.css";

import "./add-money.css";

import { isCash, NETWORKS, type DepositWire, type NetworkKey } from "@auni/shared";
import { Check, Copy, LoaderCircle } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

import { MascotArt } from "@/components/brand/mascot-art";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import type { FundingNeed } from "@/lib/app-links";
import type { DepositNetwork } from "@/lib/data/portfolio";
import { dollarsToBaseUnits } from "@/lib/data/usdc";
import { formatUsd, formatUsdcBalance } from "@/lib/money";
import { QR_COLORS } from "@/lib/qr";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { landedTotal, stillNeeded } from "../deposit-watch";
import { AddressBlock, MoneySheetBody, MoneySheetHead } from "../money-sheet";
import { NetworkPicker, type PickedNetwork } from "../network-picker";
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
  landOn,
  NOD,
  play,
  PortalHero,
} from "./portal-parts";
import { useCountUp } from "./use-count-up";

/** Where money is simplest to send: dollars, on the network Auni is built around. */
const EASIEST: NetworkKey = "monad";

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
 * Money in from an exchange or another wallet. The owner picks the network they'll send on
 * first, since that's the one choice that can lose money, and its address shows at once as a
 * code to scan, in full to check, and a button to copy, with Auni waiting in the middle of the
 * code. When money lands, the code falls away, a coin of its network flies out of that network's
 * chip into Auni, and the amount counts up, with Add more to send again. Money for a card counts
 * only once it's USDC on the network the card is short on, and while it falls short the sheet
 * says what's left and keeps watching.
 */
export function Portal({
  landed,
  need: asked = null,
  networks,
  feesPayable = null,
  watching,
}: PortalProps) {
  // Money for a card is one asset on one network, so the sheet is locked to it: title, code,
  // copy and watch all agree. Anything else comes in by Add other money, the plain sheet.
  const [other, setOther] = useState(false);
  const need = other ? null : asked;
  // Stand-in addresses hold the places until the wallets are ready.
  const ready = networks.length > 0;
  const promised = ready ? networks : PLACEHOLDERS;
  const addresses = depositAddresses(promised);
  const [picked, setPicked] = useState<NetworkKey>(asked?.chain ?? EASIEST);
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
  const arriving = done && newest ? networkNamed(promised, newest.network) : null;

  const hero = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!done) return;
    // The network's coin flies into Auni, which gulps it down and hops.
    const stop = landOn(body.current, arriving !== null);
    // What was focused goes inert as Done takes its place.
    doneButton.current?.focus();
    return stop;
  }, [arriving, done]);
  // Money that isn't enough yet gets a nod; the line under the title says what's left.
  const shortLandings = left > 0n ? landed.length : 0;
  useEffect(() => {
    if (shortLandings > 0) play(body.current, NOD, 700);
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
  }));
  const { coin } = NETWORKS[network.key];

  return (
    <div
      className="auni-portal auni-add-money flex flex-col text-left"
      data-qr={done ? undefined : ""}
      data-copied={copied ? "" : undefined}
      data-arriving={arriving ? "" : undefined}
      data-counting={done && counted !== null ? "" : undefined}
      data-landed={done ? "" : undefined}
    >
      <MoneySheetHead
        title={need ? `Add ${formatUsd(need.usd)}` : "Add money"}
        description={
          need
            ? forTheCard(need, left, landed.length > 0 ? what : null)
            : "Send from an exchange or another wallet."
        }
        quiet={!need}
      >
        {need ? (
          <button
            type="button"
            className="w-fit rounded-compact text-caption font-medium text-link transition-opacity hover:opacity-75 focus-ring"
            onClick={() => setOther(true)}
          >
            Add other money
          </button>
        ) : null}
      </MoneySheetHead>

      <MoneySheetBody>
        {need ? null : (
          <div className="auni-add-money-fold" inert={done}>
            <NetworkPicker
              label="Network to send on"
              networks={chips.filter(({ key }) => isCash(key))}
              more={chips.filter(({ key }) => !isCash(key))}
              value={network.key}
              onChange={setPicked}
            />
          </div>
        )}

        <PortalHero
          body={body}
          className="self-center"
          coin={newest?.symbol ?? null}
          hero={hero}
          ringed={false}
          orbit={{ networks: promised, lit: need ? [network] : null, arriving }}
        >
          <QrCard addresses={ready ? addresses : []} shown={entry} />
        </PortalHero>

        <div className="auni-add-money-swap">
          <div className="auni-add-money-fold auni-add-money-before" inert={done}>
            <div className="flex flex-col gap-4">
              {ready && entry ? (
                <AddressBlock address={entry.address} />
              ) : (
                <p className="rounded-control border border-border/70 px-3 py-2.5">
                  <span
                    aria-hidden
                    className="auni-loading-sheen mx-auto block h-4 w-56 rounded-full"
                  />
                </p>
              )}
              {/* The one thing that loses money: sending on a network this address isn't for. */}
              <p className="flex items-center justify-center gap-1.5 text-ui text-ink">
                Send on <NetworkMark network={network} size={16} />
                <span className="font-medium">{network.networkName}</span>
              </p>
              <Tip tip={need ? undefined : whatToSend(network.key)}>
                <p className="mx-auto w-fit text-center text-caption text-muted-foreground">
                  {need ? "USDC" : coinsToSend(network.key)}
                  <span className="sr-only">
                    . {need ? `Send USDC on ${network.networkName}.` : whatToSend(network.key)}
                  </span>
                </p>
              </Tip>
              {/* Only where the wallet can't pay a fee yet (see feesPayable in core's fee-coin.ts). */}
              {feesPayable && !feesPayable.includes(network.key) ? (
                <p className="text-center text-caption text-muted-foreground">
                  {network.key === "solana"
                    ? "Also send a little SOL for Solana's network fees."
                    : `Also send a little ${coin.asset.symbol} for the first network fee.`}
                </p>
              ) : null}
              {clipboard.blocked ? (
                <p role="alert" className="text-center text-caption text-muted-foreground">
                  Your browser blocked copying. Select the address above to copy it.
                </p>
              ) : null}
              <p
                role="status"
                className="flex items-center justify-center gap-2 rounded-control border border-border/70 bg-background/55 px-3 py-3 text-caption text-muted-foreground"
              >
                <LoaderCircle
                  aria-hidden
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                />
                <span aria-hidden>
                  {!ready ? "Preparing" : watching ? "Watching" : "Getting ready"}
                </span>
                <span className="sr-only">
                  {!ready
                    ? "Preparing your wallet address"
                    : watching
                      ? `Watching for your transfer on ${network.networkName}`
                      : `Getting ready to watch for your transfer on ${network.networkName}`}
                </span>
              </p>
            </div>
          </div>

          <div
            aria-hidden={!done}
            className="auni-add-money-after flex flex-col items-center"
            inert={!done}
          >
            <p className="min-h-12 text-card-money text-ink">
              {done && counted !== null ? formatUsdcBalance(counted) : null}
            </p>
            <p className="min-h-6 text-center text-ui text-muted-foreground">
              {done ? `${what} arrived` : null}
            </p>
          </div>
        </div>
      </MoneySheetBody>

      <DialogFooter>
        {done ? (
          <>
            <Button
              variant="outline"
              onClick={() => {
                setAddingAfter(landed.length);
                // Done goes inert as the code comes back; the address is what's wanted next.
                requestAnimationFrame(() => copyButton.current?.focus());
              }}
            >
              Add more
            </Button>
            <DialogClose asChild>
              <Button ref={doneButton}>Done</Button>
            </DialogClose>
          </>
        ) : (
          <>
            <DialogClose asChild>
              <Button variant="outline">Done</Button>
            </DialogClose>
            <Button
              ref={copyButton}
              disabled={!ready || !entry}
              onClick={() => {
                if (!entry) return;
                clipboard.copy(entry.address);
                play(body.current, NOD, 700);
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? "Copied" : "Copy address"}
            </Button>
          </>
        )}
      </DialogFooter>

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

/** The coins Auni always recognises on a network, in brief: "USDC, USDT, MON". */
function coinsToSend(key: NetworkKey): string {
  const { usdc, usdt, coin } = NETWORKS[key];
  return [usdc && "USDC", usdt && "USDT", coin.asset.symbol].filter(Boolean).join(", ");
}

/**
 * What to send on a network, by the coins Auni always recognises there (its USDC, its USDT and
 * its own coin, see coinName in core's coins.ts), then those a token list or real trading
 * vouches for (core's recognised.ts). The watch counts only those: anyone can mint a token, so
 * one Auni doesn't recognise lands in the wallet unannounced, and the sheet says so.
 */
export function whatToSend(key: NetworkKey): string {
  const { name, usdc, usdt, coin } = NETWORKS[key];
  const named = [usdc && "USDC", usdt && "USDT", coin.asset.symbol].filter(Boolean);
  const coins = named.length > 1 ? `${named.slice(0, -1).join(", ")} or ${named.at(-1)}` : named[0];
  return `Send ${coins} on ${name}, or another widely traded coin. Other coins still arrive, but may not show here.`;
}

/**
 * What Add money says under its title for a card short of `need`, with `left` still to come once
 * `arrived` (what landed, by name) came in: what to send, then how far along it is.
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
 * Every address's code, drawn once each, on a plate Auni sits in the middle of: only the one for
 * the picked network shows, so picking another EVM network keeps the same code (it is the same
 * address), and Solana swaps it for its own.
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
      <span className="auni-portal-qr-hole">
        <span className="auni-portal-qr-mascot">
          <MascotArt />
        </span>
      </span>
    </div>
  );
}

function QrCanvas({ entry, on }: { readonly entry: DepositAddress; readonly on: boolean }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!canvas) return;
    // The bare address, nothing else. A link naming one chain would steer the scanning wallet to
    // that chain alone, and an EIP-681 link can put a token contract where some apps read the
    // destination. High error correction, so Auni sitting in the middle never breaks a scan.
    // Drawn at twice the size it shows, for sharp screens.
    void QRCode.toCanvas(canvas, entry.address, {
      width: 384,
      margin: 0,
      errorCorrectionLevel: "H",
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
