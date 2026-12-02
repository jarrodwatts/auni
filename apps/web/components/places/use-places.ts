"use client";

import { threadIdSchema, type ThreadId } from "@auni/shared";
import { useParams, usePathname } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";

import { useThreads } from "@/components/app/use-threads";
import { APPS_HREF, CHATS_HREF, NEEDS_YOU_HREF } from "@/lib/app-links";
import type { Thread } from "@/lib/data/views";

import { attentionOf } from "./attention";
import { useTakeValues, type NamedTake } from "./use-takes";

/**
 * Where the person is: Money, Activity, Apps, Needs you, Chats, a new take, a thread, or an
 * address that names no page, where nothing in the shell is the current place.
 */
export type PlaceRoute =
  | { readonly kind: "portfolio" }
  | { readonly kind: "activity" }
  | { readonly kind: "apps" }
  | { readonly kind: "needs-you" }
  | { readonly kind: "chats" }
  | { readonly kind: "new" }
  | { readonly kind: "chat"; readonly id: ThreadId }
  | { readonly kind: "missing" };

const PATHS: Readonly<Record<string, PlaceRoute>> = {
  "/app": { kind: "portfolio" },
  "/app/activity": { kind: "activity" },
  [APPS_HREF]: { kind: "apps" },
  [NEEDS_YOU_HREF]: { kind: "needs-you" },
  [CHATS_HREF]: { kind: "chats" },
  "/app/new": { kind: "new" },
};

export function usePlaceRoute(): PlaceRoute {
  const pathname = usePathname();
  const params = useParams<{ thread?: string }>();
  return placeRoute(pathname, params.thread);
}

/** The place an address names: a chat by its thread, else one of the shell's own pages. */
export function placeRoute(pathname: string, thread: string | undefined): PlaceRoute {
  const chat = threadIdSchema.safeParse(thread);
  if (chat.success) return { kind: "chat", id: chat.data };
  return PATHS[pathname] ?? { kind: "missing" };
}

/** One thread as the sidebar, Money, and search display it. */
export interface ChatPlace {
  readonly thread: Thread;
  /** A card or a question in it waits on the person. */
  readonly waiting: boolean;
  /** A take's worth, its day and its name; null for a chat that holds nothing, a closed take among them. */
  readonly take: NamedTake | null;
  /**
   * Listed in its own place only because it is the chat open now, while it waits (Needs you
   * holds it): drawn as that place draws its chats, by what it holds, Auni at its end saying it
   * waits.
   */
  readonly open?: boolean;
}

const MINUTE_MS = 60_000;

function subscribeToMinutes(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, MINUTE_MS);
  return () => window.clearInterval(timer);
}

function readMinute(): number {
  return Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;
}

/** The time to the minute, for anything that reads "how long ago". */
export function useMinute(): number {
  return useSyncExternalStore(subscribeToMinutes, readMinute, readMinute);
}

const newestFirst = (a: Thread, b: Thread) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
const newestPinned = (a: Thread, b: Thread) =>
  Date.parse(b.pinnedAt ?? "0") - Date.parse(a.pinnedAt ?? "0");

/**
 * Every thread, sorted into the places it shows: each once, in the first that fits.
 * - pinned: the owner put it at the top, newest pinned first, whatever it holds or asks
 * - needsYou: a card or a question waits on the person, newest first
 * - takes: `GET /takes` lists it (see useTakeValues), newest first, so a row never moves as
 *   prices tick
 * - others: every other chat, a closed take among them as Money drops it, newest first
 * - archived: put away, with nothing waiting (search finds them)
 * Until the takes are read, a chat that has moved money waits out of both lists rather than show
 * in one and jump to the other; one that never moved money is a chat already.
 * The chat that is `open` is in its own list too while it waits, so the list always shows where
 * the owner is: Needs you still counts and holds it.
 * `chats` is every listed thread, newest first; `waitingCount` counts what waits, pinned or not.
 */
export function placesOf(
  threads: readonly Thread[],
  takes: ReadonlyMap<ThreadId, NamedTake> | undefined,
  open: ThreadId | null = null,
) {
  const toPlace = (thread: Thread): ChatPlace => ({
    thread,
    waiting: attentionOf(thread) === "waiting",
    take: takes?.get(thread.id) ?? null,
  });
  const opened = (place: ChatPlace): ChatPlace =>
    place.waiting ? { ...place, open: true } : place;
  const all = threads.toSorted(newestFirst).map(toPlace);
  const listed = all.filter(({ thread, waiting }) => !thread.archived || waiting);
  const unpinned = listed.filter(({ thread }) => !thread.pinned);
  const placed = unpinned.filter(
    ({ thread, waiting }) =>
      (!waiting || thread.id === open) && (takes !== undefined || thread.moveCount === 0),
  );
  return {
    chats: listed,
    pinned: listed
      .filter(({ thread }) => thread.pinned)
      .toSorted((a, b) => newestPinned(a.thread, b.thread)),
    needsYou: unpinned.filter(({ waiting }) => waiting),
    takes: placed.filter(({ take }) => take !== null).map(opened),
    others: placed.filter(({ take }) => take === null).map(opened),
    archived: all.filter((place) => !listed.includes(place)),
    waitingCount: listed.filter(({ waiting }) => waiting).length,
  };
}

/**
 * Every thread, sorted into its place, as the sidebar, Money, and search show them; `open`, the
 * chat open now, in its own list too while it waits (placesOf).
 */
export function usePlaces(open: ThreadId | null = null) {
  const { threads } = useThreads();
  const takes = useTakeValues();
  return useMemo(() => placesOf(threads, takes, open), [threads, takes, open]);
}
