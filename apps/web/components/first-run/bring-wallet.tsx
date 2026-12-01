"use client";

import {
  NETWORKS,
  splitKeys,
  type NetworkKey,
  type PrivateCheckWire,
  type PrivateFieldWire,
} from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, Plus, Wallet } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState } from "react";

import { NetworkMark } from "@/components/money/portal/network-mark";
import { useMe, useRefreshMe } from "@/components/personalization/use-me";
import { SecretInput, secretRefusal } from "@/components/private-input/secret-input";
import { Address } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { DialogDescription, focusDialogTitle } from "@/components/ui/dialog";
import { acceptPrivate, checkPrivate } from "@/lib/data/private";
import { useSetup } from "@/lib/data/setup";
import { Tip } from "@/components/page/page";

import { BackButton, FirstRunStage, InfoTip } from "./stage";
import { whereAuniRuns } from "./where";

/** How long after the last change what's pasted is checked. */
const CHECK_AFTER_MS = 250;

/** The networks an EVM key signs on, as its mark shows them; a Solana key's is Solana's. */
const EVM_MARKS: readonly NetworkKey[] = ["monad", "base", "ethereum"];

/**
 * First run's wallet, while core offers to take one the owner already has (before the first
 * take, with no wallet yet): one more way to start, under the take's starting points and drawn as
 * one, a little apart (it opens a step, where they fill the box). Without it the take makes them
 * one, which needs no saying.
 *
 *   (B) BTC fell 1.7% today. Why?
 *   (w) Bring your wallet
 */
export function BringWalletPoint() {
  const wallet = useSetup().data?.wallet;
  const [open, setOpen] = useState(false);
  if (!wallet?.bring || wallet.addresses) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex min-h-11 w-full items-center gap-2.5 rounded-full px-3 text-left text-ui sm:min-h-9 mt-6 transition-colors duration-150 ease-standard hover:bg-ink/[0.09] focus-ring-inset`}
      >
        <span aria-hidden className="flex h-5 flex-none items-center">
          <span className="grid size-4 place-items-center rounded-full bg-wash text-ink-2">
            <Wallet className="size-2.5" strokeWidth={2.5} />
          </span>
        </span>
        <span className="min-w-0 text-ink">Bring your wallet</span>
      </button>
      <BringWallet field={wallet.bring} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * For an owner who already has a wallet: its keys, into the wallet's private field, as a
 * first-run step of its own, the whole page, with a way back. Auni rests with its eyes shut
 * while a key is in the field. What keys it takes is shown once one is read, not said before:
 * the networks' marks and the whole address it signs for under the field, and a tick in it. Only then
 * is there a wallet to use, so only then is there a button. Where the key goes is the lock line
 * under it (Halo's board), core's words one hover away.
 *
 *   <
 *                  (o)
 *           Bring your wallet
 *   [ ••••••••••••••••••••••••   ✓  (eye) ]
 *   [ (M)(B)(E)                     (i) ]    a wash card; core's notes behind the (i)
 *   [ 0x8Ae2 41C9 07fD 3b6e 95A0        ]
 *   [ c1d7 2f84 e63B 0059 8A08          ]
 *       (lock) Stays on this computer
 *   (          Use this wallet           )
 *              + Add a Solana key              while the key has no Solana one
 */
function BringWallet({
  field,
  open,
  onOpenChange,
}: {
  readonly field: PrivateFieldWire;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const [holding, setHolding] = useState(false);
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        // Shut, the field goes with what was in it.
        if (!next) setHolding(false);
        onOpenChange(next);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          data-slot="dialog-content"
          onOpenAutoFocus={focusDialogTitle}
          className="fixed inset-0 z-50 bg-paper outline-none duration-200 ease-standard data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none"
        >
          <FirstRunStage
            dialog
            mascot={holding ? "asleep" : "idle"}
            title="Bring your wallet"
            back={
              <DialogPrimitive.Close asChild>
                <BackButton />
              </DialogPrimitive.Close>
            }
          >
            <DialogDescription className="sr-only">
              Paste its private key: a Monad, Base or Ethereum key, a Solana key, or both.{" "}
              {field.goes}
            </DialogDescription>
            <BringKeys field={field} onHolding={setHolding} onDone={() => onOpenChange(false)} />
          </FirstRunStage>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * The wallet's private field: one place to paste, read as it lands, with the addresses the keys
 * sign for, then one button. A whole EVM key with no Solana one may add a Solana key on its own.
 * What's pasted lives here alone and goes only to core's `/private/:id`.
 */
function BringKeys({
  field,
  onHolding,
  onDone,
}: {
  readonly field: PrivateFieldWire;
  /** Whether a key is in the field now. */
  readonly onHolding: (holding: boolean) => void;
  readonly onDone: () => void;
}) {
  const me = useMe();
  const refreshMe = useRefreshMe();
  const queryClient = useQueryClient();
  const [keys, setKeys] = useState("");
  const [solana, setSolana] = useState("");
  const [check, setCheck] = useState<{ readonly of: string; readonly said: PrivateCheckWire }>();
  const [error, setError] = useState<string | null>(null);
  const [bringing, setBringing] = useState(false);
  const [addingSolana, setAddingSolana] = useState(false);
  const solanaToo = lacksSolana(keys);
  const typed = `${keys}\n${solana}`;
  const checked = check?.of === typed ? check.said : null;

  useEffect(() => {
    if (!keys.trim()) return undefined;
    let current = true;
    const reading = setTimeout(() => {
      checkPrivate(field.id, bringValues(keys, solana)).then(
        (said) => current && setCheck({ of: `${keys}\n${solana}`, said }),
        (refused: unknown) => current && setError(secretRefusal(refused)),
      );
    }, CHECK_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(reading);
    };
  }, [field.id, keys, solana]);

  const bring = async () => {
    if (!checked || bringing) return;
    setBringing(true);
    try {
      await acceptPrivate(field.id, bringValues(keys, solana));
      setKeys("");
      setSolana("");
      onHolding(false);
      refreshMe();
      void queryClient.invalidateQueries({ queryKey: ["setup"] });
      // What was read before these keys came in says nothing of what they hold.
      void queryClient.resetQueries({ queryKey: ["portfolio"] });
      onDone();
    } catch (refused) {
      setError(secretRefusal(refused));
      setBringing(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <SecretInput
        label="Your private key"
        labelHidden
        value={keys}
        placeholder="Paste your private key"
        disabled={bringing}
        checked={checked !== null}
        onChange={(value) => {
          setKeys(value);
          setError(null);
          onHolding(value.length > 0 || solana.length > 0);
        }}
        onEnter={() => void bring()}
      />
      {solanaToo && addingSolana ? (
        <SecretInput
          label="Your Solana key"
          labelHidden
          value={solana}
          placeholder="Paste your Solana private key"
          disabled={bringing}
          onChange={(value) => {
            setSolana(value);
            setError(null);
            onHolding(keys.length > 0 || value.length > 0);
          }}
          onEnter={() => void bring()}
        />
      ) : null}
      {error ? (
        <p role="alert" className="px-4 text-center text-ui text-pretty text-danger">
          {error}
        </p>
      ) : checked ? (
        <WalletRead preview={checked.preview} notes={checked.notes} />
      ) : null}
      <KeyStays machine={whereAuniRuns(me.reach)} says={field.goes} />
      {checked ? (
        <div className="mt-1 flex flex-col items-center gap-1">
          <Button
            size="lg"
            className="w-full"
            disabled={bringing}
            aria-busy={bringing}
            onClick={() => void bring()}
          >
            {bringing ? "Saving wallet" : "Use this wallet"}
          </Button>
          {/* A Solana key of its own, beside an EVM key that has none: the quiet other way. */}
          {solanaToo && !addingSolana ? (
            <Button variant="ghost" className="text-ink-2" onClick={() => setAddingSolana(true)}>
              <Plus aria-hidden />
              Add a Solana key
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The wallet a read key is: for each network it signs on, its marks, and the address it signs
 * for there, whole, in groups of four, as money is about to go to it. What core says is worth
 * knowing before bringing it is behind the (i) by the marks. One quiet wash card: what the
 * owner checks.
 *
 *   +--------------------------------------+
 *   | (M)(B)(E)                        (i) |
 *   | 0x8Ae2 41C9 07fD 3b6e 95A0           |
 *   | c1d7 2f84 e63B 0059 8A08             |
 *   +--------------------------------------+
 */
function WalletRead({
  preview,
  notes,
}: {
  readonly preview: string;
  readonly notes: readonly string[];
}) {
  const signs = signsFor(preview);
  const lines = [
    ...(signs.evm ? [{ networks: EVM_MARKS, address: signs.evm }] : []),
    ...(signs.solana ? [{ networks: ["solana" as const], address: signs.solana }] : []),
  ];
  const tip =
    notes.length > 0 ? <InfoTip tip={notes.join(" ")} label="Before you bring it" /> : null;
  // Core's line, as it said it, when it names no address this can read.
  if (lines.length === 0)
    return (
      <p
        aria-live="polite"
        className="flex items-start justify-center gap-2 px-4 text-center font-mono text-ui break-all text-ink"
      >
        <span className="min-w-0">{preview}</span>
        {tip}
      </p>
    );
  return (
    <div aria-live="polite" className="flex flex-col gap-3 rounded-field bg-wash ps-4 pe-3 py-3.5">
      <span className="sr-only">Signs for</span>
      {lines.map(({ networks, address }, index) => (
        <div key={address} className="flex flex-col gap-2">
          <span className="flex min-h-6 items-center justify-between gap-2">
            <NetworkMarks keys={networks} size={20} />
            {index === 0 ? tip : null}
          </span>
          <Address value={address} />
        </div>
      ))}
    </div>
  );
}

/**
 * Where a pasted key goes, once, under its field: a lock and the machine Auni runs on, which is
 * not the phone in hand when the owner is reaching Auni from one; core's own words one hover away.
 */
function KeyStays({ machine, says }: { readonly machine: string; readonly says: string }) {
  return (
    <Tip tip={says}>
      <span
        tabIndex={0}
        className="mx-auto flex w-fit items-center gap-1.5 rounded-full text-caption text-ink-2 focus-ring"
      >
        <LockKeyhole aria-hidden className="size-3.5 flex-none" />
        Stays on {machine}
      </span>
    </Tip>
  );
}

/**
 * The addresses core says the keys sign for, out of its one line ("0x… and … on Solana",
 * local-key/bring.ts `preview`); either may be missing, and neither when the line is another.
 */
function signsFor(preview: string): { readonly evm?: string; readonly solana?: string } {
  return {
    evm: /0x[0-9a-fA-F]{40}/u.exec(preview)?.[0],
    solana: /[1-9A-HJ-NP-Za-km-z]{32,44}(?= on Solana)/u.exec(preview)?.[0],
  };
}

/** Networks' marks side by side, each whole. */
function NetworkMarks({
  keys,
  size,
}: {
  readonly keys: readonly NetworkKey[];
  readonly size: number;
}) {
  return (
    <span aria-hidden className="flex flex-none items-center gap-1">
      {keys.map((key) => (
        <NetworkMark key={key} network={NETWORKS[key]} size={size} />
      ))}
    </span>
  );
}

/** Whether what was pasted is a whole EVM key and no Solana one, which may then come on its own. */
function lacksSolana(keys: string): boolean {
  const pasted = splitKeys(keys);
  return pasted.solana.length === 0 && pasted.evm.some((key) => /^(0x)?[0-9a-f]{64}$/iu.test(key));
}

/** What goes to the field: what was pasted, and a Solana key on its own only where that lacks one. */
function bringValues(keys: string, solana: string): Record<string, string> {
  return lacksSolana(keys) && solana.trim() ? { keys, solana } : { keys };
}
