"use client";

import { Check, Copy, Eye, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { MoneySheet, MoneySheetBar, MoneySheetBody } from "@/components/money/money-sheet";
import { Button } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { DialogFooter } from "@/components/ui/dialog";
import { revealWalletKeys } from "@/lib/data/me";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

type WalletKeys = Awaited<ReturnType<typeof revealWalletKeys>>;
type KeyKind = keyof WalletKeys;

/** How long a key shows once revealed before it's hidden again, and a copy of it stays copied. */
const SHOWN_FOR_MS = 60_000;

/** What a screen reader hears of the sheet, in place of lines under its title. */
const ABOUT =
  "Save it where only you can reach. It hides again after 60 seconds, and a copy leaves your clipboard 60 seconds later while Auni is open. Auni will never ask for your key, and a move made with it has no card to tap and no undo.";

/**
 * Hands over the wallet's keys, so the money is the owner's whatever happens to Auni, in one
 * sheet and one reveal. The warning comes before the secret; the key reads as one string, in
 * two lines of eight groups (four lines of four where a phone is too narrow for that):
 *
 *                   Private key (42)             (x)     the minute it shows, once it does
 *          Anyone with this can take your money.
 *    +----------------------------------------------+
 *    |  8ae2 9511 764d eab2 3e7c 0f01 3e5c eac5     |     hidden, each character a small block
 *    |  b7d8 b937 df20 f1ef 8990 83d7 5d4a 8a08     |     in its place: ▪▪▪▪ ▪▪▪▪ ▪▪▪▪ ...
 *    +----------------------------------------------+
 *    [                    Show                      ]     then Copy, while it shows
 *
 * Core shows a key only to a request that proves the owner is there, so someone at a browser
 * paired long ago, say an unlocked laptop, can't read it off this button alone: Show asks for it
 * then, and a browser with no proof to give is shown how to pair again. The key lives only in
 * this sheet's state, which goes when it closes; a tap outside doesn't close it by accident. Which
 * wallet it signs for is the one the sheet was opened from; with two keys, the pills name each.
 */
export function WalletKeysDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <MoneySheet held stacked open={open} onOpenChange={onOpenChange}>
      <ShowKeys />
    </MoneySheet>
  );
}

/** The sheet's inside, drawn afresh each time it opens, so no key carries over. */
function ShowKeys() {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);
  const [keys, setKeys] = useState<WalletKeys | null>(null);
  const reveal = useKeyReveal(keys);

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
        title={plural ? "Private keys" : "Private key"}
        description={ABOUT}
        aside={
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
        <p className="text-center text-body text-ink-2 sm:text-ui">
          Anyone with this can take your money.
        </p>
        {plural ? <KeyPills reveal={reveal} /> : null}
        <KeyStage value={reveal.key.value} shown={reveal.shown} />
        {pairAgain ? <PairAgain className="w-full" then="Then tap Show again." /> : null}
        {error ? (
          <p role="alert" className="text-center text-body text-danger sm:text-ui">
            {error}
          </p>
        ) : null}
      </MoneySheetBody>
      <DialogFooter>
        <KeyAction
          reveal={reveal}
          variant="primary"
          checking={checking}
          onShow={() => void show()}
        />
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
  readonly list: readonly {
    readonly id: KeyKind;
    readonly label: string;
    readonly value: string;
  }[];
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
  const key = list.find(({ id }) => id === picked) ?? list[0] ?? { ...KINDS[0], value: UNREAD };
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

/**
 * The key in view on its wash stage, in groups of four; hidden, each character a small block in
 * its own place, so nothing of it can be read or selected and nothing moves as it shows.
 */
function KeyStage({ value, shown }: { readonly value: string; readonly shown: boolean }) {
  return (
    <div
      className="@container w-full rounded-stage bg-wash px-3 py-5 sm:px-5"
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
          aria-label={
            copied ? "Copied. It leaves your clipboard in a minute." : `Copy the ${key.label} key`
          }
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
 * that a ring beside Copy counts down. Its own action is a wash pill by default, so the step's
 * own main action can follow it.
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
      <KeyStage value={reveal.key.value} shown={reveal.shown} />
      <div className="flex items-start gap-3">
        <KeyAction reveal={reveal} variant={copy} />
        {reveal.shown ? (
          <Countdown
            left={reveal.left}
            label={`Hide the ${reveal.key.label} key`}
            onHide={reveal.hide}
            className="mt-3"
          />
        ) : null}
      </div>
    </div>
  );
}

/** How many characters a key shows in each group. */
const GROUP = 4;

/**
 * A key's characters in groups of four, in Geist Mono at 14px, read across as one string: eight
 * groups to a line (an EVM key's 64 characters are two lines of 32), with less room between
 * groups than between lines. Where the stage is too narrow for eight (a phone under about 380px),
 * four to a line, the groups no further apart than the lines. Hidden, each group is four small
 * blocks, one in each character's place, so it reads as the key's characters kept back (never a
 * bar, which reads as a page still loading), and the key itself isn't on the page at all. A `0x`
 * before it is left off: wallets take a key with or without it, and Copy copies it as it is.
 */
function KeyGroups({ value, shown }: { readonly value: string; readonly shown: boolean }) {
  const bare = value.startsWith("0x") ? value.slice(2) : value;
  const count = Math.ceil(bare.length / GROUP);
  return (
    <p
      className={cn(
        // Eight to a line need 32ch and seven gaps of 0.6ch: 304px at 14px.
        "mx-auto grid w-fit grid-cols-4 gap-x-[1ch] gap-y-2 font-mono text-ui text-ink @min-[19rem]:grid-cols-8 @min-[19rem]:gap-x-[0.6ch] @min-[22rem]:gap-x-[1ch]",
        shown ? "select-text" : "select-none",
      )}
    >
      {Array.from({ length: count }, (_, index) =>
        shown ? (
          <span key={index}>{bare.slice(index * GROUP, index * GROUP + GROUP)}</span>
        ) : (
          <HiddenGroup key={index} />
        ),
      )}
      {shown ? null : <span className="sr-only">Hidden</span>}
    </p>
  );
}

/**
 * Four characters kept back: a group's own width (4ch) and line, with a small block where each
 * character stands, as tall as a digit, in a light tint of the ink.
 */
function HiddenGroup() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 34 20"
      preserveAspectRatio="none"
      className="block h-5 w-[4ch] fill-ink/14"
    >
      {Array.from({ length: GROUP }, (_, at) => (
        <rect key={at} x={at * 8.5 + 1.25} y="5" width="6" height="10" rx="1.5" />
      ))}
    </svg>
  );
}

/**
 * The minute a key shows, as a quiet arc that runs down over a faint track (the time gone), with
 * the seconds left in it in secondary ink, as the board draws it ("42"): a timer beside the title,
 * lighter than any button, whose digits keep their place as they tick. A tap on it hides the key
 * now.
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
  const r = 12.75;
  const around = 2 * Math.PI * r;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onHide}
      className={cn(
        "auni-touch-target relative grid size-7 flex-none place-items-center rounded-full focus-ring",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 28 28" className="absolute inset-0 size-full -rotate-90">
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth="1.5" className="stroke-ink/10" />
        <circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={around}
          strokeDashoffset={around * (1 - left / (SHOWN_FOR_MS / 1_000))}
          className="stroke-ink-2 transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
        />
      </svg>
      <span aria-hidden className="text-caption font-medium text-ink-2 tabular-nums">
        {left}
      </span>
    </button>
  );
}
