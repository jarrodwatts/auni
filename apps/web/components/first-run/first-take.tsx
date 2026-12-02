"use client";

import { useState } from "react";

import { ASK_FIRST } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { StartingPoints } from "@/components/app/starting-points";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { AuniScope, useAuniReport } from "@/components/brand/director";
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
 * points are new take's own list, under the box (over it on a phone). While the owner may bring a
 * wallet they have, that way in is not a take, so it stands out of it, in the page's corner, and
 * the take stays as it is.
 *
 * A start that fails is a whole-page moment, drawn as every other is (a gate, a page that isn't
 * there): Auni sorry (the director's, told the start failed), the title saying so, and the one
 * way on named for what it does, Send again, with Edit as the quiet other way, which brings the
 * words back to the box. (A screen reader hears why, in core's words.)
 *
 *                                (Bring wallet)
 *                     (o)                                    (o)
 *              What’s your take?                       Didn’t go through
 *   ( I think…                           (^) )   (          Send again          )
 *          (B) BTC fell 1.7% today. Why?                       Edit
 *          (P) A December rate cut at 66%. Test it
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
        <StartLost
          why={error}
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

/** The first take's start, lost: told to the director (Auni is sorry), and the way on. */
function StartLost({
  why,
  busy,
  onSendAgain,
  onEdit,
}: {
  readonly why: string;
  readonly busy: boolean;
  readonly onSendAgain: () => void;
  readonly onEdit: () => void;
}) {
  useAuniReport({ kind: "failed" });
  return (
    <FirstRunStage
      title="Didn’t go through"
      action={
        <>
          <p role="alert" className="sr-only">
            {why}
          </p>
          <Button size="lg" className="w-full" disabled={busy} onClick={onSendAgain}>
            Send again
          </Button>
          <Button variant="ghost" size="lg" className="text-ink-2" onClick={onEdit}>
            Edit
          </Button>
        </>
      }
    />
  );
}
