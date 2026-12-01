"use client";

import { useCallback, useRef } from "react";

import { ASK_FIRST } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { StartingPoints } from "@/components/app/starting-points";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { type AuniHandle, type AuniLookTarget } from "@/components/brand/auni";
import { useMe } from "@/components/personalization/use-me";
import { useBrains } from "@/lib/data/brains";

import { useBringWallet } from "./bring-wallet";
import { nothingThinks } from "./first-run";
import { PickYourAi } from "./pick-your-ai";
import { FirstRunStage } from "./stage";
import { whereAuniRuns } from "./where";

/**
 * First run: the owner's first take, asked straight away, as a new take is, with Auni over the
 * question reading along as they type. Only an AI that can't think yet stops it, and then only
 * until one can (PickYourAi). Core makes the wallet with the take's chat, so nothing about it
 * shows unless the owner may bring one they have. Which AI answers, where Auni runs, signals and
 * the rest are for later: the first take is the words and Send.
 */
export function FirstTake() {
  const brains = useBrains();
  const { reach } = useMe();
  // Nothing until the brains are read, so the question never shows and then gives way to
  // Connect your AI. Brains that can't be read leave the question: the take's chat says why.
  if (brains.isPending) return <section className="h-full bg-paper" />;
  if (brains.data && (nothingThinks(brains.data) || brains.data.blocked))
    return <PickYourAi brains={brains.data} machine={whereAuniRuns(reach)} />;
  return <Question />;
}

/** A take as an owner starts saying one: the box's own invitation to. */
const FIRST_TAKE_PLACEHOLDER = "I think…";

/**
 * The first take's question and box, on first run's stage: the box is one line, the words and
 * Send (nothing can be spent before there's money, and the AI that answers is the owner's
 * default, picked in any chat later), growing as they write. On a computer the starting points
 * follow it; on a phone the box sits at the thumb, where the chat's will be, with the points over
 * it. While the owner may bring a wallet they have, that is the last of them.
 *
 * A start that fails gives the words back to the box. Then Auni winces and asks for them again,
 * and nothing else is offered: the words over Send are the one way on. (A screen reader hears why,
 * in core's words.)
 *
 *                     (o)                                    (><)
 *              What's your take?                        Send it again?
 *   ( I think…                           (^) )   ( Gold keeps climbing                (^) )
 *        (B) BTC fell 1.7% today. Why?
 *        (w) Bring your wallet >
 */
function Question() {
  const auni = useRef<AuniHandle>(null);
  const trackCaret = useCallback((target: AuniLookTarget) => {
    auni.current?.lookAt(target);
  }, []);
  const { busy, error, start } = useStartConversation();
  const bring = useBringWallet();

  return (
    <>
      <FirstRunStage
        wide
        question
        auni={auni}
        mascot={error ? "oops" : "idle"}
        title={error ? "Send it again?" : "What's your take?"}
        action={
          <div className="flex flex-col gap-4" data-slot="welcome-composer">
            {/* The box first for the keyboard and a screen reader; on a phone the points stand
              over it, as they do over a chat's box. */}
            <div className="order-2 sm:order-1">
              <Composer
                oneLine
                busy={busy}
                draftKey="new"
                autoFocus
                label="Your take"
                onCaretActivity={trackCaret}
                onSubmit={(message) => start(message, undefined, { spending: ASK_FIRST })}
                placeholder={FIRST_TAKE_PLACEHOLDER}
                sendLabel={error ? "Send again" : "Start this take"}
              />
              {error ? (
                <p role="alert" className="sr-only">
                  {error}
                </p>
              ) : null}
            </div>
            {error ? null : (
              <div className="order-1 sm:order-2">
                <StartingPoints step={bring.step} />
              </div>
            )}
          </div>
        }
      />
      {bring.page}
    </>
  );
}
