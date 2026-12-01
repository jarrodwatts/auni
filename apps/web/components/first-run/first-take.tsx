"use client";

import { STARTING_POINTS } from "@auni/shared";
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
import { TakeStage } from "./stage";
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
 * The first take's question and box, on the take's own stage, where a new take's are: the box is
 * one line, the words and Send (nothing can be spent before there's money, and the AI that
 * answers is the owner's default, picked in any chat later), growing as they write. The starting
 * points are a list: one block, its pictures in one column, centred as a whole under the box (over
 * it on a phone). While the owner may bring a wallet they have, that way in is not a take, so it
 * stands apart from them, quieter, last; and two points leave it the third's place.
 *
 * A start that fails gives the words back to the box. Then Auni winces and asks for them again,
 * and nothing else is offered: the words over Send are the one way on. Auni, the question and the
 * box stay where they were. (A screen reader hears why, in core's words.)
 *
 *                     (o)                                    (><)
 *              What's your take?                        Send it again?
 *   ( I think…                           (^) )   ( Gold keeps climbing                (^) )
 *          (B) BTC fell 1.7% today. Why?
 *          (P) A December cut at 66%. Test it
 *
 *                (w) Bring your wallet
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
      <TakeStage
        auni={auni}
        mascot={error ? "oops" : "idle"}
        question={error ? "Send it again?" : "What's your take?"}
        box={
          <div data-slot="welcome-composer">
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
        }
        points={
          error ? null : (
            <div className="mx-auto w-fit max-w-full">
              <StartingPoints count={bring.way ? STARTING_POINTS - 1 : STARTING_POINTS} />
            </div>
          )
        }
        aside={error ? null : bring.way}
      />
      {bring.page}
    </>
  );
}
