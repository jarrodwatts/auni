"use client";

import { NETWORKS, type OtherTokensWire } from "@auni/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, LoaderCircle } from "lucide-react";

import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import { shortAddress } from "@/components/ui/address";
import { NetworkMark } from "@/components/money/portal/network-mark";
import {
  auniDialogCardClass,
  auniDialogDescriptionClass,
  auniDialogTitleClass,
} from "@/components/ui/auni-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { addToken, getOtherTokens } from "@/lib/data/portfolio";
import { cn } from "@/lib/utils";

import { otherTokenLine } from "./other-tokens-text";

type OtherToken = OtherTokensWire["tokens"][number];

/** Their mark among the holdings: a token with no name of its own to show. */
export function OtherTokensMark({ size }: { readonly size: number }) {
  return (
    <span
      aria-hidden
      className="flex flex-none items-center justify-center rounded-full bg-ink/[0.06] text-ink-2"
      style={{ width: size, height: size }}
    >
      <Coins className="size-[45%]" strokeWidth={2} />
    </span>
  );
}

/**
 * Tokens sent to their wallets that Auni neither recognises nor was told are
 * theirs. Anyone can send one, named and priced to look like money, so each
 * shows by its address alone, with what they hold and what a price feed says
 * that's worth, read only while this is open. Add makes one theirs.
 */
export function OtherTokensDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(auniDialogCardClass, "max-h-[calc(100dvh-2rem)] overflow-y-auto")}
        onOpenAutoFocus={focusDialogTitle}
      >
        <DialogHeader className="gap-0">
          <DialogTitle className={auniDialogTitleClass}>Other tokens</DialogTitle>
          <DialogDescription className={auniDialogDescriptionClass}>
            Anyone can send a token to any wallet, so these aren&apos;t counted in your total. Add
            one you know is yours.
          </DialogDescription>
        </DialogHeader>
        {/* Read only while open: what they hold of each costs a read of its chain. */}
        {open ? <TokenList /> : null}
      </DialogContent>
    </Dialog>
  );
}

function TokenList() {
  const tokens = useQuery({
    queryKey: ["other-tokens"],
    queryFn: ({ signal }) => getOtherTokens(signal),
  });
  if (tokens.isPending)
    return (
      <div className="mt-5 grid gap-2">
        <Skeleton className="h-14 rounded-stage" />
        <Skeleton className="h-14 rounded-stage" />
      </div>
    );
  if (!tokens.data)
    return (
      <p role="alert" className="mt-5 text-ui text-danger">
        Couldn&apos;t load other tokens. Your wallet is untouched. Try again in a moment.
      </p>
    );
  if (tokens.data.length === 0)
    return <p className="mt-5 text-ui text-ink-2">No other tokens found.</p>;
  return (
    <ul className="mt-5 divide-y divide-hairline overflow-hidden rounded-stage bg-wash">
      {tokens.data.map((token) => (
        <TokenRow key={`${token.network}:${token.address}`} token={token} />
      ))}
    </ul>
  );
}

function TokenRow({ token }: { readonly token: OtherToken }) {
  const queryClient = useQueryClient();
  const refresh = useRefreshMoney();
  const add = useMutation({
    mutationFn: () => addToken(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["other-tokens"] });
      refresh();
    },
  });
  const network = NETWORKS[token.network];
  return (
    <li className="flex items-center gap-3 px-3.5 py-2.5 sm:px-4">
      <NetworkMark network={network} size={28} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-ui text-ink" title={token.address}>
          {shortAddress(token.address)}
        </p>
        <p className="truncate text-caption text-ink-2">{otherTokenLine(token, network.name)}</p>
      </div>
      <Button variant="secondary" size="sm" disabled={add.isPending} onClick={() => add.mutate()}>
        {add.isPending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
        {add.isPending ? "Adding" : add.isError ? "Try again" : "Add"}
      </Button>
    </li>
  );
}
