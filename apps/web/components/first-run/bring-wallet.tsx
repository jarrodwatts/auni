"use client";

import {
  NETWORKS,
  splitKeys,
  type NetworkKey,
  type PrivateCheckWire,
  type PrivateFieldWire,
} from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { useEffect, useState } from "react";

import { NetworkMark } from "@/components/money/portal/network-mark";
import { Tip } from "@/components/page/page";
import { useRefreshMe } from "@/components/personalization/use-me";
import { SecretInput, SecretNote, secretRefusal } from "@/components/private-input/secret-input";
import { Address } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle, focusDialogTitle } from "@/components/ui/dialog";
import { ManageDialogContent } from "@/components/ui/manage-dialog";
import { acceptPrivate, checkPrivate } from "@/lib/data/private";

import { NotLooking } from "./not-looking";

/** How long after the last change what's pasted is checked. */
const CHECK_AFTER_MS = 250;

/** The networks an EVM key signs on, as its mark shows them; a Solana key's is Solana's. */
const EVM_MARKS: readonly NetworkKey[] = ["monad", "base", "ethereum"];

/**
 * For an owner who already has a wallet: its keys, into the wallet's private field, with Auni's
 * back turned while they paste. Only before the first take, while there is no wallet yet (core
 * offers the field only then); after it, Auni has made them one. What keys it takes is shown,
 * not said: the networks' marks under the title, and once a key is read, its network's marks in
 * the field, a tick, and the address it signs for under it.
 *
 *              (o)
 *        Bring your wallet
 *        (M) (B) (E) (S)
 *   [ (M)(B)(E)  ••••••••••••  ✓ (eye) ]
 *     0x8Ae2…8A08                  (i)
 *   (        Use this wallet          )
 */
export function BringWallet({
  field,
  open,
  onOpenChange,
}: {
  readonly field: PrivateFieldWire;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const [typing, setTyping] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Padded all round at every width: the manage sheet pads nothing of its own at sm+, so a
          bare pt or pb here would be lost there (the main action sat on the sheet's edge). */}
      <ManageDialogContent onOpenAutoFocus={focusDialogTitle} className="p-5 pt-6 sm:p-7">
        <NotLooking away={typing} size={56} className="mx-auto" />
        <DialogTitle className="mt-4 text-center text-ink">Bring your wallet</DialogTitle>
        <DialogDescription className="mt-3 flex justify-center">
          <span className="sr-only">A Monad, Base or Ethereum key, a Solana key, or both.</span>
          <NetworkMarks keys={[...EVM_MARKS, "solana"]} size={20} />
        </DialogDescription>
        <div
          className="mt-6"
          onFocusCapture={() => setTyping(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTyping(false);
          }}
        >
          <BringKeys field={field} onDone={() => onOpenChange(false)} />
        </div>
      </ManageDialogContent>
    </Dialog>
  );
}

/**
 * The wallet's private field: one place to paste, read as it lands, with the addresses the keys
 * sign for, then one button. A whole EVM key with no Solana one may add a Solana key on its own.
 * What's pasted lives here alone and goes only to core's `/private/:id`.
 */
function BringKeys({
  field,
  onDone,
}: {
  readonly field: PrivateFieldWire;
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
          signs ? (
            <NetworkMarks
              keys={[...(signs.evm ? EVM_MARKS : []), ...(signs.solana ? ["solana" as const] : [])]}
              size={20}
            />
          ) : undefined
        }
        onChange={(value) => {
          setKeys(value);
          setError(null);
        }}
        onEnter={() => void bring()}
      />
      {solanaToo && addingSolana ? (
        <SecretInput
          label="Your Solana key"
          value={solana}
          placeholder="Paste your Solana private key"
          disabled={bringing}
          onChange={(value) => {
            setSolana(value);
            setError(null);
          }}
          onEnter={() => void bring()}
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      ) : checked ? (
        // The wallet these keys are, quietly: the address each signs for, its notes a tap away.
        <div
          aria-live="polite"
          className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 px-4"
        >
          <span className="sr-only">Signs for</span>
          {signs && (signs.evm || signs.solana) ? (
            <>
              {signs.evm ? <Address value={signs.evm} short /> : null}
              {signs.solana ? <Address value={signs.solana} short /> : null}
            </>
          ) : (
            <span className="font-mono text-ui break-all text-ink">{checked.preview}</span>
          )}
          {solanaToo && !addingSolana ? (
            <Button variant="link" className="text-ui" onClick={() => setAddingSolana(true)}>
              Add a Solana key
            </Button>
          ) : null}
          {checked.notes.length > 0 ? (
            <Tip tip={checked.notes.join(" ")}>
              <button
                type="button"
                aria-label="Before you bring it"
                className="auni-touch-target ms-auto grid size-6 flex-none place-items-center rounded-full text-ink-3 hover:text-ink focus-ring"
              >
                <Info aria-hidden className="size-4" />
              </button>
            </Tip>
          ) : null}
        </div>
      ) : (
        <SecretNote says={field.goes} />
      )}
      <Button
        size="lg"
        className="w-full"
        disabled={!checked || bringing}
        aria-busy={bringing}
        onClick={() => void bring()}
      >
        {bringing ? "Saving wallet" : "Use this wallet"}
      </Button>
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
