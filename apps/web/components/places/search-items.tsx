"use client";

import { APP_LISTINGS, type ThreadId } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Hand } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDeferredValue, useMemo, type MouseEvent, type ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { AssetLogo } from "@/components/brand/marks";
import { useMoney } from "@/components/money/money-provider";
import { paneOf, searchSettings } from "@/components/settings/settings-search";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { appHref, chatHref } from "@/lib/app-links";
import { shortDate } from "@/lib/dates";
import { searchThreads } from "@/lib/data/threads";
import type { ThreadSearchResult } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";

import { RowMarks, TakeFigures, WaitingLine, WaitingMarks } from "./place-marks";
import { matchScore } from "./search-match";
import { useSearchActions } from "./search-pages";
import { chatAge } from "./sidebar-rows";
import { useRecentPlaces } from "./stored-state";
import { type ChatPlace, useMinute, usePlaces } from "./use-places";
import { waitingFace } from "./waiting-face";

/**
 * One result, in T3's palette row: a mark, its title (and a muted word beside it), a second line
 * when it has one (a chat's figure, a message's words), and what ends it: a time, a value, a key.
 */
export type SearchItem = {
  readonly key: string;
  readonly mark: ReactNode;
  readonly title: ReactNode;
  readonly aside?: ReactNode;
  readonly sub?: ReactNode;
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
  readonly label: string;
  readonly items: readonly SearchItem[];
}

const LIMIT = 5;

/** `text` with the first word that starts with what was typed in bold, as T3 marks a match. */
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
      <mark className="bg-transparent font-semibold text-foreground">{text.slice(at, end)}</mark>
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
 * Everything the palette offers, grouped as T3's. With nothing typed: Actions, then the places
 * opened last. Typed: Takes, Chats, Actions that answer to it, Apps, Settings, Holdings and
 * words In messages, in that order, each best match first, so Enter opens a chat before a page. Ask Auni is the panel's own, always last.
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
  const now = useMinute();

  return useMemo(() => {
    const chatItem = (place: ChatPlace): SearchItem => {
      const { thread, take } = place;
      return {
        key: thread.id,
        mark: (
          <WaitingMarks
            marks={thread.waiting ? waitingFace(thread.waiting).marks : []}
            holds={take?.holds ?? []}
            size={16}
          />
        ),
        title: highlight(thread.title, needle),
        sub: thread.waiting ? (
          <WaitingLine thread={thread} />
        ) : take ? (
          <TakeFigures take={take} />
        ) : undefined,
        end: place.waiting ? (
          <span className="flex text-waiting">
            <Hand aria-hidden className="size-3.5" />
            <span className="sr-only">Needs you</span>
          </span>
        ) : thread.archived ? (
          "Archived"
        ) : (
          chatAge(thread.updatedAt, now)
        ),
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
        { label: "Actions", items: actions.map(({ item }) => item) },
        { label: "Recent", items: shown.map(chatItem) },
      ].filter(({ items }) => items.length > 0);
    }

    const holdsNames = ({ take }: ChatPlace) => take?.holds.map(({ name }) => name) ?? [];
    const takes = [...places.pinned, ...places.takes].filter(({ take }) => take !== null);
    const chats = [...places.chats, ...places.archived].filter((place) => !takes.includes(place));

    const messages = said
      .filter((result) => result.source === "message" && result.snippet)
      .slice(0, 4)
      .map((result): SearchItem => ({
        key: `said:${result.thread.id}:${result.messageCreatedAt ?? ""}`,
        mark: <RowMarks holds={[]} size={16} />,
        title: result.thread.title,
        sub: (
          <span className="flex min-w-0 gap-1.5">
            <span className="flex-none font-medium text-secondary-label">
              {result.messageRole === "user" ? "You:" : "Auni:"}
            </span>
            <span className="truncate">{highlight(result.snippet ?? "", needle)}</span>
          </span>
        ),
        end: result.messageCreatedAt ? shortDate(result.messageCreatedAt) : undefined,
        href: chatHref(result.thread.id),
        thread: result.thread.id,
      }));

    return [
      {
        label: "Takes",
        items: best(
          takes.map((place) => ({
            item: chatItem(place),
            score: matchScore(needle, [place.thread.title, ...holdsNames(place)]),
          })),
        ),
      },
      {
        label: "Chats",
        items: best(
          chats.map((place) => ({
            item: chatItem(place),
            score: matchScore(needle, [place.thread.title, place.thread.waiting?.says ?? null]),
          })),
        ),
      },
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
              mark: <AppMark id={app.id} size={16} />,
              title: highlight(app.name, needle),
              aside: app.does,
              href: appHref(app.id),
            } satisfies SearchItem,
            score: matchScore(needle, [app.name, app.does]),
          })),
          { limit: 4, least: 2 },
        ),
      },
      {
        label: "Settings",
        items: searchSettings(needle)
          .slice(0, 4)
          .map((setting): SearchItem => {
            const Icon = paneOf(setting.section).icon;
            const pane = paneOf(setting.section).label;
            return {
              key: `setting:${setting.target}`,
              mark: <Icon aria-hidden />,
              title: highlight(setting.title, needle),
              aside: pane === setting.title ? undefined : pane,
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
              mark: <AssetLogo holding={holding} size={16} />,
              title: highlight(holding.name, needle),
              aside: holding.detail ?? undefined,
              end: formatUsdcBalance(BigInt(holding.value.baseUnits)),
              href: "/app",
            } satisfies SearchItem,
            score: matchScore(needle, [holding.name, holding.detail]),
          })),
          { limit: 4 },
        ),
      },
      { label: "In messages", items: messages },
    ].filter(({ items }) => items.length > 0);
  }, [actions, needle, now, openSettings, pathname, places, portfolio, recent, said]);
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
