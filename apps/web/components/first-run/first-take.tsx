"use client";

import { useState } from "react";

import { ASK_FIRST } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { StartingPoints } from "@/components/app/starting-points";
import { useStartConversation, type StartLost } from "@/components/app/use-start-conversation";
import { AuniScope, useAuniReport } from "@/components/brand/director";
import { useMe } from "@/components/personalization/use-me";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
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
 * points are new take's own list, under the box (over it on a phone). While the owner may bring a
 * wallet they have, that way in is not a take, so it stands out of it, in the page's corner, and
 * the take stays as it is.
 *
 * A start that fails is a whole-page moment, drawn as every other is (a gate, a page that isn't
 * there): Auni sorry (the director's, told the start failed), the title saying only what is known
 * (core refused it, or its answers were lost and it may have started all the same), the take
 * itself as the owner's bubble, so Send again sends words they can see, and the one way on named
 * for what it does, with Edit take as the quiet other way, which brings the words back to the box.
 * (A screen reader hears why, in core's words.)
 *
 *                                (Bring wallet)
 *                     (o)                                    (o)
 *              What’s your take?                Couldn’t confirm it was sent
 *   ( I think…                           (^) )          ( BTC holds 90k )
 *          (B) BTC fell 1.7% today. Why?         (          Send again          )
 *          (P) A December rate cut at 66%. Test it            Edit take
 */
function Question() {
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

  return (
    // A place of Auni's own: it listens as the owner types, its eyes on the caret.
    <AuniScope id="new">
      {error && sent && !editing ? (
        <LostStart
          take={sent}
          lost={error}
          busy={busy}
          onSendAgain={() => void send(sent)}
          onEdit={() => setEditing(true)}
        />
      ) : (
        <TakeStage
          question={takeQuestion(name)}
          box={
            <div data-slot="welcome-composer">
              <Composer
                busy={busy}
                draftKey="new"
                autoFocus
                label="Your take"
                onSubmit={send}
                placeholder={FIRST_TAKE_PLACEHOLDER}
                sendLabel="Start this take"
              />
            </div>
          }
          points={<StartingPoints />}
          corner={bring.way}
        />
      )}
      {bring.page}
    </AuniScope>
  );
}

/**
 * The first take's start, lost: told to the director (Auni is sorry), the take as the owner's
 * bubble (their words whole, as the chat shows them: 16/24 on wash, never cut short), and the way
 * on.
 */
function LostStart({
  take,
  lost,
  busy,
  onSendAgain,
  onEdit,
}: {
  readonly take: string;
  readonly lost: StartLost;
  readonly busy: boolean;
  readonly onSendAgain: () => void;
  readonly onEdit: () => void;
}) {
  useAuniReport({ kind: "failed" });
  return (
    <FirstRunStage
      title={lost.unconfirmed ? "Couldn’t confirm it was sent" : "Couldn’t start this take"}
      action={
        <>
          <p role="alert" className="sr-only">
            {lost.reason}
          </p>
          <Button size="lg" className="w-full" disabled={busy} onClick={onSendAgain}>
            Send again
          </Button>
          <Button variant="ghost" size="lg" className="text-ink-2" onClick={onEdit}>
            Edit take
          </Button>
        </>
      }
    >
      <Bubble variant="muted" align="start" className="mx-auto">
        <BubbleContent className="text-ink">
          <p className="whitespace-pre-wrap" dir="auto">
            {take.trim()}
          </p>
        </BubbleContent>
      </Bubble>
    </FirstRunStage>
  );
}
