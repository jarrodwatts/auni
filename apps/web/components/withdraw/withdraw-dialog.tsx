"use client";

import { NETWORKS } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Check, Info, Landmark, LoaderCircle, Plus, Wallet } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { Auni } from "@/components/brand/auni";
import { AssetLogo } from "@/components/brand/marks";
import { MoneySheet, MoneySheetBar, MoneySheetBody } from "@/components/money/money-sheet";
import { NetworkPicker, Segments, segmentClass } from "@/components/money/network-picker";
import { Tip } from "@/components/page/page";
import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import { Address, shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { CoreApiError } from "@/lib/core";
import { decideAction, useLiveAction } from "@/lib/data/actions";
import {
  addressFits,
  cashWords,
  placeName,
  proposeWithdrawal,
  readWithdrawCash,
  samePlace,
  sentWords,
  typedDollars,
  WITHDRAW_NETWORKS,
  type RecentPlace,
  type Withdrawal,
  type WithdrawDestination,
  type WithdrawNetwork,
} from "@/lib/data/withdrawals";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

import { PlaceMark } from "./place-mark";
import { WithdrawReview } from "./withdraw-review";

type Step =
  | { readonly kind: "form" }
  | { readonly kind: "review"; readonly withdrawal: Withdrawal }
  | { readonly kind: "sent"; readonly withdrawal: Withdrawal };

/** Where the money goes: a place it went before, or one typed in now. */
type To = { readonly kind: "recent"; readonly place: RecentPlace } | { readonly kind: "new" };

const NEW: To = { kind: "new" };

const CHIPS = WITHDRAW_NETWORKS.map(({ id, name }) => ({
  key: id,
  name,
  logo: NETWORKS[id].logo,
}));

const USDC_LOGO = "/brand/tokens/usdc.svg";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/** Whose a new address is, as the two segments name it, each with the glyph its place wears. */
const WHOSE = [
  { value: "exchange", name: "Exchange", Glyph: Landmark },
  { value: "wallet", name: "Other wallet", Glyph: Wallet },
] as const;

/**
 * Withdraw: dollars out to an exchange or a wallet, in one sheet, as the amount first and big,
 * then where it goes:
 *
 *                     Withdraw              (x)
 *                       $120                       the amount, typed where it shows
 *               (usdc) $8,889 available  [Max]
 *      +----------------------------------------+
 *      | (Base) (S) (A) (M) (P)                 |  a new address: its network,
 *      | [ (b) 0x8ba1 f109 551b D432 8030  v ]  |  the address, whole once pasted,
 *      | [ Exchange ]  [ Other wallet ]         |  and whose it is
 *      +----------------------------------------+
 *      [                 Review                 ]
 *
 * A place it went before is a row to pick instead (which takes no proof again). Review then shows
 * the whole route, and the hold that sends it. Wherever it's opened (Money, Settings, search),
 * it's this sheet.
 */
export function WithdrawDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const [step, setStep] = useState<Step>({ kind: "form" });
  const [amount, setAmount] = useState("");
  const [to, setTo] = useState<To | null>(null);
  const [destination, setDestination] = useState<WithdrawDestination>("exchange");
  const [network, setNetwork] = useState<WithdrawNetwork>("base");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cash = useQuery({
    queryKey: ["withdraw-cash"],
    queryFn: ({ signal }) => readWithdrawCash(signal),
    enabled: open,
  });
  const recent = cash.data?.recent ?? [];
  // The latest place is picked to start with, once it's read; else a new address. Touching the
  // new address's fields picks it, so a read that lands late never swaps in a past place.
  const chosen: To = to ?? (recent[0] ? { kind: "recent", place: recent[0] } : NEW);
  const goesTo =
    chosen.kind === "recent"
      ? chosen.place
      : { address, network, destination: destination as WithdrawDestination | null };
  const max = cash.data?.maxUsd[goesTo.network];
  const cashLine = cash.data ? cashWords(cash.data, goesTo.network, amount) : null;
  const dollars = Number(typedDollars(amount)) || 0;
  // Review once there's an amount, somewhere to send it, and no more than can go there.
  const ready = dollars > 0 && goesTo.address.trim() !== "" && !cashLine?.over;
  // After Allow the withdrawal runs on its own; watch it until it settles.
  const sent = step.kind === "sent" ? step.withdrawal : null;
  const live = useLiveAction(sent?.action.id ?? null);
  const sentNow = sent ? (live.data ?? sent.action) : null;
  const settled = sentNow?.status === "done" || sentNow?.status === "failed";
  const refreshMoney = useRefreshMoney();
  useEffect(() => {
    if (settled) refreshMoney();
  }, [refreshMoney, settled]);

  const reset = () => {
    setStep({ kind: "form" });
    setAmount("");
    setAddress("");
    setTo(null);
    setError(null);
  };
  const close = () => {
    // A proposal left on the review step is declined, so nothing lingers waiting.
    if (step.kind === "review")
      void decideAction(step.withdrawal.action.id, "decline").catch(() => {});
    onOpenChange(false);
    reset();
  };

  const review = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = typedDollars(amount);
    if (!/^\d+(\.\d{1,2})?$/u.test(typed) || Number(typed) <= 0)
      return setError("Enter dollars, like 50 or 12.50.");
    // The line under the amount already says how far it goes, and how to send more.
    if (cashLine?.over) return setError(null);
    if (!addressFits(goesTo.network, goesTo.address))
      return setError(`That isn't a ${networkName(goesTo.network)} address.`);
    setBusy(true);
    setError(null);
    try {
      const withdrawal = await proposeWithdrawal({
        amountUsd: typed,
        network: goesTo.network,
        address: goesTo.address,
        destination: goesTo.destination,
      });
      setStep({ kind: "review", withdrawal });
    } catch (caught) {
      setError(
        caught instanceof CoreApiError && caught.detail
          ? caught.detail
          : "Couldn't reach Auni. Nothing was sent.",
      );
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (step.kind !== "review") return;
    void decideAction(step.withdrawal.action.id, "decline").catch(() => {});
    setStep({ kind: "form" });
  };

  return (
    <MoneySheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      {sent && sentNow ? (
        <Sent words={sentWords(sent, sentNow)} failed={sentNow.status === "failed"} />
      ) : step.kind === "review" ? (
        <>
          <MoneySheetBar
            title="Check before you send"
            description="Money sent to the wrong address can't come back."
            onBack={back}
          />
          <WithdrawReview
            withdrawal={step.withdrawal}
            onSent={(action) =>
              setStep({ kind: "sent", withdrawal: { ...step.withdrawal, action } })
            }
          />
        </>
      ) : (
        <>
          <MoneySheetBar
            title="Withdraw"
            description="Send USDC to an exchange or another wallet."
          />
          <form className="flex min-w-0 flex-col" onSubmit={(event) => void review(event)}>
            <MoneySheetBody className="gap-6 pt-6 sm:pt-7">
              <div className="flex flex-col items-center gap-3">
                <AmountField amount={amount} onChange={setAmount} />
                <p
                  aria-live="polite"
                  className="flex min-h-8 items-center justify-center gap-2 text-body text-ink-2 sm:min-h-7 sm:text-ui"
                >
                  {cashLine ? (
                    <CashLine
                      over={cashLine.over}
                      words={cashLine.words}
                      walletUsd={cash.data?.walletUsd ?? "0"}
                      max={max ?? "0"}
                      network={networkName(goesTo.network)}
                    />
                  ) : cash.isError ? (
                    "Couldn't read your cash"
                  ) : (
                    <span aria-hidden className="auni-loading-sheen block h-4 w-36 rounded-full" />
                  )}
                  <Button
                    disabled={!max || Number(max) <= 0}
                    onClick={() => max && setAmount(groupDollars(max))}
                    size="xs"
                    type="button"
                    variant="secondary"
                  >
                    Max
                  </Button>
                </p>
              </div>

              <div className="wash-surface flex flex-col gap-1 rounded-stage p-1.5">
                {recent.length > 0 ? (
                  <ul role="radiogroup" aria-label="Where it goes" className="flex flex-col gap-1">
                    {recent.map((place) => (
                      <li key={`${place.network}:${place.address}`}>
                        <PlaceRow
                          on={chosen.kind === "recent" && samePlace(chosen.place, place)}
                          onPick={() => setTo({ kind: "recent", place })}
                          place={place}
                        />
                      </li>
                    ))}
                    <li>
                      <Pick
                        on={chosen.kind === "new"}
                        onPick={() => setTo(NEW)}
                        mark={
                          <span className="grid size-9 place-items-center rounded-full bg-raised text-ink">
                            <Plus aria-hidden className="size-4" />
                          </span>
                        }
                        title="New address"
                      />
                    </li>
                  </ul>
                ) : null}

                {chosen.kind === "new" ? (
                  <div className={cn("flex flex-col gap-1.5", recent.length > 0 && "pt-1")}>
                    <NetworkPicker
                      quiet
                      label="Network to send on"
                      networks={CHIPS}
                      value={network}
                      onChange={(key) => {
                        setTo(NEW);
                        setNetwork(key as WithdrawNetwork);
                      }}
                    />
                    <AddressField
                      network={network}
                      value={address}
                      onChange={(value) => {
                        setTo(NEW);
                        setAddress(value);
                      }}
                    />
                    <Segments quiet label="Whose address it is">
                      {WHOSE.map(({ value, name, Glyph }) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={destination === value}
                          onClick={() => {
                            setTo(NEW);
                            setDestination(value);
                          }}
                          className={cn(segmentClass(destination === value), "flex-1 px-3")}
                        >
                          <Glyph aria-hidden className="size-4" />
                          {name}
                        </button>
                      ))}
                    </Segments>
                  </div>
                ) : null}
              </div>

              {error ? (
                <p role="alert" className="-mt-2 text-center text-body text-danger sm:text-ui">
                  {error}
                </p>
              ) : null}
            </MoneySheetBody>

            <DialogFooter>
              <Button size="lg" disabled={busy || !ready} type="submit">
                {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
                Review
              </Button>
            </DialogFooter>
          </form>
        </>
      )}
    </MoneySheet>
  );
}

function networkName(network: WithdrawNetwork): string {
  return NETWORKS[network].name;
}

/** "6000" as "6,000" and "1234.5" as "1,234.5": dollars grouped as they're typed. */
function groupDollars(typed: string): string {
  const [whole = "", ...rest] = typedDollars(typed)
    .replace(/[^\d.]/gu, "")
    .split(".");
  const cents = rest.length > 0 ? `.${rest.join("").slice(0, 2)}` : "";
  const digits = whole.replace(/^0+(?=\d)/u, "");
  return `${digits.replace(/\B(?=(\d{3})+(?!\d))/gu, ",")}${cents}`;
}

/**
 * The amount, typed where it shows: 64px and light, its `$` set as a digit, as wide as what's
 * typed, with Auni's cobalt caret. Grouped as it's typed ("6,000").
 */
function AmountField({
  amount,
  onChange,
}: {
  readonly amount: string;
  readonly onChange: (amount: string) => void;
}) {
  return (
    <label className="flex max-w-full cursor-text items-baseline justify-center text-money-hero">
      <span className="sr-only">Amount in dollars</span>
      <span aria-hidden className={amount ? "text-ink" : "text-ink-3"}>
        $
      </span>
      <input
        name="amount"
        autoComplete="off"
        inputMode="decimal"
        placeholder="0"
        value={amount}
        onChange={(event) => onChange(groupDollars(event.target.value))}
        className="min-w-[0.6em] bg-transparent text-ink caret-auni outline-none [field-sizing:content] placeholder:text-ink-3"
      />
    </label>
  );
}

/**
 * What the wallet holds, under the amount: USDC's mark and its dollars. Past what one withdrawal
 * can send on that network, it says how far it goes, in red, and the way to send more (cashWords)
 * is one tap away.
 */
function CashLine({
  over,
  words,
  walletUsd,
  max,
  network,
}: {
  readonly over: boolean;
  readonly words: string;
  readonly walletUsd: string;
  readonly max: string;
  readonly network: string;
}) {
  if (!over)
    return (
      <span className="flex items-center gap-2">
        <AssetLogo holding={{ logoUrl: USDC_LOGO }} size={16} />
        <span className="tabular-nums">{formatUsd(walletUsd)} available</span>
        <span className="sr-only">. {words}</span>
      </span>
    );
  return (
    <Tip tip={words}>
      <span className="flex items-center gap-1.5 text-danger">
        <span className="tabular-nums">
          {Number(max) > 0 ? `Up to ${formatUsd(max)}` : `Nothing to send on ${network}`}
        </span>
        <Info aria-hidden className="size-3.5" />
        <span className="sr-only">. {words}</span>
      </span>
    </Tip>
  );
}

/**
 * Where a new address goes in, under the network it's on: whole in groups of four once it's
 * pasted and fits, so it reads as it will on the review; typing again shows it raw. A tick says
 * it has an address's shape (core checks it for real).
 */
function AddressField({
  network,
  value,
  onChange,
}: {
  readonly network: WithdrawNetwork;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const fits = value.trim() !== "" && addressFits(network, value);
  const grouped = fits && !typing;
  return (
    <label className="focus-field flex min-h-12 cursor-text items-center gap-3 rounded-field bg-well px-3.5 py-3 sm:min-h-11">
      <span className="sr-only">Address on {networkName(network)}</span>
      {grouped ? (
        <span aria-hidden className="min-w-0 flex-1">
          <Address value={value.trim()} />
        </span>
      ) : null}
      <input
        name="address"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Paste address"
        value={value}
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "min-w-0 flex-1 bg-transparent font-mono text-ui text-ink outline-none placeholder:font-sans placeholder:text-body placeholder:text-ink-2 sm:placeholder:text-ui",
          grouped && "sr-only",
        )}
      />
      {fits ? (
        <Check aria-label="Looks like an address" className="size-4 flex-none text-ink" />
      ) : null}
    </label>
  );
}

/** One choice of where it goes, as a row: the one picked raised out of the stage, as a segment is. */
function Pick({
  on,
  onPick,
  mark,
  title,
  meta,
  tip,
}: {
  readonly on: boolean;
  readonly onPick: () => void;
  readonly mark: ReactNode;
  readonly title: ReactNode;
  readonly meta?: ReactNode;
  readonly tip?: string;
}) {
  const row = (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        "flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-field p-2 pe-3.5 text-left transition-[background-color,box-shadow] duration-200 ease-settle focus-ring-inset",
        on ? "bg-raised shadow-knob" : "hover:bg-hover",
      )}
    >
      <span className="flex flex-none">{mark}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-ink sm:text-ui">{title}</span>
        {meta ? <span className="truncate text-caption text-ink-2">{meta}</span> : null}
      </span>
    </button>
  );
  return tip ? <Tip tip={tip}>{row}</Tip> : row;
}

/** A place money went before: whose it is and on which network, its ends, and when. */
function PlaceRow({
  on,
  onPick,
  place,
}: {
  readonly on: boolean;
  readonly onPick: () => void;
  readonly place: RecentPlace;
}) {
  const named = placeName(place.destination);
  const whose = named
    ? `${named.charAt(0).toUpperCase()}${named.slice(1)}`
    : shortAddress(place.address);
  const last = `Last sent ${DATE.format(new Date(place.at))}`;
  return (
    <Pick
      on={on}
      onPick={onPick}
      tip={last}
      mark={<PlaceMark destination={place.destination} network={place.network} size={36} />}
      title={
        <>
          {whose}
          <span className="sr-only"> on {networkName(place.network)}</span>
        </>
      }
      meta={
        <>
          <span className="font-mono">{shortAddress(place.address)}</span>
          <span className="sr-only">. {last}</span>
        </>
      }
    />
  );
}

/**
 * Sent: Auni done (or sorry), what happened as the title, and when it lands under it. One way
 * out.
 */
function Sent({
  words,
  failed,
}: {
  readonly words: { readonly title: string; readonly lede: string };
  readonly failed: boolean;
}) {
  return (
    <>
      <div className="flex flex-col items-center gap-2 px-6 pt-10 pb-6 text-center">
        <Auni size={72} state={failed ? "oops" : "done"} />
        <DialogTitle className="mt-3 text-title text-ink">{words.title}</DialogTitle>
        <DialogDescription className="max-w-xs text-body text-ink-2 sm:text-ui">
          {words.lede}
        </DialogDescription>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button size="lg">Done</Button>
        </DialogClose>
      </DialogFooter>
    </>
  );
}
