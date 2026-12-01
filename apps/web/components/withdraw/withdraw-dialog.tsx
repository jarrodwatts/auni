"use client";

import { NETWORKS } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, History, LoaderCircle, Plus } from "lucide-react";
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
import { AssetLogo } from "@/components/brand/marks";
import {
  AddressBlock,
  MoneySheet,
  MoneySheetBar,
  MoneySheetBody,
} from "@/components/money/money-sheet";
import { NetworkName, NetworkSelect } from "@/components/money/network-picker";
import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import { shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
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

const USDC_LOGO = "/brand/tokens/usdc.svg";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * Withdraw: dollars out to an exchange or a wallet, in one sheet, as the amount first and big,
 * then the one place it goes, as Halo's reference draws it:
 *
 *                     Withdraw              (x)
 *                       $120                       the amount, typed where it shows
 *               (usdc) $8,889 available  [Max]
 *      [ (exch) Your exchange              v ]     a place it went before: one row, a menu
 *      [        0x8ba1...BA72                ]     of the others and New address
 *      [                 Review              ]
 *
 * A new address is one field: pasted, it shows whole in groups of four, under the network it's
 * on (Solana's own by its shape; an EVM address asks which, as the field's label), with the
 * places money went before one tap away at its end. Review then shows the whole route, and the
 * hold that sends it. Wherever it's opened (Money, Settings, search), it's this sheet.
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
  const goesTo =
    chosen.kind === "recent" ? chosen.place : { address, network, destination: null };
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
                      network={goesTo.network}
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
                          className="-me-1.5 text-ink-2"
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
              {/* Not ready yet, it's ink seen faintly, lighter than the amount it waits on. */}
              <Button
                size="lg"
                disabled={busy || !ready}
                type="submit"
                className="disabled:bg-ink/10 disabled:text-ink-3 disabled:opacity-100"
              >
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
 * What can go, under the amount: USDC's mark and the dollars in the wallet. Past what one
 * withdrawal sends (one network's cash, moved over if it must), it says that instead, in ink,
 * and Max fills it; how to send more (cashWords) is said to a screen reader.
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
  readonly network: WithdrawNetwork;
}) {
  const line = !over
    ? `${formatUsd(walletUsd)} available`
    : Number(max) <= 0
      ? `Nothing to send on ${networkName(network)}`
      : network === "solana"
        ? `Up to ${formatUsd(max)} on Solana`
        : `Up to ${formatUsd(max)} per withdrawal`;
  return (
    <span className={cn("flex items-center gap-2", over && "text-ink")}>
      <AssetLogo holding={{ logoUrl: USDC_LOGO }} size={16} />
      <span className="tabular-nums">{line}</span>
      <span className="sr-only">. {words}</span>
    </span>
  );
}

/**
 * A new address, as one field on the sheet. Pasted, it shows whole in groups of four under the
 * network it's on, which labels it: Solana's by its shape, or for an EVM address the one picked
 * for it, a tap away (the same address is on every EVM network, so only the owner knows which
 * their exchange takes). Typing again shows it raw. `places` sits at its end: the places money
 * went before.
 *
 *   [ (M) Monad v                       (h) ]
 *   [   0x2222 2222 2222 2222 2222          ]
 *   [     2222 2222 2222 2222 2222          ]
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
  const input = (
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
        "h-8 min-w-0 flex-1 bg-transparent font-mono text-ui text-ink outline-none placeholder:font-sans placeholder:text-body placeholder:text-ink-2 sm:placeholder:text-ui",
        grouped && "sr-only",
      )}
    />
  );
  return (
    // Ringed while its address is typed in, not while the network or the places are picked.
    <div className="flex flex-col gap-1 rounded-field bg-well py-2.5 ps-6 pe-3 outline-2 outline-offset-0 outline-auni outline-none has-[input:focus-visible]:outline-solid">
      {fits ? (
        <div className="flex items-center gap-2">
          {network === "solana" ? (
            <NetworkName
              network={{ key: "solana", name: "Solana", logo: NETWORKS.solana.logo }}
              className="-ms-1"
            />
          ) : (
            <NetworkSelect
              look="chip"
              label="Network it's on"
              networks={EVM_CHIPS}
              value={network}
              onChange={(key) => onNetwork(key as WithdrawNetwork)}
            />
          )}
          <span className="flex-1" />
          {places}
        </div>
      ) : null}
      <div className="flex min-h-8 items-center gap-2">
        <label className="flex min-w-0 flex-1 cursor-text items-center">
          <span className="sr-only">Address on {networkName(network)}</span>
          {grouped ? (
            <span aria-hidden className="min-w-0 flex-1 py-0.5">
              <AddressBlock address={value.trim()} className="mx-0" />
            </span>
          ) : null}
          {input}
        </label>
        {fits ? null : places}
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
      <DropdownMenuContent
        align="end"
        className="w-(--radix-dropdown-menu-trigger-width) min-w-72"
      >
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
function PlaceButton({ place, ...rest }: { readonly place: RecentPlace } & ComponentProps<"button">) {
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
