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

import { ROW } from "@/components/app/starting-points";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Tip } from "@/components/page/page";
import { useRefreshMe } from "@/components/personalization/use-me";
import { SecretInput, secretRefusal } from "@/components/private-input/secret-input";
import { Address, addressGroups } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { DialogDescription, focusDialogTitle } from "@/components/ui/dialog";
import { acceptPrivate, checkPrivate } from "@/lib/data/private";
import { useSetup } from "@/lib/data/setup";

import { BackButton, FirstRunStage, InfoTip } from "./stage";

/** How long after the last change what's pasted is checked. */
const CHECK_AFTER_MS = 250;

/** The networks an EVM key signs on, as its mark shows them; a Solana key's is Solana's. */
const EVM_MARKS: readonly NetworkKey[] = ["monad", "base", "ethereum"];

/**
 * First run's wallet, while core offers to take one the owner already has (before the first
 * take, with no wallet yet): one more way to start, under the take's starting points and drawn as
 * one, that opens the step to bring it. Without it the take makes them one, which needs no saying.
 *
 *   (B) BTC fell 1.7% today. Why?
 *   (w) Have a wallet? Bring it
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
        className={`${ROW} mt-0.5 transition-colors duration-150 ease-standard hover:bg-ink/[0.09] focus-ring-inset`}
      >
        <span aria-hidden className="flex h-5 flex-none items-center">
          <span className="grid size-4 place-items-center rounded-full bg-wash text-ink-2">
            <Wallet className="size-2.5" strokeWidth={2.5} />
          </span>
        </span>
        <span className="flex min-w-0 items-baseline gap-[0.25em]">
          <span className="text-ink">Have a wallet?</span>
          <span className="whitespace-nowrap text-ink-2">Bring it</span>
        </span>
      </button>
      <BringWallet field={wallet.bring} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * For an owner who already has a wallet: its keys, into the wallet's private field, as a
 * first-run step of its own, the whole page, with a way back. Auni rests with its eyes shut
 * while a key is in the field. What keys it takes is shown once one is read, not said before:
 * the networks' marks and the address it signs for under the field, and a tick in it. Only then
 * is there a wallet to use, so only then is there a button. Where the key goes is the field's
 * lock, its words one hover away.
 *
 *   <
 *                  (o)
 *           Bring your wallet
 *   [ (lock) ••••••••••••••••   ✓  (eye) ]
 *     (M)(B)(E)  0x8Ae2…8A08  (+ Solana) (i)   a Solana key of its own; core's notes
 *   (          Use this wallet           )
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
              Paste its private key: a Monad, Base or Ethereum key, a Solana key, or both. {field.goes}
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

  const signs = checked ? signsFor(checked.preview) : null;

  return (
    <div className="flex flex-col gap-3">
      <SecretInput
        label="Your private key"
        labelHidden
        value={keys}
        placeholder="Paste your private key"
        disabled={bringing}
        checked={checked !== null}
        mark={
          <Tip tip={field.goes}>
            <LockKeyhole className="size-4 text-ink-3" />
          </Tip>
        }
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
        // The wallet these keys are: the networks each signs on and the address it signs for,
        // core's notes a tap away.
        <div aria-live="polite" className="flex items-start gap-2 ps-4 pe-3.5">
          <span className="sr-only">Signs for</span>
          <div className="flex min-w-0 flex-1 flex-col">
            {signs && (signs.evm || signs.solana) ? (
              <>
                {signs.evm ? <SignsFor networks={EVM_MARKS} address={signs.evm} /> : null}
                {signs.solana ? <SignsFor networks={["solana"]} address={signs.solana} /> : null}
              </>
            ) : (
              <span className="py-2.5 font-mono text-ui break-all text-ink">
                {checked.preview}
              </span>
            )}
          </div>
          <span className="flex min-h-11 flex-none items-center gap-1">
            {/* A Solana key of its own, beside an EVM key that has none. */}
            {solanaToo && !addingSolana ? (
              <Button
                variant="secondary"
                size="xs"
                aria-label="Add a Solana key"
                onClick={() => setAddingSolana(true)}
              >
                <Plus aria-hidden />
                Solana
              </Button>
            ) : null}
            {checked.notes.length > 0 ? (
              <InfoTip tip={checked.notes.join(" ")} label="Before you bring it" />
            ) : null}
          </span>
        </div>
      ) : null}
      {checked ? (
        <Button
          size="lg"
          className="mt-2 w-full"
          disabled={bringing}
          aria-busy={bringing}
          onClick={() => void bring()}
        >
          {bringing ? "Saving wallet" : "Use this wallet"}
        </Button>
      ) : null}
    </div>
  );
}

/** One network's way in: its marks, and the address the key signs for there. */
function SignsFor({
  networks,
  address,
}: {
  readonly networks: readonly NetworkKey[];
  readonly address: string;
}) {
  return (
    <span className="flex min-h-11 items-center gap-3">
      <NetworkMarks keys={networks} size={20} />
      {/* The short form, as the owner knows their own wallet; the whole of it a tap away. */}
      <Tip tip={<span className="font-mono">{addressGroups(address).join(" ")}</span>}>
        <span tabIndex={0} className="min-w-0 rounded-inner focus-ring">
          <Address value={address} short />
        </span>
      </Tip>
    </span>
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
