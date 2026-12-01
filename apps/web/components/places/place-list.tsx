"use client";

import { useState, type ReactNode } from "react";

import { useThreads } from "@/components/app/use-threads";
import { Auni } from "@/components/brand/auni";
import { Button } from "@/components/ui/button";
import { PlaceRowsSkeleton } from "@/components/ui/skeleton";
import { chatHref, NEEDS_YOU_HREF } from "@/lib/app-links";
import { cn } from "@/lib/utils";

import { ChatRow } from "./chat-row";
import { PlaceLink } from "./open-place";
import { hasMarks, markCount } from "./place-marks";
import { matchScore } from "./search-match";
import { NavRow, SectionHeader, SIDE_ROW_CLASS_NAME, useSection } from "./sidebar-rows";
import { type ChatPlace, usePlaceRoute, usePlaces } from "./use-places";

/** Chats shown before "Show more"; one that is open always shows. */
const RECENT_CHATS = 10;

/** What a chat answers to in the list's own search: its title, what it holds, what it asks. */
function placeNames({ thread, take }: ChatPlace): readonly (string | null)[] {
  return [
    thread.title,
    thread.waiting?.says ?? null,
    ...(take?.holds.map(({ name }) => name) ?? []),
  ];
}

/**
 * Every chat, in the one place it belongs: Takes while it holds something, Chats for the rest
 * (a pinned one leading its group), and the archived on a folded shelf at the foot. What waits on the owner is on
 * Needs you, not here: in the sidebar one row leading there, Auni asking and how many; on a
 * phone, the tab bar's. In the sidebar each group is a label over its lines; `page` is a phone's
 * Chats, each group a wash stage of rows. While `query` has words the list is what answers them
 * instead, waiting chats among them.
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
  const [takesOpen, setTakesOpen] = useSection("takes");
  const [chatsOpen, setChatsOpen] = useSection("chats");
  const [archivedOpen, setArchivedOpen] = useSection("archived", false);
  const [allChats, setAllChats] = useState(false);

  const isOpen = ({ thread }: Pick<ChatPlace, "thread">) =>
    route.kind === "chat" && route.id === thread.id;
  const rows = (list: readonly ChatPlace[]) => {
    // The sidebar is one list: every title after a mark lines up. A phone's group is a stage of
    // its own, whose titles line up with each other.
    const slot = page ? list.some((place) => markCount(place) > 1) : list.some(hasMarks);
    return list.map((place) => (
      <ChatRow
        key={place.thread.id}
        place={place}
        active={isOpen(place)}
        variant={page ? "page" : "side"}
        slot={slot}
      />
    ));
  };

  const nothing =
    places.chats.length === 0 && places.archived.length === 0 && places.pinned.length === 0;

  // The first read of the chats: their rows' shapes, not "No chats yet" (nor, to a search,
  // "No chats found"). A first read that failed says so, with the way on, rather than loading
  // for good.
  if (nothing && !loaded)
    return failed ? (
      <p
        role="alert"
        className="flex flex-col items-center gap-3 px-3 py-8 text-center text-ui text-ink-2"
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
    return found.length > 0 ? (
      <Stage page={page} label="Chats found">
        {rows(found)}
      </Stage>
    ) : (
      <p className="px-4 py-10 text-center text-body text-ink-2 md:text-ui">No chats found</p>
    );
  }

  // A pinned chat leads its own group: a take's, or the other chats'.
  const takes = [...places.pinned.filter(({ take }) => take), ...places.takes];
  const others = [...places.pinned.filter(({ take }) => !take), ...places.others];
  const shownChats = allChats
    ? others
    : others.filter((place, at) => at < RECENT_CHATS || isOpen(place));
  const hiddenChats = others.length - shownChats.length;

  return (
    <div className={cn("flex min-h-full flex-col", page ? "gap-6 pt-2" : "gap-6")}>
      {nothing ? (
        <p className="px-4 py-10 text-center text-body text-ink-2 md:text-ui">No chats yet</p>
      ) : null}

      {!page && places.waitingCount > 0 ? (
        <ul aria-label="Needs you">
          <li className="list-none">
            <NavRow
              href={NEEDS_YOU_HREF}
              active={route.kind === "needs-you"}
              icon={<Auni state="needs-you" size={16} />}
              title="Needs you"
              end={<span className="font-medium text-ink">{places.waitingCount}</span>}
              className="text-ink"
            />
          </li>
        </ul>
      ) : null}

      {takes.length > 0 ? (
        <Section
          page={page}
          label="Takes"
          open={takesOpen}
          onToggle={() => setTakesOpen(!takesOpen)}
        >
          {takesOpen ? rows(takes) : null}
        </Section>
      ) : null}

      {others.length > 0 ? (
        <Section
          page={page}
          // Under a page called Chats, the rest are its other chats.
          label={page && takes.length > 0 ? "Other chats" : "Chats"}
          open={chatsOpen}
          onToggle={() => setChatsOpen(!chatsOpen)}
        >
          {chatsOpen ? rows(shownChats) : null}
          {chatsOpen && (allChats ? others.length > RECENT_CHATS : hiddenChats > 0) ? (
            <li className="list-none">
              <button
                type="button"
                onClick={() => setAllChats(!allChats)}
                className={page ? PAGE_QUIET_ROW : SIDE_ROW_CLASS_NAME}
              >
                {allChats ? "Show less" : `${hiddenChats} more`}
              </button>
            </li>
          ) : null}
        </Section>
      ) : null}

      {places.archived.length > 0 ? (
        <Section
          page={page}
          label="Archived"
          open={archivedOpen}
          onToggle={() => setArchivedOpen(!archivedOpen)}
          className={page ? undefined : "-mt-3"}
        >
          {archivedOpen
            ? places.archived.map(({ thread }) => (
                <li key={thread.id} className="list-none">
                  <PlaceLink
                    href={chatHref(thread.id)}
                    thread={thread.id}
                    aria-current={isOpen({ thread }) ? "page" : undefined}
                    className={page ? PAGE_QUIET_ROW : SIDE_ROW_CLASS_NAME}
                  >
                    <span
                      className={cn(
                        "min-w-0 flex-1",
                        "line-clamp-2",
                      )}
                    >
                      {thread.title}
                    </span>
                  </PlaceLink>
                </li>
              ))
            : null}
        </Section>
      ) : null}
    </div>
  );
}

/** A quiet row of a phone's stage: an archived chat, or "3 more". */
const PAGE_QUIET_ROW =
  "flex min-h-14 w-full items-center px-4 py-2.5 text-left text-body text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover focus-ring-inset";

/**
 * A group of the list: in the sidebar its label over its lines, on a phone its label 16px in over
 * a wash stage of rows. A group folded shut shows its label alone.
 */
function Section({
  page,
  label,
  open,
  onToggle,
  className,
  children,
}: {
  readonly page: boolean;
  readonly label: string;
  readonly open?: boolean;
  readonly onToggle?: () => void;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const header = (
    <SectionHeader
      label={label}
      page={page}
      {...(onToggle ? { open: open ?? true, onToggle } : {})}
    />
  );
  if (!page)
    return (
      <ul aria-label={label} className={cn("flex flex-col gap-px", className)}>
        {header}
        {children}
      </ul>
    );
  return (
    <section aria-label={label} className={cn("flex flex-col gap-2", className)}>
      <ul>{header}</ul>
      {hasChildren(children) ? (
        <Stage page label={label}>
          {children}
        </Stage>
      ) : null}
    </section>
  );
}

function hasChildren(children: ReactNode): boolean {
  return (Array.isArray(children) ? children.flat() : [children]).some(Boolean);
}

/** A phone's wash stage of rows, held together by the wash alone; the sidebar's plain list. */
function Stage({
  page,
  label,
  children,
}: {
  readonly page: boolean;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "flex flex-col",
        page
          ? "overflow-hidden rounded-stage wash-surface py-1"
          : "gap-px",
      )}
    >
      {children}
    </ul>
  );
}
