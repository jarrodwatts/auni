"use client";

import { Check, Copy, Eye, EyeOff, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { MoneySheet, MoneySheetBody, MoneySheetHead } from "@/components/money/money-sheet";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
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

/** What showing them means, beyond the line under the title: one hover away, and read aloud. */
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
        <MoneySheetHead
          title="Your keys"
          description="Save them where only you can reach. Each hides again after 60s."
        />
        <MoneySheetBody>
          <WalletKeyList keys={keys} />
        </MoneySheetBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Done</Button>
          </DialogClose>
        </DialogFooter>
      </>
    );
  return (
    <>
      <MoneySheetHead
        title="Show your keys?"
        description={
          <Tip tip={RISKS}>
            <span>
              Anyone who sees them can move all your money.
              <span className="sr-only"> {RISKS}</span>
            </span>
          </Tip>
        }
      />
      <MoneySheetBody>
        {pairAgain ? (
          <PairAgain then="Then tap Show keys again." />
        ) : (
          <p className="flex items-center gap-2.5 rounded-card border border-border px-3.5 py-3 text-ui text-ink">
            <KeyRound aria-hidden className="size-4 flex-none text-muted-foreground" />
            Auni checks it&apos;s you first.
          </p>
        )}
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
        <Button disabled={checking} onClick={() => void showKeys()}>
          {checking ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
          Show keys
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * The keys, each hidden until its eye is pressed and hidden again a minute on, with Copy beside
 * it, which copies whether it shows or not: here, and in first run's backup step.
 */
export function WalletKeyList({
  keys,
  className,
}: {
  readonly keys: WalletKeys;
  readonly className?: string;
}) {
  const clipboard = useClipboardCopy();
  const [shown, setShown] = useState<string | null>(null);
  const [copiedOnce, setCopiedOnce] = useState(false);
  useEffect(() => {
    if (!shown) return;
    const hide = window.setTimeout(() => setShown(null), SHOWN_FOR_MS);
    return () => window.clearTimeout(hide);
  }, [shown]);
  const list = [
    { label: "Monad, Base and more", value: keys.evm },
    { label: "Solana", value: keys.solana },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []));
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {list.map(({ label, value }) => {
        const on = shown === value;
        const copied = clipboard.copiedValue === value;
        return (
          <div
            key={label}
            className="rounded-card border border-hairline bg-card/40 px-3.5 py-3 text-left shadow-control"
          >
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-ui font-medium text-ink">{label}</span>
              <Button
                aria-label={on ? `Hide the ${label} key` : `Show the ${label} key`}
                aria-pressed={on}
                onClick={() => setShown(on ? null : value)}
                size="icon-xs"
                type="button"
                variant="ghost"
              >
                {on ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </Button>
              <Button
                aria-label={copied ? "Copied" : `Copy the ${label} key`}
                onClick={() => {
                  clipboard.copy(value);
                  setCopiedOnce(true);
                }}
                size="xs"
                type="button"
                variant="outline"
              >
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p
              className={cn(
                "mt-2 font-mono text-caption break-all",
                on ? "text-ink select-all" : "text-muted-foreground select-none",
              )}
            >
              {/* Hidden, it's dots as long as the key, so nothing of it can be read or selected. */}
              {on ? value : "•".repeat(value.length)}
            </p>
          </div>
        );
      })}
      {clipboard.blocked ? (
        <p className="text-caption text-muted-foreground">
          Your browser blocked copying. Show a key, then select it to copy.
        </p>
      ) : copiedOnce ? (
        <p className="text-caption text-muted-foreground">
          Paste it into your password manager, then copy something else to clear your clipboard.
        </p>
      ) : null}
    </div>
  );
}
