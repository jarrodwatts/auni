"use client";

import { useState, type ReactNode } from "react";

import { useThreads } from "@/components/app/use-threads";
import { Button } from "@/components/ui/button";
import { PlaceRowsSkeleton } from "@/components/ui/skeleton";
import { chatHref } from "@/lib/app-links";
import { cn } from "@/lib/utils";

import { ChatRow } from "./chat-row";
import { PlaceLink } from "./open-place";
import { slotFor } from "./place-marks";
import { SectionHeader, SIDE_ROW_CLASS_NAME, useSection } from "./sidebar-rows";
import { type ChatPlace, usePlaceRoute, usePlaces } from "./use-places";

/** Chats shown before "Show more"; one that is open always shows. */
const RECENT_CHATS = 10;

/**
 * Every chat, in the one place it belongs: Takes while it holds something, Chats for the rest
 * (a pinned one leading its group), and the archived on a folded shelf at the foot. What waits on the owner is on
 * Needs you, not here: in the sidebar the one row over the list leading there; on a phone, the
 * tab bar's. In the sidebar each group is a label over its lines; `page` is a phone's
 * Chats, its rows on the paper, where the plain chats need no label of the page's own name.
 * Search is the palette's (search-palette.tsx).
 */
export function PlaceList({ page = false }: { readonly page?: boolean }) {
  const route = usePlaceRoute();
  const { failed, loaded, refreshThreads } = useThreads();
  const places = usePlaces();
  const [takesOpen, setTakesOpen] = useSection("takes");
  const [chatsOpen, setChatsOpen] = useSection("chats");
  const [archivedOpen, setArchivedOpen] = useSection("archived", false);
  const [allChats, setAllChats] = useState(false);
  // Read for the first time while this list was on screen, its rows settle in as they land.
  const [landing] = useState(!loaded);

  const isOpen = ({ thread }: Pick<ChatPlace, "thread">) =>
    route.kind === "chat" && route.id === thread.id;
  const rows = (list: readonly ChatPlace[], keepSlot = false) => {
    // A group's marks start on one edge and its titles on another.
    const slot = keepSlot || slotFor(list);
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

  // The first read of the chats: their rows' shapes, not "No chats yet". A first read that
  // failed says so, with the way on, rather than loading for good.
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

  // A pinned chat leads its own group: a take's, or the other chats'.
  const takes = [...places.pinned.filter(({ take }) => take), ...places.takes];
  const others = [...places.pinned.filter(({ take }) => !take), ...places.others];
  const shownChats = allChats
    ? others
    : others.filter((place, at) => at < RECENT_CHATS || isOpen(place));
  const hiddenChats = others.length - shownChats.length;
  const chatsShown = page || chatsOpen;

  return (
    <div
      className={cn("flex min-h-full flex-col gap-6", page && "pt-2", landing && "auni-stagger-in")}
    >
      {nothing ? (
        <p className="px-4 py-10 text-center text-body text-ink-2 md:text-ui">No chats yet</p>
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
          label="Chats"
          // On a phone the page is called Chats: its plain chats wear no second "Chats" over
          // them (2026-12-02 shell council), the gap under Takes sets them apart, and they never
          // fold away behind a label that isn't there.
          bare={page}
          // Where its label would stand, a gap enough to part them, not the label's room too.
          className={page && takes.length > 0 ? "-mt-3" : undefined}
          open={chatsShown}
          onToggle={() => setChatsOpen(!chatsOpen)}
        >
          {/* On a phone, with no label of their own, the plain chats' titles stand on the takes'
              title edge: one edge of words down the page (2026-12-02 shell council). */}
          {chatsShown ? rows(shownChats, page && slotFor(takes)) : null}
          {chatsShown && (allChats ? others.length > RECENT_CHATS : hiddenChats > 0) ? (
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
          // A folded shelf at the list's foot, not a group of its own: closer to what's above it.
          className="-mt-3"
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
                    <span className="line-clamp-2 min-w-0 flex-1 text-pretty">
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

/** A quiet row of a phone's list: an archived chat, or "3 more". */
const PAGE_QUIET_ROW =
  "flex min-h-12 w-full items-center rounded-field px-2 py-2.5 text-left text-body text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover focus-ring-inset";

/**
 * A group of the list: its label over its rows, on the sidebar's wash or a phone's paper. A group
 * folded shut shows its label alone.
 */
function Section({
  page,
  label,
  bare = false,
  open,
  onToggle,
  className,
  children,
}: {
  readonly page: boolean;
  readonly label: string;
  /** No label drawn: the group is named for a screen reader only. */
  readonly bare?: boolean;
  readonly open?: boolean;
  readonly onToggle?: () => void;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <ul aria-label={label} className={cn("flex flex-col", !page && "gap-px", className)}>
      {bare ? null : (
        <SectionHeader
          label={label}
          page={page}
          {...(onToggle ? { open: open ?? true, onToggle } : {})}
        />
      )}
      {children}
    </ul>
  );
}
