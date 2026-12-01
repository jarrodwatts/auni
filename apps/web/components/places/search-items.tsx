"use client";

import { APP_LISTINGS, type ThreadId } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDeferredValue, useMemo, type MouseEvent, type ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { AssetLogo } from "@/components/brand/marks";
import { useMoney } from "@/components/money/money-provider";
import { paneOf, searchSettings } from "@/components/settings/settings-search";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { appHref, chatHref } from "@/lib/app-links";
import { searchThreads } from "@/lib/data/threads";
import type { ThreadSearchResult } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";

import { PlaceMarks, WaitingFigure } from "./place-marks";
import { matchScore } from "./search-match";
import { useSearchActions } from "./search-pages";
import { useRecentPlaces } from "./stored-state";
import { type ChatPlace, usePlaces } from "./use-places";

/**
 * One result, as a palette row: a mark, its title (a second line rather than an ellipsis when it
 * must), and what ends it: a take's worth, what a card waits on, a value.
 */
export type SearchItem = {
  readonly key: string;
  readonly mark: ReactNode;
  readonly title: ReactNode;
  readonly end?: ReactNode;
} & (
  | {
      readonly href: string;
      readonly thread?: ThreadId;
      readonly onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    }
  | { readonly run: () => void }
);

export interface SearchGroup {
  /** Its label; none for the pills that lead an empty search. */
  readonly label: string;
  readonly items: readonly SearchItem[];
  /** Drawn as a row of pills rather than a list. */
  readonly pills?: boolean;
}

const LIMIT = 5;

/** `text` with the first word that starts with what was typed set in 600, the match marked. */
export function highlight(text: string, needle: string): ReactNode {
  if (!needle) return text;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const match = new RegExp(`(^|[^\\p{L}\\p{N}])(${escaped})`, "iu").exec(text);
  if (!match) return text;
  const at = match.index + (match[1]?.length ?? 0);
  const end = at + (match[2]?.length ?? 0);
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-semibold text-ink">{text.slice(at, end)}</mark>
      {text.slice(end)}
    </>
  );
}

/**
 * The best `limit` of what scored, best first. `least` 2 keeps only names a typed word starts
 * (matchScore), for groups whose other words would match by accident ("ai" in "chains").
 */
function best<T>(
  scored: readonly { readonly item: T; readonly score: number }[],
  { limit = LIMIT, least = 1 }: { readonly limit?: number; readonly least?: number } = {},
) {
  return scored
    .filter(({ score }) => score >= least)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item }) => item);
}

/**
 * Everything the palette offers, grouped. With nothing typed: three actions (a new take, money
 * in, money out), then the chats opened last. Typed: Takes, Chats, the places and actions that
 * answer to it, Apps, Settings, Holdings and words In messages, in that order, each best match
 * first, so Enter opens a chat before a page. Ask Auni is the panel's own, always last.
 */
export function useSearchGroups(query: string, withdraw: () => void): readonly SearchGroup[] {
  const needle = query.trim();
  const places = usePlaces();
  const actions = useSearchActions(withdraw);
  const said = useWordsSaid(needle);
  const { portfolio } = useMoney();
  const { openSettings } = useAppDialogs();
  const recent = useRecentPlaces();
  const pathname = usePathname();

  return useMemo(() => {
    const chatItem = (place: ChatPlace): SearchItem => {
      const { thread, take } = place;
      return {
        key: thread.id,
        mark: <PlaceMarks place={place} size={20} slot />,
        title: highlight(thread.title, needle),
        end: place.waiting ? (
          <WaitingFigure thread={thread} className="tabular-nums" />
        ) : take ? (
          formatUsdcBalance(take.value)
        ) : thread.archived ? (
          "Archived"
        ) : undefined,
        href: chatHref(thread.id),
        thread: thread.id,
      };
    };

    if (!needle) {
      const chats = new Map(places.chats.map((place) => [chatHref(place.thread.id), place]));
      const visited = recent.flatMap((path) => {
        const place = path === pathname ? undefined : chats.get(path);
        return place ? [place] : [];
      });
      const shown = [...visited, ...places.chats.filter((place) => !visited.includes(place))]
        .filter((place) => chatHref(place.thread.id) !== pathname)
        .slice(0, LIMIT);
      return [
        {
          label: "",
          pills: true,
          items: actions.filter(({ quick }) => quick).map(({ item }) => item),
        },
        { label: "Recent", items: shown.map(chatItem) },
      ].filter(({ items }) => items.length > 0);
    }

    const holdsNames = ({ take }: ChatPlace) => take?.holds.map(({ name }) => name) ?? [];
    const takes = [...places.pinned, ...places.takes].filter(({ take }) => take !== null);
    const chats = [...places.chats, ...places.archived].filter((place) => !takes.includes(place));

    const takeItems = best(
      takes.map((place) => ({
        item: chatItem(place),
        score: matchScore(needle, [place.thread.title, ...holdsNames(place)]),
      })),
    );
    const chatItems = best(
      chats.map((place) => ({
        item: chatItem(place),
        score: matchScore(needle, [place.thread.title, place.thread.waiting?.says ?? null]),
      })),
    );

    // A chat whose words answer, by its name, once: a word said in it starts with what was typed
    // (core finds "ai" inside "waits" too), and it isn't listed above already.
    const listed = new Set([...takeItems, ...chatItems].map(({ key }) => key));
    const messages = said
      .filter(
        (result) =>
          result.source === "message" &&
          !listed.has(result.thread.id) &&
          matchScore(needle, [result.snippet ?? null]) >= 2,
      )
      .filter((result, at, all) => all.findIndex((r) => r.thread.id === result.thread.id) === at)
      .slice(0, 3)
      .map((result): SearchItem => ({
        key: `said:${result.thread.id}`,
        mark: <MessageCircle aria-hidden />,
        title: result.thread.title,
        href: chatHref(result.thread.id),
        thread: result.thread.id,
      }));

    return [
      { label: "Takes", items: takeItems },
      { label: "Chats", items: chatItems },
      {
        label: "Actions",
        items: best(
          actions.map(({ item, names }) => ({
            item: { ...item, title: highlight(String(item.title), needle) },
            score: matchScore(needle, [String(item.title), ...names]),
          })),
          { limit: 3, least: 2 },
        ),
      },
      {
        label: "Apps",
        items: best(
          APP_LISTINGS.map((app) => ({
            item: {
              key: `app:${app.id}`,
              mark: <AppMark id={app.id} size={20} />,
              title: highlight(app.name, needle),
              href: appHref(app.id),
            } satisfies SearchItem,
            score: matchScore(needle, [app.name, app.does]),
          })),
          { limit: 3, least: 2 },
        ),
      },
      {
        label: "Settings",
        // Only a name a typed word starts: "ai" is no answer to "Daily brief".
        items: searchSettings(needle)
          .filter(({ title, words }) => matchScore(needle, [title, ...words]) >= 2)
          .slice(0, 3)
          .map((setting): SearchItem => {
            const Icon = paneOf(setting.section).icon;
            return {
              key: `setting:${setting.target}`,
              mark: <Icon aria-hidden />,
              title: highlight(setting.title, needle),
              run: () => openSettings(setting.section),
            };
          }),
      },
      {
        label: "Holdings",
        items: best(
          (portfolio?.holdings ?? []).map((holding) => ({
            item: {
              key: `holding:${holding.id}`,
              mark: <AssetLogo holding={holding} size={20} />,
              title: highlight(holding.name, needle),
              end: formatUsdcBalance(BigInt(holding.value.baseUnits)),
              href: "/app",
            } satisfies SearchItem,
            score: matchScore(needle, [holding.name, holding.detail]),
          })),
          { limit: 3 },
        ),
      },
      { label: "In messages", items: messages },
    ].filter(({ items }) => items.length > 0);
  }, [actions, needle, openSettings, pathname, places, portfolio, recent, said]);
}

function useWordsSaid(query: string): readonly ThreadSearchResult[] {
  const needle = useDeferredValue(query);
  const search = useQuery({
    queryKey: ["thread-search", needle],
    queryFn: ({ signal }) => searchThreads(needle, signal),
    enabled: needle.length >= 2,
    staleTime: 30_000,
  });
  return search.data ?? EMPTY;
}

const EMPTY: readonly ThreadSearchResult[] = [];
