"use client";

import type { BrainsWire } from "@auni/shared";
import { useState } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { actionFor, brainNotes, useBrainAction } from "@/components/brains/brain-row";
import {
  OpeningSignIn,
  OpenSignInPage,
  PromptReply,
  SignInCode,
} from "@/components/brains/brain-sign-in";
import { signInPage } from "@/components/brains/sign-in-page";
import { hasMark } from "@/components/integrations/integration-mark";
import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { BackButton, FirstRunStage } from "./stage";

type Item = BrainsWire["rows"][number];

/**
 * First run when no AI can think yet, the one thing that stops it, and the first thing the owner
 * sees then (so nothing to go back to). Auni sleeps until one is lent. One AI is no choice, so
 * its screen is its sign-in from the start: "Sign in to Codex" and the one ink pill that begins
 * it, then, on the same screen under the same title, the code and the page (`SigningIn`). Several
 * are a choice: a pill each, its logo and what it does, and nothing else. The moment an AI can
 * think, first run moves on to the take, Auni awake over the question. A take the owner began
 * before is kept in its box all the while.
 *
 *              (asleep)                              (asleep)
 *          Sign in to Codex                       Connect your AI
 *   (         [O] Sign in          )    (  [C] Sign in to Claude Code  )
 *                                       (      [O] Install Codex       )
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
      <ul aria-label="Your AI" className="flex flex-col gap-3">
        {brains.rows.map((item) => (
          <AiChoice key={item.row.id} item={item} machine={machine} />
        ))}
      </ul>
    </FirstRunStage>
  );
}

/** An AI's logo on a pill, as its app shows it. One with none wears nothing: its name says it. */
function PillMark({ item }: { readonly item: Item }) {
  return hasMark(item.row.id) ? <AppMark id={item.row.id} size={20} /> : null;
}

/** The one AI's screen, named for what it needs: installing, or (most often) signing in. */
function oneAiTitle({ row, task, canInstall }: Item): string {
  if (canInstall || task?.kind === "installing" || row.state === "not-installed")
    return `Install ${row.name}`;
  if (row.state === "broken") return `Connect ${row.name}`;
  return `Sign in to ${row.name}`;
}

/**
 * The owner's one AI: no list of one to pick from, only the one thing to do about it, as the
 * page's ink pill, and under the title only what it must say (why a try stopped, or a command
 * only the owner can run). Its title is the sign-in's own, so starting it changes only what's
 * under the title.
 */
function OneAi({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const action = actionFor(item);
  const installing = task?.kind === "installing";
  return (
    <FirstRunStage
      mascot={task?.kind === "failed" || error ? "oops" : installing ? "working" : "asleep"}
      title={oneAiTitle(item)}
      action={
        action || installing ? (
          <Button
            size="lg"
            className="w-full"
            disabled={asking || installing}
            aria-busy={asking || installing}
            onClick={() => action && run(action.kind)}
          >
            <PillMark item={item} />
            {installing ? "Installing" : action!.label}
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

/** What an AI's pill says among several: what pressing it does, and to which. */
function callFor(label: string, name: string): string {
  if (label === "Sign in") return `Sign in to ${name}`;
  if (label === "Sign in again") return `Sign in to ${name} again`;
  if (label === "Install") return `Install ${name}`;
  return `Try ${name} again`;
}

/**
 * One of several AIs, as one wash pill: its logo and what pressing it does ("Sign in to Claude
 * Code", "Install Codex"). None is the main way on, so none is ink. What only the owner can do,
 * or why a try stopped, sits under its own pill.
 */
function AiChoice({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const action = actionFor(item);
  const installing = task?.kind === "installing";
  return (
    <li className="flex flex-col gap-2">
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={!action || asking || installing}
        aria-busy={asking || installing}
        onClick={() => action && run(action.kind)}
      >
        <PillMark item={item} />
        {installing
          ? `Installing ${row.name}`
          : action
            ? callFor(action.label, row.name)
            : row.name}
      </Button>
      {error ? (
        <p role="alert" className="text-center text-caption text-danger">
          {error}
        </p>
      ) : (
        brainNotes(item, machine, "text-center")
      )}
    </li>
  );
}

/**
 * One AI's sign-in, as the whole page: Auni works while the CLI starts or checks what the owner
 * did, waits on them (needs-you) while the code and page are theirs to use, and once they've
 * taken the code or opened the page, thinks, waiting on the sign-in. The code is a field that
 * copies itself at a tap; the pill names where it goes ("Open Codex") and copies the code on its
 * way, at a phone's foot. Back, in the page's corner, stops it and puts the AIs back.
 *
 *   <
 *                 (!)
 *         Sign in to Scripted AI
 *   [          AUNI-DEMO          ⧉ ]
 *   (     Open Scripted AI  ->      )
 */
function SigningIn({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const clipboard = useClipboardCopy();
  const [acted, setActed] = useState(false);
  const view = task?.kind === "signing-in" ? task.view : null;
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
            name={row.name}
            mark={<PillMark item={item} />}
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
