"use client";

import type { ThreadId } from "@auni/shared";
import { useMemo } from "react";

import { takeNames } from "@/components/portfolio/money-groups";
import { useTakes } from "@/components/portfolio/use-portfolio";
import type { Holding } from "@/lib/data/views";

/** What a take holds now, how that moved over the last day, and the marks of what it holds. */
export interface TakeValue {
  /** USDC base units. */
  readonly value: bigint;
  /** Signed USDC base units over the last 24 hours; null when a holding's history wasn't readable. */
  readonly change: bigint | null;
  /** Its holdings, largest first, as their logos and names: a row's mark, a search's words. */
  readonly holds: readonly Pick<Holding, "id" | "name" | "logoUrl">[];
}

/**
 * A thread's holdings as one take: their value summed, and their day's change summed only when
 * every holding's is known, as a part of it would understate the move. Null when it holds nothing.
 */
export function takeValue(holdings: readonly Holding[]): TakeValue | null {
  let value = 0n;
  let change: bigint | null = 0n;
  for (const holding of holdings) {
    value += BigInt(holding.value.baseUnits);
    change =
      change === null || holding.todayChangeBaseUnits === null
        ? null
        : change + BigInt(holding.todayChangeBaseUnits);
  }
  if (holdings.length === 0) return null;
  const holds = holdings
    .toSorted((a, b) => Number(BigInt(b.value.baseUnits) - BigInt(a.value.baseUnits)))
    .map(({ id, name, logoUrl }) => ({ id, name, logoUrl }));
  return { value, change, holds };
}

/** A take as its chat's row wears it: its worth and day, and the name Money gives it. */
export interface NamedTake extends TakeValue {
  /**
   * What it is called in a list, as Money calls it (`takeNames`): the shorter of its title and,
   * for a take of one thing, that thing's name ("BTC 3x long" for "I want to go long bitcoin").
   */
  readonly name: string;
}

/**
 * Each take's worth, its day and its name, by thread, from core's `GET /takes`: Money's one rule
 * for what a take is, a chat whose own fills still hold something, savings among them, and for
 * what it's called, so the sidebar and Money name a take alike. Undefined until it is first read;
 * empty when that read failed, so every chat still has a place.
 */
export function useTakeValues(): ReadonlyMap<ThreadId, NamedTake> | undefined {
  const { data, isError } = useTakes();
  return useMemo(() => {
    if (!data) return isError ? new Map() : undefined;
    const names = takeNames(data.takes);
    return new Map(
      data.takes.map((take) => {
        const held = takeValue(take.holdings);
        return [
          take.threadId,
          {
            value: take.value,
            change: held?.change ?? null,
            holds: held?.holds ?? [],
            name: names.get(take.threadId)?.name ?? take.title,
          },
        ];
      }),
    );
  }, [data, isError]);
}
