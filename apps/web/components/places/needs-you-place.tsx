"use client";

import { Auni } from "@/components/brand/auni";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { chatHref } from "@/lib/app-links";

import { PlaceLink } from "./open-place";
import { PlaceHeader } from "./place-header";
import { PlaceMarks, slotFor, WaitingFigure } from "./place-marks";
import { usePlaces } from "./use-places";

/**
 * Everything waiting on the owner, as rows on the paper in a reading column, centred in the page
 * as Money's is (a list left-aligned inside it), so each figure sits near its title: each card's
 * logos as its sheet wears them, the chat it waits in, and at the row's end its one figure as
 * the sheet says it (none when the title says it), or the key it asks for, quietly; core's whole
 * sentence a hover away. A tap opens the chat with its card docked; allowing happens there,
 * beside Auni's reasons. With nothing waiting, Auni rests. On a phone the list runs under the
 * tab bar and ends clear of it.
 */
export function NeedsYouPlace() {
  const { pinned, needsYou } = usePlaces();
  const waiting = [...pinned.filter(({ waiting }) => waiting), ...needsYou];
  const slot = slotFor(waiting);
  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      <PlaceHeader root title="Needs you" />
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
                  <span className="line-clamp-2 min-w-0 flex-1 text-pretty">
                    {place.thread.title}
                  </span>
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
