"use client";

import { useCallback, useRef, useState } from "react";

import { ASK_FIRST } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { StartingPoints } from "@/components/app/starting-points";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { type AuniHandle, type AuniLookTarget } from "@/components/brand/auni";
import { useMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import { useBrains } from "@/lib/data/brains";

import { useBringWallet } from "./bring-wallet";
import { nothingThinks } from "./first-run";
import { PickYourAi } from "./pick-your-ai";
import { FirstRunStage, TakeStage, takeQuestion } from "./stage";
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
 * stands out of it, in the page's corner, and the take stays as it is.
 *
 * A start that fails is a whole-page moment, drawn as every other is (a gate, a page that isn't
 * there): Auni wincing, the title saying so, and the one way on named for what it does, Send
 * again, with Edit as the quiet other way, which brings the words back to the box. (A screen
 * reader hears why, in core's words.)
 *
 *                                (Bring wallet)
 *                     (o)                                    (><)
 *              What’s your take?                       Didn’t go through
 *   ( I think…                           (^) )   (          Send again          )
 *          (B) BTC fell 1.7% today. Why?                       Edit
 *          (P) A December rate cut at 66%. Test it
 */
function Question() {
  const auni = useRef<AuniHandle>(null);
  const trackCaret = useCallback((target: AuniLookTarget) => {
    auni.current?.lookAt(target);
  }, []);
  const { name } = useMe();
  const { busy, error, start } = useStartConversation();
  const bring = useBringWallet();
  // The words last sent, for Send again; Edit sets the failure aside until the next send.
  const [sent, setSent] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const send = (message: string) => {
    setSent(message);
    setEditing(false);
    return start(message, undefined, { spending: ASK_FIRST });
  };

  if (error && sent && !editing)
    return (
      <FirstRunStage
        mascot="oops"
        title="Didn’t go through"
        action={
          <>
            <Button size="lg" className="w-full" disabled={busy} onClick={() => void send(sent)}>
              Send again
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="text-ink-2"
              onClick={() => setEditing(true)}
            >
              Edit
            </Button>
          </>
        }
      >
        <p role="alert" className="sr-only">
          {error}
        </p>
      </FirstRunStage>
    );

  return (
    <>
      <TakeStage
        auni={auni}
        mascot="idle"
        question={takeQuestion(name)}
        box={
          <div data-slot="welcome-composer">
            <Composer
              busy={busy}
              draftKey="new"
              autoFocus
              label="Your take"
              onCaretActivity={trackCaret}
              onSubmit={send}
              placeholder={FIRST_TAKE_PLACEHOLDER}
              sendLabel="Start this take"
            />
          </div>
        }
        points={
          <div className="mx-auto w-fit max-w-full">
            <StartingPoints />
          </div>
        }
        corner={bring.way}
      />
      {bring.page}
    </>
  );
}
