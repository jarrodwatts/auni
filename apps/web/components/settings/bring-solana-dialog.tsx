"use client";

import { NETWORKS } from "@auni/shared";

import { PairAgain } from "@/components/auth/pair-again";
import { MoneySheet, MoneySheetBody } from "@/components/money/money-sheet";
import { SheetBar } from "@/components/ui/dialog";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { PrivateInput } from "@/components/private-input/private-input";
import { usePrivateField } from "@/components/private-input/use-private-field";
import { Button } from "@/components/ui/button";

/**
 * Brings a Solana key the owner already holds in beside the wallet's EVM key, through its private
 * field (`field`), in a money sheet as the wallet's keys are: Solana's mark over the field. Core
 * takes it only from a browser that proves the owner is there, which it says before anything is
 * pasted, then shows the address the key signs for before adding it.
 */
export function BringSolanaDialog({
  field,
  open,
  onOpenChange,
  onDone,
}: {
  readonly field: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onDone: () => void;
}) {
  return (
    <MoneySheet held open={open} onOpenChange={onOpenChange}>
      <SheetBar title="Add a Solana key" />
      <MoneySheetBody className="pt-5">
        <NetworkMark
          network={{ key: "solana", logo: NETWORKS.solana.logo }}
          size={48}
          className="mx-auto"
        />
        <Bring field={field} onCancel={() => onOpenChange(false)} onDone={onDone} />
      </MoneySheetBody>
    </MoneySheet>
  );
}

/** The sheet's inside, read afresh each time it opens, so nothing typed carries over. */
function Bring({
  field,
  onCancel,
  onDone,
}: {
  readonly field: string;
  readonly onCancel: () => void;
  readonly onDone: () => void;
}) {
  const loaded = usePrivateField(field);
  if (loaded.kind === "ready")
    return (
      <PrivateInput
        named
        field={loaded.field}
        words={{ check: "Check key", preview: "This key signs for", confirm: "Add to wallet" }}
        secondary={{ label: "Cancel", onClick: onCancel }}
        onDone={onDone}
      />
    );
  if (loaded.kind === "loading") return <div aria-hidden className="h-[124px]" />;
  return (
    <div className="flex flex-col gap-3">
      {loaded.kind === "pair_again" ? (
        <PairAgain then="Then paste your key here." />
      ) : (
        <p className="text-center text-body text-ink-2 sm:text-ui">
          {loaded.kind === "gone"
            ? "This wallet can't take a Solana key now."
            : "That didn't reach Auni. Try again."}
        </p>
      )}
      <Button size="lg" variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}
