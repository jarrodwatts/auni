"use client";

import "./withdraw.css";

import { NETWORKS, type ActionStatus } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, History, LoaderCircle, Plus, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { Auni } from "@/components/brand/auni";
import { AuniScope, useAuni, useAuniReport } from "@/components/brand/director";
import { AddressBlock, MoneySheet, MoneySheetBody } from "@/components/money/money-sheet";
import { NetworkName, NetworkSelect } from "@/components/money/network-picker";
import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import { shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  SheetBar,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  type WithdrawNetwork,
} from "@/lib/data/withdrawals";
import { formatUsd } from "@/lib/money";
import { REDUCED_MOTION } from "@/lib/use-viewport";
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

/** The networks an EVM address could be on, which one pasted asks for; Solana's are its own. */
const EVM_CHIPS = WITHDRAW_NETWORKS.filter(({ id }) => id !== "solana").map(({ id, name }) => ({
  key: id,
  name,
  logo: NETWORKS[id].logo,
}));

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * Withdraw: dollars out to an exchange or a wallet, in one sheet, as the amount first and big,
 * then the one place it goes, as Halo's reference draws it:
 *
 *                     Withdraw              (x)
 *                       $120|                      the amount, typed where it shows
 *                 $5,270 on Base   [Max]           what one withdrawal there can send; past
 *                                                  it, the amount goes faint
 *      [ (exch) Your exchange              v ]     a place it went before: one row, a menu
 *      [        0x8ba1...BA72                ]     of the others and New address
 *      [                 Review              ]
 *
 * A new address is one field: the network it's on at its top (Solana's own by its shape; an EVM
 * address asks which), the address under it, whole in groups of four once pasted, and an (x) to
 * clear it at the address's own end; empty, the places money went before are one tap away there. Review then
 * shows the whole route, and the hold that sends it. Wherever it's opened (Money, Settings,
 * search), it's this sheet.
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
  const [evmNetwork, setEvmNetwork] = useState<WithdrawNetwork>("base");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const addressField = useRef<HTMLInputElement>(null);
  const cash = useQuery({
    queryKey: ["withdraw-cash"],
    queryFn: ({ signal }) => readWithdrawCash(signal),
    enabled: open,
  });
  const recent = cash.data?.recent ?? [];
  // The latest place is picked to start with, once it's read; else a new address. Touching the
  // new address's field picks it, so a read that lands late never swaps in a past place.
  const chosen: To = to ?? (recent[0] ? { kind: "recent", place: recent[0] } : NEW);
  // A Solana address can only be on Solana; an EVM one is on the network picked for it.
  const network: WithdrawNetwork = addressFits("solana", address) ? "solana" : evmNetwork;
  const goesTo = chosen.kind === "recent" ? chosen.place : { address, network, destination: null };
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
    // The line under the amount already says how far it goes.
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

  const choose = (next: To) => {
    setTo(next);
    // A new address is wanted next: its field, once the menu has let go of focus.
    if (next.kind === "new") requestAnimationFrame(() => addressField.current?.focus());
  };

  return (
    <MoneySheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <AuniScope id="withdraw">
        {sent && sentNow ? (
          <Sent words={sentWords(sent, sentNow)} status={sentNow.status} />
        ) : step.kind === "review" ? (
          <>
            <SheetBar
              title="Withdraw"
              description="Check where it goes: money sent to the wrong address can't come back."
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
            <SheetBar title="Withdraw" description="Send USDC to an exchange or another wallet." />
            <form className="flex min-w-0 flex-col" onSubmit={(event) => void review(event)}>
              <MoneySheetBody className="gap-6 pt-6 sm:pt-7">
                <div className="flex flex-col items-center gap-3">
                  <AmountField
                    amount={amount}
                    over={cashLine?.over ?? false}
                    onChange={setAmount}
                  />
                  <p
                    aria-live="polite"
                    className="flex min-h-9 items-center justify-center gap-4 text-body text-ink-2 sm:min-h-8 sm:text-ui"
                  >
                    {cashLine ? (
                      <CashLine
                        over={cashLine.over}
                        words={cashLine.words}
                        max={max ?? "0"}
                        network={goesTo.network}
                        onMax={() => max && setAmount(groupDollars(max))}
                      />
                    ) : cash.isError ? (
                      "Couldn't read your cash"
                    ) : (
                      <span
                        aria-hidden
                        className="auni-loading-sheen block h-4 w-36 rounded-full"
                      />
                    )}
                  </p>
                </div>

                {chosen.kind === "recent" ? (
                  <PlacesMenu recent={recent} chosen={chosen} onChoose={choose} withNew>
                    <PlaceButton place={chosen.place} />
                  </PlacesMenu>
                ) : (
                  <AddressField
                    ref={addressField}
                    network={network}
                    value={address}
                    onNetwork={(key) => {
                      setTo(NEW);
                      setEvmNetwork(key);
                    }}
                    onChange={(value) => {
                      setTo(NEW);
                      setAddress(value);
                    }}
                    places={
                      recent.length > 0 ? (
                        <PlacesMenu recent={recent} chosen={chosen} onChoose={choose}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Places you sent to before"
                            data-places=""
                            className="text-ink-2"
                          >
                            <History aria-hidden />
                          </Button>
                        </PlacesMenu>
                      ) : null
                    }
                  />
                )}

                {error ? (
                  <p role="alert" className="-mt-2 text-center text-body text-danger sm:text-ui">
                    {error}
                  </p>
                ) : null}
              </MoneySheetBody>

              <DialogFooter>
                {/* Not ready yet, it's the ink pill it will be, faint (Button's own disabled). */}
                <Button size="lg" disabled={busy || !ready} type="submit">
                  {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
                  Review
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </AuniScope>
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

/** One shake of the amount, as it passes what one withdrawal can send: no red, nothing failed. */
const SHAKE: Keyframe[] = [
  { transform: "none" },
  { offset: 0.2, transform: "translateX(-7px)" },
  { offset: 0.45, transform: "translateX(6px)" },
  { offset: 0.7, transform: "translateX(-3px)" },
  { transform: "none" },
];

/**
 * The amount, typed where it shows: 64px and light, its `$` set as a digit, as wide as what's
 * typed, with an ink caret. Empty, its 0 (secondary ink) carries a caret of its own ("$0|"), so it
 * reads as a place to type before it's focused. Grouped as it's typed ("6,000"); past what one
 * withdrawal sends (`over`) it shakes once and stays faint (45% ink) while it is, an amount that
 * won't go (no red: nothing failed), and the line under it, which comes forward into ink, shows
 * what can go and puts it in (Max).
 */
function AmountField({
  amount,
  over,
  onChange,
}: {
  readonly amount: string;
  readonly over: boolean;
  readonly onChange: (amount: string) => void;
}) {
  const field = useRef<HTMLLabelElement>(null);
  useEffect(() => {
    if (!over || window.matchMedia(REDUCED_MOTION).matches) return;
    field.current?.animate(SHAKE, { duration: 380, easing: "ease-out" });
  }, [over]);
  return (
    <label
      ref={field}
      className="flex max-w-full cursor-text items-baseline justify-center text-money-hero"
    >
      <span className="sr-only">Amount in dollars</span>
      {/* Over what can go it is still the owner's figure, readable, but faint: the line under it
          shows what can go, beside the one tap that puts it in (Max), and the shake says it once. */}
      <span aria-hidden className={over ? "text-ink-3" : amount ? "text-ink" : "text-ink-2"}>
        $
      </span>
      <input
        name="amount"
        autoComplete="off"
        inputMode="decimal"
        placeholder="0"
        value={amount}
        onChange={(event) => onChange(groupDollars(event.target.value))}
        aria-invalid={over || undefined}
        className={cn(
          "min-w-[0.6em] bg-transparent outline-none transition-colors duration-200 [field-sizing:content] placeholder:text-ink-2",
          over ? "text-ink-3" : "text-ink",
          amount ? "caret-ink" : "caret-transparent",
        )}
      />
      {amount ? null : <i aria-hidden className="auni-amount-caret" />}
    </label>
  );
}

/**
 * What can go, under the amount, as one row whatever the amount: what one withdrawal on the
 * picked network can send (its own cash, or one network's moved over to it, `maxUsd`), and Max,
 * which puts exactly that in. Each figure shows once, the network names why it's that much, and
 * picking another network may show more. Past it, the amount above goes faint and this line comes
 * forward into ink; nothing else changes. How to send more (cashWords) is said to a screen reader.
 *
 *   $5,270 on Base    [Max]
 *   Nothing to send on Solana
 */
function CashLine({
  over,
  words,
  max,
  network,
  onMax,
}: {
  readonly over: boolean;
  readonly words: string;
  readonly max: string;
  readonly network: WithdrawNetwork;
  readonly onMax: () => void;
}) {
  const some = Number(max) > 0;
  return (
    <>
      <span className={cn("tabular-nums transition-colors duration-200", over && "text-ink")}>
        {some
          ? `${formatUsd(max)} on ${networkName(network)}`
          : `Nothing to send on ${networkName(network)}`}
        <span className="sr-only">. {words}</span>
      </span>
      {some ? (
        <Button onClick={onMax} size="sm" type="button" variant="secondary">
          Max
        </Button>
      ) : null}
    </>
  );
}

/**
 * A new address, as one wash field: the network it's on at its top, where review keeps it too
 * (Solana's own by its shape; an EVM address the one picked for it, since the same address is on
 * every EVM network and only the owner knows which their exchange takes), and the address under
 * it, whole in groups of four once pasted (typing again shows it raw). One control stands at the
 * address's own end, level with it, so what it acts on is plain: empty, the places money went
 * before (`places`, when there are any); with anything in it, the (x) that clears it. Everything
 * starts 16px in.
 *
 *   [ (M) Monad v                           ]    [ (M) Monad v                           ]
 *   [ Paste address                     (h) ]    [ 0x2222 2222 2222 2222 2222            ]
 *                                                [ 2222 2222 2222 2222 2222          (x) ]
 */
function AddressField({
  ref,
  network,
  value,
  onNetwork,
  onChange,
  places,
}: {
  readonly ref: RefObject<HTMLInputElement | null>;
  readonly network: WithdrawNetwork;
  readonly value: string;
  readonly onNetwork: (network: WithdrawNetwork) => void;
  readonly onChange: (value: string) => void;
  readonly places: ReactNode;
}) {
  const [typing, setTyping] = useState(false);
  const fits = value.trim() !== "" && addressFits(network, value);
  const grouped = fits && !typing;
  return (
    // Ringed while its address is typed in, not while the network or the places are picked.
    <div className="flex flex-col gap-1 rounded-field bg-well pt-2 pb-3 ps-4 pe-2 outline-2 outline-offset-0 outline-auni outline-none has-[input:focus-visible]:outline-solid">
      <div className="flex min-h-8 items-center">
        {network === "solana" && fits ? (
          <NetworkName network={{ key: "solana", name: "Solana", logo: NETWORKS.solana.logo }} />
        ) : (
          <NetworkSelect
            look="label"
            label="Network it's on"
            networks={EVM_CHIPS}
            value={network}
            onChange={(key) => onNetwork(key as WithdrawNetwork)}
            className="-ms-1.5"
          />
        )}
      </div>
      <div className="flex min-h-8 items-center gap-2">
        <label className="flex min-w-0 flex-1 cursor-text items-center">
          <span className="sr-only">Address on {networkName(network)}</span>
          {grouped ? (
            <span aria-hidden className="min-w-0">
              <AddressBlock address={value.trim()} align="start" />
            </span>
          ) : null}
          <input
            ref={ref}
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
              "h-6 min-w-0 flex-1 bg-transparent font-mono text-ui text-ink outline-none placeholder:font-sans placeholder:text-body placeholder:text-ink-2 sm:placeholder:text-ui",
              grouped && "sr-only",
            )}
          />
        </label>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Clear the address"
            className="text-ink-3"
            onClick={() => {
              onChange("");
              ref.current?.focus();
            }}
          >
            <X aria-hidden />
          </Button>
        ) : (
          places
        )}
      </div>
    </div>
  );
}

/**
 * The places money went before, as a menu on whatever opens it (`children`): each with its mark,
 * whose it is and its ends, the picked one ticked in Auni's cobalt; with `withNew`, a new address
 * last.
 */
function PlacesMenu({
  recent,
  chosen,
  onChoose,
  withNew = false,
  children,
}: {
  readonly recent: readonly RecentPlace[];
  readonly chosen: To;
  readonly onChoose: (to: To) => void;
  readonly withNew?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-(--radix-dropdown-menu-trigger-width) min-w-72">
        {recent.map((place) => {
          const on = chosen.kind === "recent" && samePlace(chosen.place, place);
          const { title, meta } = placeWords(place);
          return (
            <DropdownMenuItem
              key={`${place.network}:${place.address}`}
              className="gap-3 py-2"
              onSelect={() => onChoose({ kind: "recent", place })}
            >
              <PlaceMark destination={place.destination} network={place.network} size={32} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">
                  {title}
                  <span className="sr-only"> on {networkName(place.network)}</span>
                </span>
                <span className="truncate text-caption text-ink-2">
                  {meta}
                  <span className="sr-only">. Last sent {DATE.format(new Date(place.at))}</span>
                </span>
              </span>
              <Check aria-hidden className={cn("size-4 text-auni", !on && "invisible")} />
            </DropdownMenuItem>
          );
        })}
        {withNew ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-3 py-2" onSelect={() => onChoose(NEW)}>
              <span className="grid size-8 place-items-center rounded-full bg-wash">
                <Plus aria-hidden className="size-4 text-ink" />
              </span>
              New address
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A place money went before, as Withdraw names it: whose it is over its ends, or its ends over its network. */
function placeWords(place: RecentPlace): { readonly title: ReactNode; readonly meta: ReactNode } {
  const named = placeName(place.destination);
  const short = <span className="font-mono">{shortAddress(place.address)}</span>;
  return named
    ? { title: `${named.charAt(0).toUpperCase()}${named.slice(1)}`, meta: short }
    : { title: short, meta: networkName(place.network) };
}

/** The place it goes, as one row that opens the menu of the others. */
function PlaceButton({
  place,
  ...rest
}: { readonly place: RecentPlace } & ComponentProps<"button">) {
  const { title, meta } = placeWords(place);
  return (
    <button
      type="button"
      className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-field bg-well p-3 pe-4 text-left transition-colors duration-150 ease-standard hover:bg-ink/8 focus-ring data-[state=open]:bg-ink/8"
      {...rest}
    >
      <PlaceMark destination={place.destination} network={place.network} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-ink sm:text-ui">
          {title}
          <span className="sr-only"> on {networkName(place.network)}</span>
        </span>
        <span className="truncate text-caption text-ink-2">{meta}</span>
      </span>
      <ChevronDown aria-hidden className="size-4 flex-none text-ink-3" />
    </button>
  );
}

/**
 * Sent: Auni, what happened as the title, and when it lands under it. One way out. Auni's face is
 * its place's director's (Withdraw's own scope), from how the withdrawal stands: working while it
 * sends, glad (the hop, once) only when it has really landed, sorry if it didn't go. A hop on the
 * release alone would be a lie about money.
 */
function Sent({
  words,
  status,
}: {
  readonly words: { readonly title: string; readonly lede: string };
  readonly status: ActionStatus;
}) {
  useAuniReport({
    kind: "move",
    moment: status === "failed" ? "failed" : status === "done" ? "landed" : "sending",
  });
  return (
    <>
      <div className="flex flex-col items-center gap-2 px-6 pt-10 pb-6 text-center">
        <Auni size={72} {...useAuni()} />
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
