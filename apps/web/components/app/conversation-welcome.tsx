"use client";

import { useCallback, useRef } from "react";

import { ComposerStandin } from "@/components/app/composer-shell";
import { useConversationLaunch } from "@/components/app/conversation-launch-context";
import { StartingPoints } from "@/components/app/starting-points";
import { NEW_TAKE_PLACEHOLDER, WelcomeComposer } from "@/components/app/welcome-composer";
import { type AuniHandle, type AuniLookTarget } from "@/components/brand/auni";
import { FirstTake } from "@/components/first-run/first-take";
import { TakeStage, takeQuestion } from "@/components/first-run/stage";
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
 * twice. The rest is first run's own stage (TakeStage), the one place a take begins: Auni over
 * the question reading along as the owner types, the one-line box (docked at a phone's foot),
 * and the starting points, in the same order, with the same words: "What's your take?", with
 * the owner's name once Auni knows it.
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
        <TakeStage
          {...(preview ? { preview } : { auni })}
          mascot="idle"
          question={takeQuestion(name)}
          box={
            preview ? (
              <ComposerStandin placeholder={NEW_TAKE_PLACEHOLDER} />
            ) : (
              <WelcomeComposer onCaretActivity={trackCaret} />
            )
          }
          points={<StartingPoints />}
        />
      </div>
    </div>
  );
}
