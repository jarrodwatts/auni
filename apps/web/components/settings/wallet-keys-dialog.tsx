"use client";

import { Check, Copy, Eye, Info, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { MoneySheet, MoneySheetBar, MoneySheetBody } from "@/components/money/money-sheet";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { DialogClose, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { revealWalletKeys } from "@/lib/data/me";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

type WalletKeys = Awaited<ReturnType<typeof revealWalletKeys>>;

/** How long a key shows once revealed before it's hidden again. */
const SHOWN_FOR_MS = 60_000;

/**
 * Hands over the wallet's keys, so the money is the owner's whatever happens to Auni. Core shows
 * them only to a request that proves the owner is there, so someone at a browser paired long ago,
 * say an unlocked laptop, can't read the keys off this button alone. Even then each key stays
 * hidden until it's asked for, and hides again a minute on. The keys live only in this sheet's
 * state, which goes when it closes; a tap outside doesn't close it by accident.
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

/** What showing them means, beyond the line under the title: one tap away, and read aloud. */
const RISKS =
  "There's no card to tap and no way to undo a move made with them. Auni will never ask for them; anyone who does isn't Auni. Your wallet keeps working here as before.";

/** The sheet's inside, drawn afresh each time it opens, so no key carries over. */
function ShowKeys() {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);
  const [keys, setKeys] = useState<WalletKeys | null>(null);

  const showKeys = async () => {
    setChecking(true);
    setError(null);
    setPairAgain(false);
    try {
      setKeys(await revealWalletKeys());
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError("Couldn't reach Auni. Nothing was shown. Try again.");
    } finally {
      setChecking(false);
    }
  };

  if (keys)
    return (
      <>
        <MoneySheetBar
          title="Your keys"
          description="Save them where only you can reach. Each hides again after 60 seconds."
        />
        <MoneySheetBody className="pt-5">
          <WalletKeyList keys={keys} copy="primary" />
        </MoneySheetBody>
      </>
    );
  return (
    <>
      <MoneySheetBar />
      <MoneySheetBody className="items-center gap-0 pt-2 pb-7 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-wash text-ink">
          <KeyRound aria-hidden className="size-7" strokeWidth={1.75} />
        </span>
        <DialogTitle className="mt-5 text-title text-ink">Show your keys?</DialogTitle>
        <Tip tip={RISKS}>
          <DialogDescription className="mt-1.5 flex items-center gap-1.5 text-body text-ink-2 sm:text-ui">
            Anyone with them can take your money.
            <Info aria-hidden className="size-4 flex-none sm:size-3.5" />
            <span className="sr-only"> {RISKS}</span>
          </DialogDescription>
        </Tip>
        {pairAgain ? <PairAgain className="mt-5 w-full" then="Then tap Show keys again." /> : null}
        {error ? (
          <p role="alert" className="mt-4 text-body text-danger sm:text-ui">
            {error}
          </p>
        ) : null}
      </MoneySheetBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button size="lg" variant="secondary">
            Cancel
          </Button>
        </DialogClose>
        <Button size="lg" disabled={checking} onClick={() => void showKeys()}>
          {checking ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
          Show keys
        </Button>
      </DialogFooter>
    </>
  );
}

/** Each key the wallet holds, by what it signs for. */
const KINDS = [
  { id: "evm", label: "Monad, Base and more" },
  { id: "solana", label: "Solana" },
] as const satisfies readonly { readonly id: keyof WalletKeys; readonly label: string }[];

/**
 * The keys, one at a time (two pills pick between them when there are two), each as a card of
 * its characters in groups of four, four to a row, the way a key is copied out by hand:
 *
 *   +--------------------------------------+
 *   |                                 (42) |   the minute it shows
 *   |    8ae2    9511    764d    eab2      |
 *   |    3e7c    0f01    3e5c    eac5      |
 *   |    b7d8    b937    df20    f1ef      |
 *   |    8990    83d7    5d4a    8a08      |
 *   +--------------------------------------+
 *   [                 Copy                 ]
 *
 * Hidden, each group is a block of its length, so nothing of it can be read or selected; a tap
 * shows it for a minute, which the ring counts down (a tap on the ring hides it now). Copy copies
 * it whether it shows or not. Here as the sheet's main action (`copy="primary"`), and in first
 * run's backup step, under which that step's own action sits.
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
  const clipboard = useClipboardCopy();
  const list = KINDS.flatMap((kind) => {
    const value = keys[kind.id];
    return value ? [{ ...kind, value }] : [];
  });
  const [picked, setPicked] = useState<string>(list[0]?.id ?? "evm");
  const [shown, setShown] = useState<string | null>(null);
  const [left, setLeft] = useState(SHOWN_FOR_MS / 1_000);
  const [copiedOnce, setCopiedOnce] = useState(false);
  useEffect(() => {
    if (!shown) return;
    const from = Date.now();
    const tick = window.setInterval(() => {
      const gone = Date.now() - from;
      if (gone >= SHOWN_FOR_MS) setShown(null);
      else setLeft(Math.ceil((SHOWN_FOR_MS - gone) / 1_000));
    }, 250);
    return () => window.clearInterval(tick);
  }, [shown]);
  const key = list.find(({ id }) => id === picked) ?? list[0];
  if (!key) return null;
  const on = shown === key.value;
  const copied = clipboard.copiedValue === key.value;
  return (
    <div className={cn("flex w-full flex-col gap-4", className)}>
      {list.length > 1 ? (
        <ChoicePills
          label="Which key"
          options={list.map(({ id, label }) => ({ value: id, name: label }))}
          value={key.id}
          onChange={(id) => {
            setPicked(id);
            setShown(null);
          }}
          className="flex w-full"
        />
      ) : null}
      <div className="relative rounded-stage bg-wash px-4 py-11 sm:px-5">
        <span className="sr-only">{key.label}</span>
        <KeyGroups value={key.value} shown={on} />
        {on ? (
          <Countdown
            left={left}
            label={`Hide the ${key.label} key`}
            onHide={() => setShown(null)}
            className="absolute top-3 right-3"
          />
        ) : (
          <button
            type="button"
            aria-label={`Show the ${key.label} key`}
            onClick={() => {
              setLeft(SHOWN_FOR_MS / 1_000);
              setShown(key.value);
            }}
            className="group absolute inset-0 grid cursor-pointer place-items-center rounded-[inherit] focus-ring"
          >
            <span className="inline-flex h-9 items-center gap-2 rounded-full bg-raised px-4 text-body font-medium text-ink shadow-knob transition-transform duration-150 ease-standard group-active:scale-[0.97] sm:h-8 sm:text-ui">
              <Eye aria-hidden className="size-4" />
              Show
            </span>
          </button>
        )}
      </div>
      <Button
        size="lg"
        variant={copy}
        className="w-full"
        aria-label={copied ? "Copied" : `Copy the ${key.label} key`}
        onClick={() => {
          clipboard.copy(key.value);
          setCopiedOnce(true);
        }}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </Button>
      {clipboard.blocked ? (
        <p role="alert" className="-mt-1 text-center text-body text-ink-2 sm:text-ui">
          Copying was blocked. Show the key to write it down.
        </p>
      ) : copiedOnce ? (
        <p className="-mt-1 text-center text-body text-ink-2 sm:text-ui">
          Paste it, then copy anything to clear it.
        </p>
      ) : null}
    </div>
  );
}

/** How many characters a key shows in each group, and how many groups to a row. */
const GROUP = 4;

/**
 * A key's characters in groups of four, four to a row, in Geist Mono at 14px; hidden, each group
 * is a block as long as it, and the key itself isn't on the page at all. A `0x` before it is left
 * off: wallets take a key with or without it, and Copy copies it as it is.
 */
function KeyGroups({ value, shown }: { readonly value: string; readonly shown: boolean }) {
  const bare = value.startsWith("0x") ? value.slice(2) : value;
  const count = Math.ceil(bare.length / GROUP);
  return (
    <p
      className={cn(
        "mx-auto grid w-fit grid-cols-4 gap-x-7 gap-y-3 font-mono text-ui text-ink sm:gap-x-8",
        shown ? "select-text" : "select-none",
      )}
    >
      {Array.from({ length: count }, (_, index) =>
        shown ? (
          <span key={index}>{bare.slice(index * GROUP, index * GROUP + GROUP)}</span>
        ) : (
          <span
            key={index}
            aria-hidden
            className="my-[3px] block h-3.5 w-[4ch] rounded-full bg-ink/10"
          />
        ),
      )}
      {shown ? null : <span className="sr-only">Hidden</span>}
    </p>
  );
}

/**
 * The minute a key shows, as a ring that empties and the seconds left in it; a tap on it hides
 * the key now.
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
  const r = 13;
  const around = 2 * Math.PI * r;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onHide}
      className={cn(
        "auni-touch-target grid size-9 place-items-center rounded-full focus-ring sm:size-8",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 32 32" className="absolute inset-0 size-full -rotate-90">
        <circle cx="16" cy="16" r={r} fill="none" strokeWidth="2" className="stroke-ink/10" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={around}
          strokeDashoffset={around * (1 - left / (SHOWN_FOR_MS / 1_000))}
          className="stroke-ink transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
        />
      </svg>
      <span aria-hidden className="text-caption font-medium text-ink tabular-nums">
        {left}
      </span>
    </button>
  );
}
