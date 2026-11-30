"use client";

import { NETWORKS } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Check, LoaderCircle, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { Mascot } from "@/components/brand/mascot";
import { MoneySheet, MoneySheetBody, MoneySheetHead } from "@/components/money/money-sheet";
import { NetworkPicker } from "@/components/money/network-picker";
import { shortAddress } from "@/components/money/portal/deposit-addresses";
import { IconTile, Tip } from "@/components/page/page";
import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import { Button } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { DialogClose, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * Withdraw: dollars out to an exchange or a wallet, in one sheet. How much first, then where: a
 * place it went before (which takes no proof again), or a new address on a network picked as
 * chips. Review then shows the whole route, and the tap that sends it. Wherever it's opened
 * (Money, Settings, search), it's this sheet.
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
    const dollars = typedDollars(amount);
    if (!/^\d+(\.\d{1,2})?$/u.test(dollars) || Number(dollars) <= 0)
      return setError("Enter an amount in dollars, like 50 or 12.50.");
    // The line under the amount already says how far it goes, and how to send more.
    if (cashLine?.over) return setError(null);
    if (!addressFits(goesTo.network, goesTo.address))
      return setError(
        goesTo.network === "solana"
          ? "That isn't a valid Solana address. Copy it again."
          : `That isn't a valid ${networkName(goesTo.network)} address. It starts with 0x and has 42 characters.`,
      );
    setBusy(true);
    setError(null);
    try {
      const withdrawal = await proposeWithdrawal({
        amountUsd: dollars,
        network: goesTo.network,
        address: goesTo.address,
        destination: goesTo.destination,
      });
      setStep({ kind: "review", withdrawal });
    } catch (caught) {
      setError(
        caught instanceof CoreApiError && caught.detail
          ? caught.detail
          : "Couldn't reach Auni. Nothing was sent. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const heading =
    sent && sentNow
      ? sentWords(sent, sentNow)
      : step.kind === "review"
        ? {
            title: "Check before you send",
            lede: "Money sent to the wrong address can't come back.",
          }
        : { title: "Withdraw", lede: "Send USDC to an exchange or another wallet." };

  return (
    <MoneySheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      {sentNow ? (
        <div className="flex flex-col items-center gap-2 px-6 pt-7 pb-6 text-center">
          <Mascot alt="" size={56} state={sentNow.status === "failed" ? "sad" : "celebrating"} />
          <DialogTitle className="mt-2 text-heading text-ink">{heading.title}</DialogTitle>
          <DialogDescription>{heading.lede}</DialogDescription>
        </div>
      ) : (
        <MoneySheetHead
          title={heading.title}
          description={heading.lede}
          quiet={step.kind === "form"}
        />
      )}

      {step.kind === "review" ? (
        <WithdrawReview
          withdrawal={step.withdrawal}
          onBack={() => {
            void decideAction(step.withdrawal.action.id, "decline").catch(() => {});
            setStep({ kind: "form" });
          }}
          onSent={(action) => setStep({ kind: "sent", withdrawal: { ...step.withdrawal, action } })}
        />
      ) : step.kind === "sent" ? (
        <DialogFooter>
          <DialogClose asChild>
            <Button>Done</Button>
          </DialogClose>
        </DialogFooter>
      ) : (
        <form className="flex min-w-0 flex-col" onSubmit={(event) => void review(event)}>
          <MoneySheetBody>
            <div className="flex flex-col gap-1.5">
              <label className="block">
                <span className="sr-only">Amount in dollars</span>
                <span className="focus-field flex h-14 items-center gap-1 rounded-card border border-field-edge bg-field ps-3.5 pe-2 shadow-control">
                  <span aria-hidden className="text-card-money text-muted-foreground">
                    $
                  </span>
                  <input
                    name="amount"
                    autoComplete="off"
                    inputMode="decimal"
                    placeholder="0"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-card-money text-ink tabular-nums outline-none placeholder:text-muted-foreground"
                  />
                  <Button
                    disabled={!max || Number(max) <= 0}
                    onClick={() => max && setAmount(max)}
                    size="xs"
                    type="button"
                    variant="outline"
                  >
                    Max
                  </Button>
                </span>
              </label>
              <p
                aria-live="polite"
                className={cn(
                  "text-caption",
                  cashLine?.over ? "text-negative" : "text-muted-foreground",
                )}
              >
                {cashLine
                  ? cashLine.words
                  : cash.isError
                    ? "Couldn't load your balance. You can still enter an amount."
                    : "Checking your cash"}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <p className="pb-1 text-caption font-medium text-muted-foreground">To</p>
              {recent.length > 0 ? (
                <ul role="radiogroup" aria-label="Where it goes" className="flex flex-col">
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
                        <IconTile>
                          <Plus />
                        </IconTile>
                      }
                      title="New address"
                    />
                  </li>
                </ul>
              ) : null}
            </div>

            {chosen.kind === "new" ? (
              <div className="flex flex-col gap-2.5">
                <NetworkPicker
                  label="Network to send on"
                  networks={CHIPS}
                  value={network}
                  onChange={(key) => {
                    setTo(NEW);
                    setNetwork(key as WithdrawNetwork);
                  }}
                />
                <label className="block">
                  <span className="sr-only">Address on {networkName(network)}</span>
                  <Input
                    name="address"
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={`Paste ${networkName(network)} address`}
                    value={address}
                    onChange={(event) => {
                      setTo(NEW);
                      setAddress(event.target.value);
                    }}
                    className="font-mono placeholder:font-mono"
                  />
                </label>
                <ChoicePills
                  label="Whose address it is"
                  options={[
                    { value: "exchange", name: "My exchange" },
                    { value: "wallet", name: "My other wallet" },
                  ]}
                  value={destination}
                  onChange={(id) => {
                    setTo(NEW);
                    setDestination(id);
                  }}
                  className="flex"
                />
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="text-caption text-negative">
                {error}
              </p>
            ) : null}
          </MoneySheetBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button disabled={busy} type="submit">
              {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              Review
            </Button>
          </DialogFooter>
        </form>
      )}
    </MoneySheet>
  );
}

function networkName(network: WithdrawNetwork): string {
  return NETWORKS[network].name;
}

/** One choice of where it goes, as a row: the one picked filled, with a tick at its end. */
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
        "flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-control p-2 text-left transition-colors duration-150 ease-standard focus-ring-inset",
        on ? "bg-foreground/6" : "hover:bg-accent/60",
      )}
    >
      <span className="flex flex-none">{mark}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-ink">{title}</span>
        {meta ? <span className="truncate text-caption text-muted-foreground">{meta}</span> : null}
      </span>
      <Check
        aria-hidden
        className={cn("size-4 flex-none text-ink", on ? "visible" : "invisible")}
      />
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
      mark={<PlaceMark destination={place.destination} network={place.network} size={40} />}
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
