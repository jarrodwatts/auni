"use client";

import { APP_LISTINGS, type ThreadId } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDeferredValue, useMemo, useState, type MouseEvent, type ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { AssetLogo } from "@/components/brand/marks";
import { useMoney } from "@/components/money/money-provider";
import { searchSettings } from "@/components/settings/settings-search";
import { useAppDialogs } from "@/components/app/app-dialogs";
import { appHref, chatHref } from "@/lib/app-links";
import { searchThreads } from "@/lib/data/threads";
import type { ThreadSearchResult } from "@/lib/data/views";

import { hasMarks, PlaceMarks } from "./place-marks";
import { matchScore } from "./search-match";
import { useSearchActions } from "./search-pages";
import { SettingMark } from "./search-setting-marks";
import { useRecentPlaces } from "./stored-state";
import { type ChatPlace, usePlaces } from "./use-places";
import { placeTitle, waitingTitle } from "./waiting-face";

/**
 * One result, as a palette row: a mark, its title (a second line rather than an ellipsis when it
 * must), the words around a match for words said, and, for an archived chat, that it is.
 */
export type SearchItem = {
  readonly key: string;
  readonly mark: ReactNode;
  readonly title: ReactNode;
  readonly sub?: ReactNode;
  readonly end?: ReactNode;
} & (
  | {
      readonly href: string;
      readonly thread?: ThreadId;
      readonly onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    }
  | {
      readonly run: () => void;
      /** It shows more of its group, in place: the palette stays open. */
      readonly unfolds?: true;
    }
);

export interface SearchGroup {
  readonly label: string;
  readonly items: readonly SearchItem[];
}

const LIMIT = 5;
/** How many of each group an empty search offers. */
const FIRST = 3;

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
 * The sentence of `snippet` that holds the first word starting with what was typed, from its
 * start: "…Tesla from your AI buildout take, your idle cash…". The row fades it out at its end.
 */
export function aroundMatch(snippet: string, needle: string): string {
  const text = snippet.trim().replace(/\s+/gu, " ");
  const escaped = needle.trim().replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  if (!escaped) return text;
  const at = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}`, "iu").exec(text)?.index;
  if (at === undefined) return text;
  const sentence = Math.max(text.lastIndexOf(". ", at), text.lastIndexOf("? ", at));
  if (sentence >= 0) return text.slice(sentence + 2);
  const word = text.lastIndexOf(" ", Math.max(0, at - 24));
  return word > 0 ? `…${text.slice(word + 1)}` : text;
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
 * Everything the palette offers, grouped. With nothing typed: what Needs you, then the chats
 * opened last, by name.
 * Typed: what Needs you, Takes, Chats, the places and actions that answer to it, Apps, Settings
 * and Holdings, in that order, each best match first, so Enter opens a chat before a page; words
 * said In messages only when nothing else answers. Ask Auni is the panel's own, always last.
 * A setting named exactly what was typed ("AI") stands alone, the narrower ones it also finds
 * ("Which AI goes first") folded under it, one press away, so a word as broad as "ai" never
 * lists more settings than chats (2026-12-02 shell council).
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
  // The words whose folded settings the owner opened: new words fold them again.
  const [unfolded, setUnfolded] = useState<string | null>(null);

  return useMemo(() => {
    // A chat by its name alone, typed or not: the palette finds and opens, and what a card
    // waits on or a take is worth is Needs you's, Chats' and Money's to show (figures on some
    // states and not others read as two rules, 2026-12-02 council).
    const chatItem = (place: ChatPlace): SearchItem => {
      const { thread } = place;
      return {
        key: thread.id,
        // A chat that holds nothing and asks nothing wears the Chats tab's glyph: among apps,
        // settings and actions every row says what it is.
        mark: hasMarks(place) ? (
          <PlaceMarks place={place} size={20} />
        ) : (
          <MessageCircle aria-hidden strokeWidth={1.75} />
        ),
        // By the name every list gives it: Needs you's for a waiting one, a take's short one.
        title: highlight(placeTitle(place), needle),
        end: needle && thread.archived ? "Archived" : undefined,
        href: chatHref(thread.id),
        thread: thread.id,
      };
    };

    if (!needle) {
      // What waits on the owner first, under its own name, then the chats opened last: each
      // chat once, and never the one already open.
      const here = (place: ChatPlace) => chatHref(place.thread.id) === pathname;
      const waiting = [...places.pinned, ...places.needsYou]
        .filter((place) => place.waiting && !here(place))
        .slice(0, FIRST);
      const chats = new Map(places.chats.map((place) => [chatHref(place.thread.id), place]));
      const visited = recent.flatMap((path) => {
        const place = chats.get(path);
        return place ? [place] : [];
      });
      const lately = [...visited, ...places.chats.filter((place) => !visited.includes(place))]
        .filter((place) => !place.waiting && !here(place))
        .slice(0, FIRST);
      return [
        { label: "Needs you", items: waiting.map(chatItem) },
        { label: "Recent", items: lately.map(chatItem) },
      ].filter(({ items }) => items.length > 0);
    }

    const holdsNames = ({ take }: ChatPlace) => take?.holds.map(({ name }) => name) ?? [];
    // What waits on the owner answers first, under its own name; then takes, then other chats.
    const waiting = [...places.pinned, ...places.needsYou].filter((place) => place.waiting);
    const takes = [...places.pinned, ...places.takes].filter(
      (place) => place.take !== null && !place.waiting,
    );
    const chats = [...places.chats, ...places.archived].filter(
      (place) => !takes.includes(place) && !waiting.includes(place),
    );

    const waitingItems = best(
      waiting.map((place) => ({
        item: chatItem(place),
        score: matchScore(needle, [
          place.thread.title,
          waitingTitle(place.thread),
          place.thread.waiting?.says ?? null,
          ...holdsNames(place),
        ]),
      })),
    );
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

    // Words said are the last resort: a chat is listed for them only when nothing else answered,
    // once, by its name and the words around the match (a word in them starts with what was
    // typed; core finds "ai" inside "waits" too).
    const messages = (found: number) =>
      found > 0
        ? []
        : said
            .filter(
              (result) =>
                result.source === "message" && matchScore(needle, [result.snippet ?? null]) >= 2,
            )
            .filter(
              (result, at, all) => all.findIndex((r) => r.thread.id === result.thread.id) === at,
            )
            .slice(0, 3)
            .map((result): SearchItem => ({
              key: `said:${result.thread.id}`,
              mark: <MessageCircle aria-hidden strokeWidth={1.75} />,
              title: result.thread.title,
              sub: highlight(aroundMatch(result.snippet ?? "", needle), needle),
              href: chatHref(result.thread.id),
              thread: result.thread.id,
            }));

    // Only a name a typed word starts: "ai" is no answer to "Daily brief". Each wears a glyph of
    // its own: two from one pane never look the same.
    const settingItems = (): readonly SearchItem[] => {
      const found = best(
        searchSettings(needle).map((setting) => ({
          item: setting,
          score: matchScore(needle, [setting.title, ...setting.words]),
        })),
        { limit: 3, least: 2 },
      );
      const items = found.map((setting): SearchItem => ({
        key: `setting:${setting.target}`,
        mark: <SettingMark setting={setting} />,
        title: highlight(setting.title, needle),
        run: () => openSettings(setting.section),
      }));
      const [first, ...narrower] = items;
      const exact = found[0] && matchScore(needle, [found[0].title]) === 5;
      if (!first || !exact || narrower.length === 0 || unfolded === needle) return items;
      return [
        first,
        {
          key: "settings:more",
          mark: <ChevronDown aria-hidden strokeWidth={1.75} />,
          title: <span className="text-ink-2">{narrower.length} more</span>,
          run: () => setUnfolded(needle),
          unfolds: true,
        },
      ];
    };

    const groups = [
      { label: "Needs you", items: waitingItems },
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
      { label: "Settings", items: settingItems() },
      {
        label: "Holdings",
        items: best(
          (portfolio?.holdings ?? []).map((holding) => ({
            item: {
              key: `holding:${holding.id}`,
              mark: <AssetLogo holding={holding} size={20} />,
              title: highlight(holding.name, needle),
              href: "/app",
            } satisfies SearchItem,
            score: matchScore(needle, [holding.name, holding.detail]),
          })),
          { limit: 3 },
        ),
      },
    ].filter(({ items }) => items.length > 0);
    const words = messages(groups.reduce((sum, { items }) => sum + items.length, 0));
    return words.length > 0 ? [...groups, { label: "In messages", items: words }] : groups;
  }, [actions, needle, openSettings, pathname, places, portfolio, recent, said, unfolded]);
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
