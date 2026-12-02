"use client";

import { Auni } from "@/components/brand/auni";
import { PAGE_BAR, PAGE_COLUMN } from "@/components/page/page";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { chatHref } from "@/lib/app-links";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { PlaceHeader } from "./place-header";
import { PlaceMarks, slotFor, WaitingFigure } from "./place-marks";
import { usePlaces } from "./use-places";
import { waitingTitle } from "./waiting-face";

/**
 * Everything waiting on the owner, as rows on the paper in a reading column centred in the page,
 * so each figure sits near its title, and the page's title on the column's own edge (one axis:
 * a title at the pane's edge over a centred list was two). Each row: the card's logos, the
 * chat's name (waitingTitle, as search names it; a long question wraps once on a phone rather
 * than being cut), and at its end its one figure as the sheet says it, every row's in one
 * column; a key it asks for says so there ("Elfa key needed"). Core's whole sentence is a hover
 * away. A tap opens the chat with its card docked; allowing happens there, beside Auni's
 * reasons. With nothing waiting, Auni is content: all caught up. On a phone the list runs under
 * the tab bar and ends clear of it.
 *
 *          Needs you
 *          (E) What's the story with SOL this week?   Elfa key needed
 *          (P) Sell half of my Fed bet                 ~$191.68
 */
export function NeedsYouPlace() {
  const { pinned, needsYou } = usePlaces();
  const waiting = [...pinned.filter(({ waiting }) => waiting), ...needsYou];
  const slot = slotFor(waiting);
  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      {/* The title on the column's edge, where the rows' marks start, as every page's is. */}
      <PlaceHeader root title="Needs you" className={PAGE_BAR} />
      {waiting.length === 0 ? (
        <NothingWaits />
      ) : (
        <div
          data-under-tabs=""
          className="auni-scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-4 max-md:pb-[calc(16px+var(--tab-bar-room))] md:px-6"
        >
          <ul aria-label="Waiting on you" className={cn(PAGE_COLUMN, "[&>li]:list-none")}>
            {waiting.map((place) => (
              <li key={place.thread.id}>
                <PlaceLink
                  href={chatHref(place.thread.id)}
                  thread={place.thread.id}
                  className="flex min-h-16 w-full items-center gap-3 rounded-field px-2 py-3 text-left md:px-3 text-body text-ink transition-colors duration-150 ease-standard [--mark-ring:var(--paper)] hover:bg-hover focus-ring-inset md:text-ui"
                >
                  <PlaceMarks place={place} size={32} slot={slot} />
                  {/* A question is never cut short: on a phone a long one wraps once. */}
                  <span className="line-clamp-2 min-w-0 flex-1 text-pretty">
                    {waitingTitle(place.thread)}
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

/** Nothing waits: Auni content, slow to blink, and the one line that says so. */
function NothingWaits() {
  return (
    <Empty className="h-full pb-16">
      <EmptyMedia mascot>
        <Auni mood="content" size={72} />
      </EmptyMedia>
      <EmptyTitle>All caught up</EmptyTitle>
    </Empty>
  );
}
