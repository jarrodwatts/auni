"use client";

import { Auni } from "@/components/brand/auni";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { chatHref } from "@/lib/app-links";

import { PlaceLink } from "./open-place";
import { PlaceHeader } from "./place-header";
import { PlaceMarks, slotFor, WaitingFigure } from "./place-marks";
import { usePlaces } from "./use-places";
import { waitingRow } from "./waiting-face";

/**
 * Everything waiting on the owner, as rows on the paper in a reading column centred in the page,
 * so each figure sits near its title, and the page's title on the column's own edge (one axis:
 * a title at the pane's edge over a centred list was two). Each row: the card's logos, the chat
 * it waits in (named without the sum its figure says, waitingRow), and at its end its one figure
 * as the sheet says it, every row's in one column; a key it asks for is a quiet line under the
 * title. Core's whole sentence is a hover away. A tap opens the chat with its card docked;
 * allowing happens there, beside Auni's reasons. With nothing waiting, Auni rests. On a phone
 * the list runs under the tab bar and ends clear of it.
 *
 *          Needs you
 *          (E) What's the story with SOL this week?
 *              Add Elfa key
 *          (N) Buy Nvidia                          $250.00
 */
export function NeedsYouPlace() {
  const { pinned, needsYou } = usePlaces();
  const waiting = [...pinned.filter(({ waiting }) => waiting), ...needsYou];
  const slot = slotFor(waiting);
  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      {/* The title stands where the rows' marks start: the column's 576px centred in the pane,
          less the scroller's 24px and the rows' own 8px in. */}
      <PlaceHeader
        root
        title="Needs you"
        className="md:pl-[max(var(--header-start,20px),calc((100%-36rem)/2+8px))]"
      />
      {waiting.length === 0 ? (
        <NothingWaits />
      ) : (
        <div
          data-under-tabs=""
          className="auni-scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-4 max-md:pb-[calc(16px+var(--tab-bar-room))] md:px-6"
        >
          <ul
            aria-label="Waiting on you"
            className="mx-auto flex w-full max-w-xl flex-col [&>li]:list-none"
          >
            {waiting.map((place) => (
              <li key={place.thread.id}>
                <PlaceLink
                  href={chatHref(place.thread.id)}
                  thread={place.thread.id}
                  className="flex min-h-16 w-full items-center gap-3 rounded-field px-2 py-3 text-left text-body text-ink transition-colors duration-150 ease-standard [--mark-ring:var(--paper)] hover:bg-hover focus-ring-inset md:text-ui"
                >
                  <PlaceMarks place={place} size={32} slot={slot} />
                  <RowWords {...waitingRow(place.thread)} />
                  <WaitingFigure thread={place.thread} className="flex-none justify-end pl-2" />
                </PlaceLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A row's name, and the quiet line under it when there is one. */
function RowWords({ title, line }: { readonly title: string; readonly line: string | null }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="line-clamp-2 text-pretty">{title}</span>
      {line ? <span className="text-ui text-ink-2 md:text-caption">{line}</span> : null}
    </span>
  );
}

/** Nothing waits: Auni at rest, and the one line that says so. */
function NothingWaits() {
  return (
    <Empty className="h-full pb-16">
      <EmptyMedia mascot>
        <Auni state="idle" size={72} />
      </EmptyMedia>
      <EmptyTitle>All caught up</EmptyTitle>
    </Empty>
  );
}
