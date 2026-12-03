"use client";

import {
  NETWORKS,
  splitKeys,
  type NetworkKey,
  type PrivateCheckWire,
  type PrivateFieldWire,
} from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Wallet } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";

import { AuniScope, useAuniReport } from "@/components/brand/director";
import { AddressBlock } from "@/components/money/money-sheet";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { useMe, useRefreshMe } from "@/components/personalization/use-me";
import { SecretInput, SecretNote, secretRefusal } from "@/components/private-input/secret-input";
import { Button } from "@/components/ui/button";
import { DialogDescription, focusDialogTitle } from "@/components/ui/dialog";
import { acceptPrivate, checkPrivate } from "@/lib/data/private";
import { useSetup } from "@/lib/data/setup";

import { BackButton, FirstRunStage, InfoTip } from "./stage";
import { whereAuniRuns } from "./where";

/** How long after the last change what's pasted is checked. */
const CHECK_AFTER_MS = 250;

/** The networks an EVM key signs on, as its mark shows them; a Solana key's is Solana's. */
const EVM_MARKS: readonly NetworkKey[] = ["monad", "base", "ethereum"];

/**
 * First run's wallet, while core offers to take one the owner already has (before the first
 * take, with no wallet yet): a way in to that step (`way`), and the step (`page`). The way in is
 * not a take, so it is not drawn among the starting points: words in the page's top end corner,
 * no fill, as "I have one already" is anywhere, mirroring the step's way back at the other, so
 * the take's question stays the first thing seen. Its glyph and words are full ink, as a
 * control's are: small and unfilled already keep it second, and at 60% ink an owner with a
 * wallet skimmed past it (2026-12-02 council, round 2). Without it the take makes them one,
 * which needs no saying.
 *
 *                                           (w) Bring your wallet
 */
export function useBringWallet(): { readonly way?: ReactNode; readonly page: ReactNode } {
  const wallet = useSetup().data?.wallet;
  const [open, setOpen] = useState(false);
  if (!wallet?.bring || wallet.addresses) return { page: null };
  return {
    way: (
      <Button variant="ghost" size="sm" className="text-ui" onClick={() => setOpen(true)}>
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
 * the field offers Paste itself, which becomes the tick once core reads what's pasted as a key,
 * as every key field's does (SecretInput), and where it goes is one line just under it, core's
 * words one hover away. The way on comes only once there is a key to use (no faint pill before,
 * the heaviest thing on the page): the key then the wallet it is (the networks' marks and the
 * whole address it signs for), the way to add a Solana key with them, and then, as the way on,
 * where it goes over the ink pill (at a phone's foot, as every step's way on). A place of Auni's
 * own, the director's: it turns its head away while the key goes in, and is sorry at a key core
 * won't take.
 *
 *   <
 *                  (o)                                   (o)
 *           Bring your wallet                     Bring your wallet
 *   [ Private key            (Paste) ]   [ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬      ✓ (eye) ]
 *       (lock) Stays on this computer    [            (M)(B)(E)           (i) ]
 *                                        [    0x 8Ae2 41C9 07fD 3b6e c1d7      ]
 *                                        [       2f84 e63B 0059 8A08 77aF      ]
 *                                                   + Add a Solana key
 *
 *                                              (lock) Stays on this computer
 *                                        (            Use this wallet            )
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
          <AuniScope id="wallet">
            <BringKeys field={field} onDone={() => onOpenChange(false)} />
          </AuniScope>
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
  const where = whereAuniRuns(useMe().reach);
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
  useAuniReport(error ? { kind: "failed" } : null);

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
      title="Bring your wallet"
      back={
        <DialogPrimitive.Close asChild>
          <BackButton />
        </DialogPrimitive.Close>
      }
      action={
        // The way on, once there is a key to use, under where it goes.
        checked ? (
          <>
            <SecretNote says={field.goes} where={where} className="mb-1" />
            <Button
              size="lg"
              className="w-full"
              disabled={bringing}
              aria-busy={bringing}
              onClick={() => void bring()}
            >
              {bringing ? "Saving wallet" : "Use this wallet"}
            </Button>
          </>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        <SecretInput
          paste
          label="Your private key"
          labelHidden
          value={keys}
          // Paste becomes the tick once core reads it as a key, as every key field's does.
          checked={checked !== null}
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
        {/* Until a key is read, where it goes stands by the field it goes in. */}
        {checked ? null : <SecretNote says={field.goes} where={where} />}
        {error ? (
          <p role="alert" className="px-4 text-center text-ui text-pretty text-danger">
            {error}
          </p>
        ) : checked ? (
          <>
            <WalletRead preview={checked.preview} notes={checked.notes} />
            {/* A Solana key of its own, beside an EVM key that has none: part of the wallet
                being read, so with it, the quiet other way. */}
            {solanaToo && !addingSolana ? (
              <Button
                variant="ghost"
                className="self-center text-ink-2"
                onClick={() => setAddingSolana(true)}
              >
                <Plus aria-hidden />
                Add a Solana key
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </FirstRunStage>
  );
}

/**
 * The wallet a read key is: for each network it signs on, its marks over the address it signs
 * for there, whole, in two lines of fours on one grid, as every address money is about to go to
 * shows (Withdraw's `AddressBlock`); the field's tick says the key's format matched. What core
 * says is worth knowing before bringing it (core always has something) is behind the (i), in the
 * card's top end corner, about the card as a whole: the marks stand on their own on the axis
 * over the address's groups, never read as a fourth mark, and the card keeps one shape whatever
 * the focus or the notes. One quiet wash card: what the owner checks.
 *
 *   +------------------------------------+
 *   |             (M)(B)(E)          (i) |
 *   |       0x f39F d6e5 1aad 88F6 F4ce  |
 *   |          6aB8 8272 79cf fFb9 2266  |
 *   +------------------------------------+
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
    <div
      aria-live="polite"
      className="relative flex flex-col items-center gap-4 rounded-field bg-wash px-4 py-4"
    >
      <span className="sr-only">Signs for</span>
      {lines.map(({ networks, address }) => (
        <div key={address} className="flex flex-col items-center gap-2.5">
          <span className="flex h-6 items-center">
            <NetworkMarks keys={networks} size={20} />
          </span>
          <AddressBlock address={address} />
        </div>
      ))}
      {/* On the marks' line, at the card's end. */}
      {tip ? <span className="absolute end-3 top-4 flex">{tip}</span> : null}
    </div>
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
