"use client";

import { ChevronRight, Hand } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Row, Rows } from "@/components/ui/row";
import { chatHref } from "@/lib/app-links";

import { PlaceLink } from "./open-place";
import { PlaceHeader } from "./place-header";
import { WaitingLine, WaitingMarks } from "./place-marks";
import { usePlaces } from "./use-places";
import { waitingFace } from "./waiting-face";

/**
 * Everything waiting on the owner, in one list: each chat with a card or a question for them,
 * the card's logos and its one figure as its sheet says it, core's whole sentence a hover away.
 * A tap opens the chat with its card docked; allowing happens there, beside Auni's reasons. A
 * phone's Needs you tab; on a wide screen the sidebar's group says the same.
 */
export function NeedsYouPlace() {
  const { pinned, needsYou } = usePlaces();
  const waiting = [...pinned.filter(({ waiting }) => waiting), ...needsYou];
  return (
    <section data-under-tabs className="flex h-full min-h-0 min-w-0 flex-col">
      <PlaceHeader root title="Needs you" />
      <div className="min-h-0 flex-1 overflow-y-auto pb-(--tab-bar-room)">
        {waiting.length === 0 ? (
          <NothingWaits />
        ) : (
          <div className="mx-auto w-full max-w-[680px] px-4 pt-2 pb-12 sm:px-6 sm:pt-6">
            <Card className="px-3 sm:px-4">
              <Rows>
                {waiting.map((place) => (
                  <li key={place.thread.id}>
                    <Row
                      asChild
                      mark={
                        <WaitingMarks
                          marks={
                            place.thread.waiting ? waitingFace(place.thread.waiting).marks : []
                          }
                          holds={place.take?.holds ?? []}
                          size={20}
                        />
                      }
                      title={place.thread.title}
                      meta={<WaitingLine thread={place.thread} />}
                      end={<ChevronRight aria-hidden className="size-4 text-ink-3" />}
                    >
                      <PlaceLink href={chatHref(place.thread.id)} thread={place.thread.id} />
                    </Row>
                  </li>
                ))}
              </Rows>
            </Card>
          </div>
        )}
      </div>
    </section>
  );
}

/** T3's empty state: the hand on its fanned tiles, and one line. */
function NothingWaits() {
  return (
    <Empty className="h-full pb-16">
      <EmptyMedia>
        <Hand />
      </EmptyMedia>
      <EmptyTitle>Nothing needs you</EmptyTitle>
    </Empty>
  );
}
