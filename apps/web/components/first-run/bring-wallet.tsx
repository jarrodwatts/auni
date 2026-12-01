"use client";

import {
  NETWORKS,
  splitKeys,
  type NetworkKey,
  type PrivateCheckWire,
  type PrivateFieldWire,
} from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Check, LockKeyhole, Plus, Wallet } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";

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
 * take, with no wallet yet): a way in to that step (`way`), and the step (`page`). The way in is
 * not a take, so it is not drawn among the starting points: a quiet wash pill in the page's top
 * end corner, as "I have one already" is anywhere, mirroring the step's way back at the other.
 * Without it the take makes them one, which needs no saying.
 *
 *                                         ( (w) Bring your wallet )
 */
export function useBringWallet(): { readonly way?: ReactNode; readonly page: ReactNode } {
  const wallet = useSetup().data?.wallet;
  const [open, setOpen] = useState(false);
  if (!wallet?.bring || wallet.addresses) return { page: null };
  return {
    way: (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Wallet aria-hidden />
        Bring your wallet
      </Button>
    ),
    page: <BringWallet field={wallet.bring} open={open} onOpenChange={setOpen} />,
  };
}

/**
 * For an owner who already has a wallet: its keys, into the wallet's private field, as a
 * first-run step of its own, the whole page, with a way back. Pasting is all there is to do, so
 * the field offers Paste itself, and the way on is there from the start: the ink pill, faint
 * until a key is read. What keys it takes is shown once one is read, not said before: under the
 * field the networks' marks and the whole address it signs for, with a tick for a key whose
 * format matched (a tick in the field crowded its end beside the eye). Where the key goes is one
 * line just over the way on (Halo's board), core's words one hover away. Auni winces at a key
 * core won't take.
 *
 *   <
 *                  (o)
 *           Bring your wallet
 *   [ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬    (eye) ]    Paste, in the eye's place, while it's empty
 *   [ (M)(B)(E)  0x8Ae2 41C9 07fD 3b6e 95A0   ✓ ]    a wash card
 *   [            c1d7 2f84 e63B 0059 8A08    (i) ]    core's notes behind the (i)
 *       (lock) Stays on this computer               on a phone, these two at the foot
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
  return (
    // Shut, the field goes with what was in it: the step's content unmounts.
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          data-slot="dialog-content"
          onOpenAutoFocus={focusDialogTitle}
          className="fixed inset-0 z-50 bg-paper outline-none duration-200 ease-standard data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none"
        >
          <DialogDescription className="sr-only">
            Paste its private key: a Monad, Base or Ethereum key, a Solana key, or both.{" "}
            {field.goes}
          </DialogDescription>
          <BringKeys field={field} onDone={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * The step's page and the wallet's private field on it: one place to paste, read as it lands,
 * with the addresses the keys sign for, then one button. A whole EVM key with no Solana one may
 * add a Solana key on its own. What's pasted lives here alone and goes only to core's
 * `/private/:id`.
 */
function BringKeys({
  field,
  onDone,
}: {
  readonly field: PrivateFieldWire;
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
    <FirstRunStage
      dialog
      mascot={error ? "oops" : "idle"}
      title="Bring your wallet"
      back={
        <DialogPrimitive.Close asChild>
          <BackButton />
        </DialogPrimitive.Close>
      }
      action={
        <div className="flex flex-col items-center">
          <KeyStays machine={whereAuniRuns(me.reach)} says={field.goes} />
          <Button
            size="lg"
            className="mt-3 w-full"
            disabled={!checked || bringing}
            aria-busy={bringing}
            onClick={() => void bring()}
          >
            {bringing ? "Saving wallet" : "Use this wallet"}
          </Button>
          {/* A Solana key of its own, beside an EVM key that has none: the quiet other way. */}
          {checked && solanaToo && !addingSolana ? (
            <Button
              variant="ghost"
              className="mt-1 text-ink-2"
              onClick={() => setAddingSolana(true)}
            >
              <Plus aria-hidden />
              Add a Solana key
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <SecretInput
          paste
          label="Your private key"
          labelHidden
          value={keys}
          placeholder="Private key"
          disabled={bringing}
          onChange={(value) => {
            setKeys(value);
            setError(null);
          }}
          onEnter={() => void bring()}
        />
        {solanaToo && addingSolana ? (
          <SecretInput
            paste
            label="Your Solana key"
            labelHidden
            value={solana}
            placeholder="Solana private key"
            disabled={bringing}
            onChange={(value) => {
              setSolana(value);
              setError(null);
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
      </div>
    </FirstRunStage>
  );
}

/**
 * The wallet a read key is: for each network it signs on, its marks and, beside them, the
 * address it signs for there, whole, in groups of four, as money is about to go to it, and at
 * its end the tick its format earned (Halo's secrets: the service's logo and a tick). What core
 * says is worth knowing before bringing it is behind the (i) under the tick. One quiet wash card:
 * what the owner checks.
 *
 *   +----------------------------------------------+
 *   | (M)(B)(E)  0x8Ae2 41C9 07fD 3b6e 95A0     ✓  |
 *   |            c1d7 2f84 e63B 0059 8A08      (i) |
 *   +----------------------------------------------+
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
        <div key={address} className="flex items-start gap-3">
          <NetworkMarks keys={networks} size={20} />
          <Address value={address} className="flex-1" />
          {/* The end column: a tick for each format that matched, core's notes under the first. */}
          <span className="-my-0.5 flex w-6 flex-none flex-col items-center">
            <span className="grid size-6 place-items-center">
              <Check aria-hidden className="size-4 text-ink" />
              <span className="sr-only">Read</span>
            </span>
            {index === 0 ? tip : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Where a pasted key goes, once, just over the button that sends it there: a lock and the
 * machine Auni runs on, which is not the phone in hand when the owner is reaching Auni from one;
 * core's own words one hover away.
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
    <span aria-hidden className="flex h-5 flex-none items-center gap-1">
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
