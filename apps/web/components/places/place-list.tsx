// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/Sidebar.tsx
// and sidebar/SidebarListMarkers.tsx, commit 50a1a636): the list's order, shelves and slim rows.
// MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import { useThreads } from "@/components/app/use-threads";
import { Button } from "@/components/ui/button";
import { PlaceRowsSkeleton } from "@/components/ui/skeleton";
import { chatHref, NEEDS_YOU_HREF } from "@/lib/app-links";
import { cn } from "@/lib/utils";

import { ChatRow } from "./chat-row";
import { PlaceLink } from "./open-place";
import { useBrainLogo } from "./place-marks";
import { matchScore } from "./search-match";
import { chatAge, SectionHeader, useSection } from "./sidebar-rows";
import { type ChatPlace, usePlaceRoute, usePlaces, useMinute } from "./use-places";

/** Chats shown before "Show more"; one that is open always shows. */
const RECENT_CHATS = 10;

/** What a chat answers to in the list's own search: its title, what it holds, what it asks. */
function placeNames({ thread, take }: ChatPlace): readonly (string | null)[] {
  return [thread.title, thread.waiting?.says ?? null, ...(take?.holds.map(({ name }) => name) ?? [])];
}

/**
 * Every chat, in the one place it belongs, as T3 Code's sidebar lists threads: pinned on top,
 * then Needs you while a card or a question waits (its count amber), Takes while it holds
 * something, Chats for the rest, and the archived on a folded shelf at the foot. `page` is a
 * phone's Chats, where the Needs you tab holds what waits, so one row leads there instead.
 * While `query` has words the list is what answers them instead, as T3's sidebar search is.
 */
export function PlaceList({
  page = false,
  query = "",
}: {
  readonly page?: boolean;
  readonly query?: string;
}) {
  const route = usePlaceRoute();
  const { failed, loaded, refreshThreads } = useThreads();
  const places = usePlaces();
  const now = useMinute();
  const brainLogo = useBrainLogo();
  const [takesOpen, setTakesOpen] = useSection("takes");
  const [chatsOpen, setChatsOpen] = useSection("chats");
  const [archivedOpen, setArchivedOpen] = useSection("archived", false);
  const [allChats, setAllChats] = useState(false);

  const isOpen = ({ thread }: Pick<ChatPlace, "thread">) =>
    route.kind === "chat" && route.id === thread.id;
  const row = (place: ChatPlace, inNeeds = false) => (
    <ChatRow
      key={place.thread.id}
      place={place}
      active={isOpen(place)}
      now={now}
      brainLogo={brainLogo(place.thread.modelSelection)}
      inNeeds={inNeeds}
    />
  );

  const nothing =
    places.chats.length === 0 && places.archived.length === 0 && places.pinned.length === 0;

  // The first read of the chats: their rows' shapes, not "No chats yet" (nor, to a search,
  // "No chats found"). A first read that failed says so, with the way on, rather than loading
  // for good.
  if (nothing && !loaded)
    return failed ? (
      <p
        role="alert"
        className="flex flex-col items-center gap-2 px-2 py-6 text-center text-caption text-muted-foreground"
      >
        Couldn&apos;t load your chats
        <Button size="sm" variant="secondary" onClick={() => void refreshThreads()}>
          Try again
        </Button>
      </p>
    ) : (
      <PlaceRowsSkeleton />
    );

  const needle = query.trim();
  if (needle) {
    const found = [...places.chats, ...places.archived]
      .map((place) => ({ place, score: matchScore(needle, placeNames(place)) }))
      .filter(({ score }) => score > 0)
      .toSorted((a, b) => b.score - a.score)
      .map(({ place }) => place);
    return (
      <ul aria-label="Chats found" className="flex flex-col gap-px">
        {found.length > 0 ? (
          found.map((place) => row(place))
        ) : (
          <li className="list-none px-2 py-6 text-center text-caption text-muted-foreground">
            No chats found
          </li>
        )}
      </ul>
    );
  }

  const shownChats = allChats
    ? places.others
    : places.others.filter((place, at) => at < RECENT_CHATS || isOpen(place));
  const hiddenChats = places.others.length - shownChats.length;

  return (
    <ul className="flex min-h-full flex-col gap-px">
      {nothing ? (
        <li className="list-none px-2 py-6 text-center text-caption text-muted-foreground">
          No chats yet
        </li>
      ) : null}
      {places.pinned.map((place) => row(place))}

      {places.needsYou.length > 0 ? (
        page ? (
          <li className="mx-0.5 list-none">
            <PlaceLink
              href={NEEDS_YOU_HREF}
              className="flex h-10 items-center gap-2 rounded-compact px-2 text-ui font-medium text-sidebar-foreground hover:bg-row-hover focus-ring-inset"
            >
              Needs you
              <span className="ml-auto font-medium text-waiting tabular-nums">
                {places.waitingCount}
              </span>
              <ChevronRight aria-hidden className="size-4 text-icon" />
            </PlaceLink>
          </li>
        ) : (
          <>
            <SectionHeader label="Needs you" count={places.waitingCount} emphasis />
            {places.needsYou.map((place) => row(place, true))}
          </>
        )
      ) : null}

      {places.takes.length > 0 ? (
        <>
          <SectionHeader
            label="Takes"
            count={places.takes.length}
            open={takesOpen}
            onToggle={() => setTakesOpen(!takesOpen)}
          />
          {takesOpen ? places.takes.map((place) => row(place)) : null}
        </>
      ) : null}

      {places.others.length > 0 ? (
        <>
          <SectionHeader
            label="Chats"
            count={places.others.length}
            open={chatsOpen}
            onToggle={() => setChatsOpen(!chatsOpen)}
          />
          {chatsOpen ? shownChats.map((place) => row(place)) : null}
          {chatsOpen && (allChats ? places.others.length > RECENT_CHATS : hiddenChats > 0) ? (
            <li className="list-none">
              <button type="button" onClick={() => setAllChats(!allChats)} className={SLIM_ROW}>
                <ChevronDown
                  aria-hidden
                  className={cn("size-4 text-icon", allChats && "rotate-180")}
                />
                {allChats ? "Show less" : `Show ${hiddenChats} more`}
              </button>
            </li>
          ) : null}
        </>
      ) : null}

      {places.archived.length > 0 ? (
        <>
          <SectionHeader
            label="Archived"
            count={places.archived.length}
            open={archivedOpen}
            onToggle={() => setArchivedOpen(!archivedOpen)}
            className="mt-auto pt-2"
          />
          {archivedOpen
            ? places.archived.map(({ thread }) => (
                <li key={thread.id} className="list-none">
                  <PlaceLink
                    href={chatHref(thread.id)}
                    thread={thread.id}
                    aria-current={isOpen({ thread }) ? "page" : undefined}
                    className={cn(SLIM_ROW, "aria-[current=page]:bg-row-active")}
                  >
                    <span className="min-w-0 flex-1 truncate">{thread.title}</span>
                    <span className="flex-none text-caption text-secondary-label tabular-nums">
                      {chatAge(thread.updatedAt, now)}
                    </span>
                  </PlaceLink>
                </li>
              ))
            : null}
        </>
      ) : null}
    </ul>
  );
}

/** T3's slim row: an archived chat, or "Show N more". */
const SLIM_ROW =
  "flex h-9 w-full items-center gap-2.5 rounded-compact px-2.5 text-left text-ui text-sidebar-muted-foreground hover:bg-row-hover hover:text-sidebar-foreground focus-ring-inset max-md:h-11 max-md:text-touch";
