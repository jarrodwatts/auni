"use client";

import { useCallback, useRef } from "react";

import { ASK_FIRST } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { TakeHero } from "@/components/app/conversation-welcome";
import { StartingPoints } from "@/components/app/starting-points";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni, type AuniHandle, type AuniLookTarget } from "@/components/brand/auni";
import { useMe } from "@/components/personalization/use-me";
import { useBrains } from "@/lib/data/brains";

import { BringWalletPoint } from "./bring-wallet";
import { nothingThinks } from "./first-run";
import { PickYourAi } from "./pick-your-ai";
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
 * The first take's question and box: the new take's hero, its box with nothing in it but the
 * words and Send. Nothing can be spent before there's money, and the AI that answers is the
 * owner's default, picked in any chat later. While the owner may bring a wallet they have, that
 * is one more way to start under the box.
 *
 * A start that fails gives the words back to the box. Then Auni winces and asks for them again,
 * and nothing else is offered: the words over Send are the one way on. (A screen reader hears why,
 * in core's words.)
 *
 *                     (o)                                    (><)
 *              What's your take?                        Send it again?
 *   +--------------------------------------+   +--------------------------------------+
 *   | I think…                             |   | Gold keeps climbing                  |
 *   |                                  (^) |   |                                  (^) |
 *   +--------------------------------------+   +--------------------------------------+
 *     (B) BTC fell 1.7% today. Why?
 *     (w) Have a wallet? Bring it
 */
function Question() {
  const auni = useRef<AuniHandle>(null);
  const trackCaret = useCallback((target: AuniLookTarget) => {
    auni.current?.lookAt(target);
  }, []);
  const { busy, error, start } = useStartConversation();

  return (
    <TakeHero
      title={error ? "Send it again?" : "What's your take?"}
      above={
        <Auni ref={auni} follows size={56} state={error ? "oops" : "idle"} className="mb-6" />
      }
      below={
        error ? null : (
          <>
            <StartingPoints />
            <BringWalletPoint />
          </>
        )
      }
    >
      <div className="w-full" data-slot="welcome-composer">
        <Composer
          busy={busy}
          draftKey="new"
          autoFocus
          label="Your take"
          onCaretActivity={trackCaret}
          onSubmit={(message) => start(message, undefined, { spending: ASK_FIRST })}
          placeholder={FIRST_TAKE_PLACEHOLDER}
          sendLabel="Start this take"
        />
        {error ? (
          <p role="alert" className="sr-only">
            {error}
          </p>
        ) : null}
      </div>
    </TakeHero>
  );
}
