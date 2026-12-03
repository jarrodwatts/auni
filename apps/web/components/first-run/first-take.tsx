"use client";

import { ASK_FIRST } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { SEND_FAILURES } from "@/components/app/thread-failure";
import { StartingPoints } from "@/components/app/starting-points";
import { useStartConversation, type StartLost } from "@/components/app/use-start-conversation";
import { AuniScope, useAuniReport } from "@/components/brand/director";
import { useMe } from "@/components/personalization/use-me";
import { useBrains } from "@/lib/data/brains";

import { useBringWallet } from "./bring-wallet";
import { nothingThinks } from "./first-run";
import { PickYourAi } from "./pick-your-ai";
import { TakeStage, takeQuestion } from "./stage";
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
 * points are a list under the box (over it on a phone), its pictures in one column under the
 * box's words, as a new take's are. While the owner may bring a wallet they have, that way in is
 * not a take, so it stands out of it, in the page's corner, and the take stays as it is.
 *
 * A start that fails keeps the page and the box: its words come back to it (the start gives them
 * back), so the box the owner just used is the one thing there is to do, its Send, in words,
 * "Send again", sending them again and the words theirs to change first. What happened takes the question's place, said as
 * a whole-page moment says it: Auni sorry (the director's, told the start failed), the title only
 * what is known (core refused it, or its answers were lost and it may have started all the same).
 * The points and the corner step aside until the next send. (A screen reader hears why, in core's
 * words.)
 *
 *                                (Bring wallet)
 *                     (o)                                    (o)
 *              What’s your take?                       Maybe not sent
 *   ( I think…                           (^) )   ( BTC holds 90k        ( Send again ) )
 *          (B) BTC fell 1.7% today. Why?
 *          (P) A December rate cut at 66%. Test it
 */
function Question() {
  return (
    // A place of Auni's own: it listens as the owner types, its eyes on the caret.
    <AuniScope id="new">
      <Take />
    </AuniScope>
  );
}

function Take() {
  const { name } = useMe();
  const { busy, error, start } = useStartConversation();
  const bring = useBringWallet();
  // Lost, Auni is sorry until the next send (which clears it), whatever the owner does meanwhile.
  useAuniReport(error ? { kind: "failed" } : null);

  return (
    <>
      <TakeStage
        question={takeQuestion(name)}
        lost={error ? lostTitle(error) : undefined}
        box={
          <div data-slot="welcome-composer">
            <Composer
              busy={busy}
              draftKey="new"
              autoFocus
              label="Your take"
              onSubmit={(message) => start(message, undefined, { spending: ASK_FIRST })}
              placeholder={FIRST_TAKE_PLACEHOLDER}
              sendLabel={error ? "Send again" : "Start this take"}
              sendWords={Boolean(error)}
            />
          </div>
        }
        points={<StartingPoints />}
        corner={error ? undefined : bring.way}
      />
      {error ? (
        <p role="alert" className="sr-only">
          {error.reason}
        </p>
      ) : null}
      {bring.page}
    </>
  );
}

/**
 * What is known of a start that failed: core refused it, or its answers were lost, said in the
 * words a chat's message that may not have reached Auni says it (SEND_FAILURES), with the same
 * Send again (2026-12-03 council).
 */
function lostTitle(lost: StartLost): string {
  return lost.unconfirmed ? SEND_FAILURES.unconfirmed.message : "Couldn’t start this take";
}
