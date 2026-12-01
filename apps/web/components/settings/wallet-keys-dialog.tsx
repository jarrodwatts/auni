"use client";

import { Check, Copy, Eye, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { MoneySheet, MoneySheetBar, MoneySheetBody } from "@/components/money/money-sheet";
import { depositAddresses } from "@/components/money/portal/deposit-addresses";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { useMe } from "@/components/personalization/use-me";
import { shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { DialogFooter } from "@/components/ui/dialog";
import { revealWalletKeys } from "@/lib/data/me";
import { depositNetworks, type DepositNetwork } from "@/lib/data/portfolio";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

type WalletKeys = Awaited<ReturnType<typeof revealWalletKeys>>;
type KeyKind = keyof WalletKeys;

/** How long a key shows once revealed before it's hidden again, and a copy of it stays copied. */
const SHOWN_FOR_MS = 60_000;

/** What showing a key means, one tap away at its title, and read aloud. */
const TIP =
  "A copy leaves your clipboard after 60 seconds while Auni is open. Auni will never ask for your key, and a move made with it has no card to tap and no undo.";

/**
 * Hands over the wallet's keys, so the money is the owner's whatever happens to Auni, in one
 * sheet and one reveal:
 *
 *   (42s)            Your key (i)            (x)     the minute it shows, once it does
 *                (M)(B) 0x3dFf...cFF3                 which wallet it signs for
 *    +------------------------------------------+
 *    |      8ae2    9511    764d    eab2        |     hidden, each group a block its size
 *    |      ....                                |
 *    +------------------------------------------+
 *          Anyone with this can take your money.
 *    [                  Show                    ]     then Copy, while it shows
 *
 * Core shows a key only to a request that proves the owner is there, so someone at a browser
 * paired long ago, say an unlocked laptop, can't read it off this button alone: Show asks for it
 * then, and a browser with no proof to give is shown how to pair again. The key lives only in
 * this sheet's state, which goes when it closes; a tap outside doesn't close it by accident.
 */
export function WalletKeysDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <MoneySheet held open={open} onOpenChange={onOpenChange}>
      <ShowKeys />
    </MoneySheet>
  );
}

/** The sheet's inside, drawn afresh each time it opens, so no key carries over. */
function ShowKeys() {
  const { wallets } = useMe();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);
  const [keys, setKeys] = useState<WalletKeys | null>(null);
  const reveal = useKeyReveal(keys);
  const addresses = depositAddresses(depositNetworks(wallets));
  // The EVM key signs for the address every EVM network shares; Solana's for Solana's.
  const signsFor = (kind: KeyKind) =>
    addresses.find(
      ({ networks }) => networks.some(({ key }) => key === "solana") === (kind === "solana"),
    ) ?? null;

  const show = async () => {
    if (keys) return reveal.show();
    setChecking(true);
    setError(null);
    setPairAgain(false);
    try {
      const got = await revealWalletKeys();
      setKeys(got);
      reveal.show(got);
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError("Couldn't reach Auni. Nothing was shown. Try again.");
    } finally {
      setChecking(false);
    }
  };

  const plural = reveal.list.length > 1;
  return (
    <>
      <MoneySheetBar
        title={plural ? "Your keys" : "Your key"}
        tip={{ label: "About your key", words: TIP }}
        description="Save it where only you can reach. It hides again after 60 seconds."
        start={
          reveal.shown ? (
            <Countdown
              left={reveal.left}
              label={`Hide the ${reveal.key.label} key`}
              onHide={reveal.hide}
            />
          ) : null
        }
      />
      <MoneySheetBody className="items-center gap-4 pt-1 sm:pt-2">
        {plural ? <KeyPills reveal={reveal} /> : null}
        <SignsFor entry={signsFor(reveal.key.id)} />
        <KeyStage value={reveal.key.value} shown={reveal.shown} />
        <p className="text-center text-body text-ink-2 sm:text-ui">
          Anyone with this can take your money.
        </p>
        {pairAgain ? <PairAgain className="w-full" then="Then tap Show again." /> : null}
        {error ? (
          <p role="alert" className="text-center text-body text-danger sm:text-ui">
            {error}
          </p>
        ) : null}
      </MoneySheetBody>
      <DialogFooter>
        <KeyAction reveal={reveal} variant="primary" checking={checking} onShow={() => void show()} />
      </DialogFooter>
    </>
  );
}

/** Each key the wallet holds, by what it signs for. */
const KINDS = [
  { id: "evm", label: "Monad, Base and more" },
  { id: "solana", label: "Solana" },
] as const satisfies readonly { readonly id: KeyKind; readonly label: string }[];

/** An EVM key's length, which the blocks take before the key itself has been asked for. */
const UNREAD = "0".repeat(64);

interface KeyReveal {
  /** The keys there are, once read: none before. */
  readonly list: readonly { readonly id: KeyKind; readonly label: string; readonly value: string }[];
  /** The one in view: the picked one, or the EVM key's shape before any is read. */
  readonly key: { readonly id: KeyKind; readonly label: string; readonly value: string };
  readonly pick: (id: KeyKind) => void;
  readonly shown: boolean;
  /** Seconds left to show it. */
  readonly left: number;
  /** Shows the key in view, or the first of `read` just now. */
  readonly show: (read?: WalletKeys) => void;
  readonly hide: () => void;
}

/** Which key is in view, whether it shows, and the minute it shows for, which hides it again. */
function useKeyReveal(keys: WalletKeys | null): KeyReveal {
  const list = keysIn(keys);
  const [picked, setPicked] = useState<KeyKind>("evm");
  const [shownAt, setShownAt] = useState<number | null>(null);
  const [left, setLeft] = useState(SHOWN_FOR_MS / 1_000);
  useEffect(() => {
    if (shownAt === null) return;
    const tick = window.setInterval(() => {
      const gone = performance.now() - shownAt;
      if (gone >= SHOWN_FOR_MS) setShownAt(null);
      else setLeft(Math.ceil((SHOWN_FOR_MS - gone) / 1_000));
    }, 250);
    return () => window.clearInterval(tick);
  }, [shownAt]);
  const key = list.find(({ id }) => id === picked) ??
    list[0] ?? { ...KINDS[0], value: UNREAD };
  return {
    list,
    key,
    pick: (id) => {
      setPicked(id);
      setShownAt(null);
    },
    shown: shownAt !== null && list.length > 0,
    left,
    show: (read) => {
      if (read) setPicked(keysIn(read)[0]?.id ?? "evm");
      setLeft(SHOWN_FOR_MS / 1_000);
      // A duration, so the clock that only runs forward, whatever the wall clock does.
      setShownAt(performance.now());
    },
    hide: () => setShownAt(null),
  };
}

function keysIn(keys: WalletKeys | null): KeyReveal["list"] {
  return KINDS.flatMap((kind) => {
    const value = keys?.[kind.id];
    return value ? [{ ...kind, value }] : [];
  });
}

/** Two keys: which one is in view. */
function KeyPills({ reveal }: { readonly reveal: KeyReveal }) {
  return (
    <ChoicePills
      label="Which key"
      options={reveal.list.map(({ id, label }) => ({ value: id, name: label }))}
      value={reveal.key.id}
      onChange={reveal.pick}
      className="flex w-full"
    />
  );
}

/** The wallet a key signs for, under the title: its networks' marks and its address's ends. */
function SignsFor({ entry }: { readonly entry: ReturnType<typeof depositAddresses>[number] | null }) {
  if (!entry) return null;
  const marks: readonly DepositNetwork[] = entry.networks.slice(0, 3);
  return (
    <p className="-mt-1 flex items-center gap-2 text-ink-2">
      <span aria-hidden className="flex items-center">
        {marks.map((network, index) => (
          <NetworkMark
            key={network.key}
            network={network}
            size={18}
            className={cn("relative ring-2 ring-sheet", index > 0 && "-ml-1.5")}
            style={{ zIndex: marks.length - index }}
          />
        ))}
      </span>
      <span className="font-mono text-ui">{shortAddress(entry.address)}</span>
    </p>
  );
}

/**
 * The key in view on its wash stage, in groups of four, four to a row, the way a key is copied
 * out by hand; hidden, each group a block its own size, so nothing of it can be read or
 * selected and nothing moves as it shows.
 */
function KeyStage({ value, shown }: { readonly value: string; readonly shown: boolean }) {
  return (
    <div
      className="w-full rounded-stage bg-wash px-4 py-6 sm:px-5"
      data-key-shown={shown ? "" : undefined}
    >
      <KeyGroups value={value} shown={shown} />
    </div>
  );
}

/**
 * The one action under a key: Show while it's hidden, Copy while it shows, so the strongest
 * action never acts on what can't be seen. A copy leaves the clipboard a minute later.
 */
function KeyAction({
  reveal,
  variant,
  checking = false,
  onShow,
}: {
  readonly reveal: KeyReveal;
  readonly variant: "primary" | "secondary";
  readonly checking?: boolean;
  readonly onShow?: () => void;
}) {
  const clipboard = useClipboardCopy();
  const { key, shown } = reveal;
  const copied = clipboard.copiedValue === key.value;
  return (
    <div className="flex w-full flex-col items-center gap-3">
      {shown ? (
        <Button
          size="lg"
          variant={variant}
          className="w-full"
          aria-label={copied ? "Copied" : `Copy the ${key.label} key`}
          onClick={() => {
            clipboard.copy(key.value);
            clearClipboardLater();
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
      ) : (
        <Button
          size="lg"
          variant={variant}
          className="w-full"
          disabled={checking}
          onClick={onShow ?? (() => reveal.show())}
        >
          {checking ? <LoaderCircle aria-hidden className="animate-spin" /> : <Eye aria-hidden />}
          Show
        </Button>
      )}
      {clipboard.blocked ? (
        <p role="alert" className="text-center text-body text-ink-2 sm:text-ui">
          Copying was blocked. Write it down instead.
        </p>
      ) : null}
    </div>
  );
}

/** The copy waiting to be cleared, which outlives the sheet: it's usually closed right after. */
let clearing: number | null = null;

/**
 * Empties the clipboard a minute after a key was copied to it. A page may write to it only while
 * it has focus, so one away by then clears it as soon as it's back.
 */
function clearClipboardLater() {
  if (clearing !== null) window.clearTimeout(clearing);
  clearing = window.setTimeout(() => {
    clearing = null;
    const clear = () => {
      void navigator.clipboard
        ?.writeText("")
        .catch(() => window.addEventListener("focus", clear, { once: true }));
    };
    clear();
  }, SHOWN_FOR_MS);
}

/**
 * The keys, for a step that has already asked for them (first run's backup): one at a time (two
 * pills pick between them when there are two), hidden until Show, which shows it for a minute
 * that a ring counts down at the stage's corner, then Copy. Its own action is a wash pill by
 * default, so the step's own main action can follow it.
 */
export function WalletKeyList({
  keys,
  copy = "secondary",
  className,
}: {
  readonly keys: WalletKeys;
  readonly copy?: "primary" | "secondary";
  readonly className?: string;
}) {
  const reveal = useKeyReveal(keys);
  if (reveal.list.length === 0) return null;
  return (
    <div className={cn("flex w-full flex-col gap-4", className)}>
      {reveal.list.length > 1 ? <KeyPills reveal={reveal} /> : null}
      <div className="relative">
        <KeyStage value={reveal.key.value} shown={reveal.shown} />
        {reveal.shown ? (
          <Countdown
            left={reveal.left}
            label={`Hide the ${reveal.key.label} key`}
            onHide={reveal.hide}
            className="absolute top-2 right-2"
          />
        ) : null}
      </div>
      <KeyAction reveal={reveal} variant={copy} />
    </div>
  );
}

/** How many characters a key shows in each group, and how many groups to a row. */
const GROUP = 4;

/**
 * A key's characters in groups of four, four to a row, in Geist Mono at 14px; hidden, each group
 * is a block as wide as it, and the key itself isn't on the page at all. A `0x` before it is left
 * off: wallets take a key with or without it, and Copy copies it as it is.
 */
function KeyGroups({ value, shown }: { readonly value: string; readonly shown: boolean }) {
  const bare = value.startsWith("0x") ? value.slice(2) : value;
  const count = Math.ceil(bare.length / GROUP);
  return (
    <p
      className={cn(
        "mx-auto grid w-fit grid-cols-4 gap-x-8 gap-y-3 font-mono text-ui text-ink",
        shown ? "select-text" : "select-none",
      )}
    >
      {Array.from({ length: count }, (_, index) =>
        shown ? (
          <span key={index}>{bare.slice(index * GROUP, index * GROUP + GROUP)}</span>
        ) : (
          <span key={index} aria-hidden className="my-0.5 block h-4 w-[4ch] rounded-full bg-ink/8" />
        ),
      )}
      {shown ? null : <span className="sr-only">Hidden</span>}
    </p>
  );
}

/**
 * The minute a key shows, as a thin arc on a faint track that runs down, with the seconds left in
 * it; a tap on it hides the key now.
 */
function Countdown({
  left,
  label,
  onHide,
  className,
}: {
  readonly left: number;
  readonly label: string;
  readonly onHide: () => void;
  readonly className?: string;
}) {
  const r = 14.25;
  const around = 2 * Math.PI * r;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onHide}
      className={cn(
        "auni-touch-target relative grid size-9 place-items-center rounded-full focus-ring sm:size-8",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 32 32" className="absolute inset-0 size-full -rotate-90">
        <circle cx="16" cy="16" r={r} fill="none" strokeWidth="1.5" className="stroke-ink/8" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={around}
          strokeDashoffset={around * (1 - left / (SHOWN_FOR_MS / 1_000))}
          className="stroke-ink transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
        />
      </svg>
      <span aria-hidden className="text-caption font-medium text-ink tabular-nums">
        {left}s
      </span>
    </button>
  );
}
