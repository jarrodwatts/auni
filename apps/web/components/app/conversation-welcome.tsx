// The hero's placement adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/
// components/ChatView.tsx and chat/DraftHeroHeadline.tsx, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { useCallback, useRef, type ReactNode } from "react";

import { ComposerStandin } from "@/components/app/composer-shell";
import { useConversationLaunch } from "@/components/app/conversation-launch-context";
import { StartingPoints } from "@/components/app/starting-points";
import { NEW_TAKE_PLACEHOLDER, WelcomeComposer } from "@/components/app/welcome-composer";
import { Auni, type AuniHandle, type AuniLookTarget } from "@/components/brand/auni";
import { FirstTake } from "@/components/first-run/first-take";
import { useFirstRun } from "@/components/first-run/use-first-run";
import { useMe } from "@/components/personalization/use-me";
import { useArriving } from "@/components/places/arriving";
import { PlaceHeader } from "@/components/places/place-header";

/**
 * A new take: one question, the box, and a few places to start from what Auni sees of the owner.
 * As a `preview` (the page's loading state) it looks the same but takes nothing in: the page
 * replacing it would drop a message sent from it, and would find a focus request already spent
 * on its box.
 */
export function ConversationWelcome({ preview = false }: { readonly preview?: boolean }) {
  const firstRun = useFirstRun();
  const { launch } = useConversationLaunch();
  const arriving = useArriving();
  // First run asks for the first take here, until its chat starts from it.
  if (firstRun) return preview ? null : <FirstTake />;
  if (arriving && launch) return null;
  return <NewChat preview={preview} />;
}

/**
 * A new take under the shell's header, as every place wears one, though its name there is only
 * for a screen reader: the question is the page's title, and saying "New take" over it said it
 * twice. The hero fills the rest, with Auni over the question reading along as the owner types,
 * as on first run: one hero.
 */
function NewChat({ preview }: { readonly preview: boolean }) {
  const { name } = useMe();
  const auni = useRef<AuniHandle>(null);
  const trackCaret = useCallback((target: AuniLookTarget) => {
    auni.current?.lookAt(target);
  }, []);
  return (
    <div className="flex h-full min-h-0 flex-col bg-paper">
      <PlaceHeader root title={<span className="sr-only">New take</span>} preview={preview} />
      <div className="min-h-0 flex-1">
        <TakeHero
          title={name ? `What’s the take, ${name}?` : "What’s the take?"}
          above={<Auni ref={auni} follows={!preview} size={56} className="mb-4" />}
          preview={preview}
          below={<StartingPoints />}
        >
          {preview ? (
            <ComposerStandin placeholder={NEW_TAKE_PLACEHOLDER} />
          ) : (
            <WelcomeComposer onCaretActivity={trackCaret} />
          )}
        </TakeHero>
      </div>
    </div>
  );
}

/**
 * Where a take begins: the box's top edge 5rem above the middle of the page (near the foot on a
 * short one), the question just above it and whatever follows just under it, neither in its
 * flow, so the box never moves as either changes. On a phone the box's top is the middle itself,
 * so what follows ends near the tab bar, at the thumb, not over a dead gap above it. The hero
 * (Auni, the question, the box) is centred in a column of 40rem, a chat's own width beside its
 * details, 16px from a phone's edges; what follows is centred under it as one block.
 *
 *                    (o)                     Auni (`above`), 24px over the question
 *            What’s the take, Sam?          question: absolute, 16px over the box
 *   .--------------------------------------.   <- 50% - 5rem (a phone: 50%)
 *   | I think...                           |
 *   | (hand) Ask first          Opus v (^) |
 *   '--------------------------------------'
 *         (B) BTC fell 1.7% today. Why?        ideas: in flow under the box, one centred block
 *         (P) A December cut at 66%. Test it
 */
export function TakeHero({
  title,
  above,
  preview = false,
  children,
  below,
}: {
  readonly title: string;
  /** Over the question: Auni itself, on first run. */
  readonly above?: ReactNode;
  readonly preview?: boolean;
  readonly children: ReactNode;
  readonly below?: ReactNode;
}) {
  return (
    // The preview takes no input at all: a tap on it would land on controls about to be
    // replaced, and its back link could cancel the navigation it stands in for.
    <section
      className="relative h-full min-h-0 overflow-hidden bg-paper"
      inert={preview}
      aria-busy={preview || undefined}
    >
      <div className="absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto px-4 before:flex-none before:basis-1/2 sm:px-12 sm:before:basis-[max(0px,calc(50%-5rem))] [@media(max-height:34rem)]:before:basis-[max(0px,calc(100%-12rem))]">
        <div className="group/hero relative mx-auto w-full max-w-[40rem]">
          <div className="absolute inset-x-0 bottom-full flex flex-col items-center pb-4">
            {/* One mascot a view: a dialog that brings its own hides this one (globals.css). */}
            {above ? <div data-hero-mascot="">{above}</div> : null}
            <h1 className="text-center text-question text-balance text-ink">{title}</h1>
          </div>
          {children}
          {/* While a sheet the box opened stands here, what's under the box steps aside: the
              sheet never cuts across its rows. */}
          <div className="pt-6 pb-8 transition-opacity duration-150 ease-standard group-has-[[data-slot=composer-control][aria-expanded=true]]/hero:pointer-events-none group-has-[[data-slot=composer-control][aria-expanded=true]]/hero:opacity-0">
            {below}
          </div>
        </div>
      </div>
    </section>
  );
}
