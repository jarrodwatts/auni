"use client";

import type { BrainsWire } from "@auni/shared";
import { useState } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { actionFor, brainNotes, BrainRow, useBrainAction } from "@/components/brains/brain-row";
import {
  OpeningSignIn,
  OpenSignInPage,
  PromptReply,
  SignInCode,
} from "@/components/brains/brain-sign-in";
import { signInPage } from "@/components/brains/sign-in-page";
import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { BackButton, FirstRunStage } from "./stage";

type Item = BrainsWire["rows"][number];

/**
 * First run when no AI can think yet, the one thing that stops it, and the first thing the owner
 * sees then (so nothing to go back to). Auni sleeps until one is lent. One AI is one ink pill
 * with its mark, Sign in to it; several are rows, each its mark, name and one pill. Once a
 * sign-in starts it is the whole page, Auni waiting on the owner over the code and the page; the
 * moment an AI can think, first run moves on to the take, Auni awake over the question. A take
 * the owner began before is kept in its box all the while.
 *
 *              (asleep)                           (asleep)
 *           Connect your AI                    Connect your AI
 *   ( [C] Sign in to Claude Code )    +--------------------------------+
 *                                     | [C] Claude Code    ( Sign in ) |
 *                                     | [O] Codex          ( Install ) |
 *                                     +--------------------------------+
 */
export function PickYourAi({
  brains,
  machine,
}: {
  readonly brains: BrainsWire;
  readonly machine: string;
}) {
  const signing = brains.rows.find(
    ({ task }) => task?.kind === "signing-in" || task?.kind === "checking",
  );
  if (signing) return <SigningIn item={signing} machine={machine} />;
  if (brains.blocked)
    return (
      <FirstRunStage mascot="oops" title="Connect your AI">
        <p role="alert" className="rounded-stage bg-wash px-5 py-4 text-ui text-pretty text-ink">
          {brains.blocked}
        </p>
      </FirstRunStage>
    );
  const [only, ...others] = brains.rows;
  if (only && others.length === 0) return <OneAi item={only} machine={machine} />;
  const busy = brains.rows.some(({ task }) => task?.kind === "installing");
  return (
    <FirstRunStage mascot={busy ? "working" : "asleep"} title="Connect your AI">
      <ul
        aria-label="Your AI"
        className="rounded-stage wash-surface px-4 py-1 *:not-first:border-t *:not-first:border-hairline"
      >
        {brains.rows.map((item) => (
          <BrainRow key={item.row.id} item={item} machine={machine} />
        ))}
      </ul>
    </FirstRunStage>
  );
}

/** What the one AI's pill says: what pressing it does, and to which. */
function callFor(label: string, name: string): string {
  if (label === "Sign in") return `Sign in to ${name}`;
  if (label === "Sign in again") return `Sign in to ${name} again`;
  if (label === "Install") return `Install ${name}`;
  return label;
}

/**
 * The owner's one AI: no list of one to pick from, only the one thing to do about it, as the
 * page's ink pill with the AI's mark, and under the title only what it must say (why a try
 * stopped, or a command only the owner can run).
 */
function OneAi({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const action = actionFor(item);
  const installing = task?.kind === "installing";
  return (
    <FirstRunStage
      mascot={task?.kind === "failed" || error ? "oops" : installing ? "working" : "asleep"}
      title="Connect your AI"
      action={
        action || installing ? (
          <Button
            size="lg"
            className="w-full"
            disabled={asking || installing}
            aria-busy={asking || installing}
            onClick={() => action && run(action.kind)}
          >
            <AppMark id={row.id} name={row.name} size={24} />
            {installing ? `Installing ${row.name}` : callFor(action!.label, row.name)}
          </Button>
        ) : null
      }
    >
      {error ? (
        <p role="alert" className="text-center text-caption text-danger">
          {error}
        </p>
      ) : (
        brainNotes(item, machine, "text-center")
      )}
    </FirstRunStage>
  );
}

/**
 * One AI's sign-in, as the whole page: Auni works while the CLI starts or checks what the owner
 * did, waits on them (needs-you) while the code and page are theirs to use, and once they've
 * taken the code or opened the page, thinks, waiting on the sign-in. The page's pill is the way
 * on, at a phone's foot. Back stops it and puts the AIs back.
 *
 *   <
 *                 (!)
 *         Sign in to Scripted AI
 *   [ AUNI-DEMO               (Copy) ]
 *   ( [m] Open sign-in page        -> )
 */
function SigningIn({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const clipboard = useClipboardCopy();
  const [acted, setActed] = useState(false);
  const view = task?.kind === "signing-in" ? task.view : null;
  const mark = <AppMark id={row.id} name={row.name} size={24} />;
  const page = view?.kind === "code" ? view.url : view ? signInPage(view.output) : null;
  const copy = (code: string) => {
    clipboard.copy(code);
    setActed(true);
  };
  const body =
    task?.kind === "checking" ? (
      <p aria-live="polite" className="text-center text-ui text-ink-2">
        Checking your sign-in
      </p>
    ) : view?.kind === "code" ? (
      <SignInCode
        code={view.code}
        copied={clipboard.copiedValue === view.code}
        onCopy={() => copy(view.code)}
      />
    ) : view?.kind === "terminal" ? (
      <PromptReply view={view} name={row.name} machine={machine} />
    ) : null;
  return (
    <FirstRunStage
      mascot={!view ? "working" : acted ? "thinking" : "needs-you"}
      title={`Sign in to ${row.name}`}
      back={<BackButton label="Cancel" disabled={asking} onClick={() => run("stop")} />}
      action={
        task?.kind !== "signing-in" ? null : page ? (
          <OpenSignInPage
            url={page}
            mark={mark}
            onOpen={() => (view?.kind === "code" ? copy(view.code) : setActed(true))}
          />
        ) : (
          <OpeningSignIn />
        )
      }
    >
      {body || error ? (
        <>
          {body}
          {error ? (
            <p role="alert" className="mt-3 text-center text-caption text-danger">
              {error}
            </p>
          ) : null}
        </>
      ) : null}
    </FirstRunStage>
  );
}
