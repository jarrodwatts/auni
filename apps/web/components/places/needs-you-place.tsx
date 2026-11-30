"use client";

import { ChevronRight, Hand } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Row, Rows } from "@/components/ui/row";
import { chatHref } from "@/lib/app-links";

import { PlaceLink } from "./open-place";
import { PlaceHeader } from "./place-header";
import { MoneyWords, RowMarks } from "./place-marks";
import { type ChatPlace, usePlaces } from "./use-places";

/** What a waiting chat asks of the owner, whole: a sale's floor comes with its condition. */
function askOf({ thread }: Pick<ChatPlace, "thread">): string {
  return thread.moneyLine ?? "Waits for your answer";
}

/**
 * Everything waiting on the owner, in one list: each chat with a card or a question for them,
 * what it holds, and what it asks, its figures first. A tap opens the chat with its card docked;
 * allowing happens there, beside Auni's reasons. A phone's Needs you tab; on a wide screen the
 * sidebar's group says the same.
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
                      mark={<RowMarks holds={place.take?.holds ?? []} size={20} />}
                      title={place.thread.title}
                      meta={
                        <span data-money-line>
                          <MoneyWords line={askOf(place)} />
                        </span>
                      }
                      wrapMeta
                      end={<ChevronRight aria-hidden className="size-4 text-icon" />}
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

/** T3's empty state: a raised tile with two fanned behind it, and one line. */
function NothingWaits() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 pb-16 text-center">
      <span aria-hidden className="relative flex size-11 items-center justify-center">
        <span className="absolute inset-0 origin-bottom-left -rotate-10 scale-[0.84] rounded-card border border-border bg-card" />
        <span className="absolute inset-0 origin-bottom-right rotate-10 scale-[0.84] rounded-card border border-border bg-card" />
        <span className="relative flex size-11 items-center justify-center rounded-card border border-border bg-card text-foreground shadow-knob">
          <Hand className="size-5" />
        </span>
      </span>
      <p className="text-heading text-foreground">Nothing needs you</p>
    </div>
  );
}
