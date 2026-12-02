"use client";

import type { BrainsWire } from "@auni/shared";
import { useState } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { BrainMark } from "@/components/brains/brain-mark";
import { actionFor, brainNotes, useBrainAction } from "@/components/brains/brain-row";
import { SignInPending, useBrainSignIn } from "@/components/brains/brain-sign-in";
import { AuniScope, useAuniReport } from "@/components/brand/director";
import { hasMark } from "@/components/integrations/integration-mark";
import { STATE_AUNI } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";

import { BackButton, FirstRunStage } from "./stage";

type Item = BrainsWire["rows"][number];

/**
 * First run when no AI can think yet, the one thing that stops it, and the first thing the owner
 * sees then (so nothing to go back to). A place of its own for Auni, which waits on the owner
 * until an AI is lent, works while one is made ready, and thinks while the owner signs in on the
 * AI's page (the director's, from what this reports). One AI is no choice, so its screen is its
 * sign-in from the start: Auni joined to the AI's own mark, its name the title, and the one ink
 * pill that begins it, then, on the same screen, the code under the title and the page as the
 * way on (`SigningIn`). Several are a choice: a pill each, its logo and what it does, and nothing
 * else. The moment an AI can think, first run moves on to the take. A take the owner began
 * before is kept in its box all the while.
 *
 *            (o) ── [O]                          (o)
 *              Codex                        Connect your AI
 *   (          Sign in          )    (  [C] Sign in to Claude Code  )
 *                                    (      [O] Install Codex       )
 */
export function PickYourAi({
  brains,
  machine,
}: {
  readonly brains: BrainsWire;
  readonly machine: string;
}) {
  return (
    <AuniScope id="ai">
      <Step brains={brains} machine={machine} />
    </AuniScope>
  );
}

function Step({ brains, machine }: { readonly brains: BrainsWire; readonly machine: string }) {
  const signing = brains.rows.find(
    ({ task }) => task?.kind === "signing-in" || task?.kind === "checking",
  );
  if (signing) return <SigningIn item={signing} machine={machine} />;
  if (brains.blocked) return <Blocked reason={brains.blocked} />;
  const [only, ...others] = brains.rows;
  if (only && others.length === 0) return <OneAi item={only} machine={machine} />;
  return <SeveralAis rows={brains.rows} machine={machine} />;
}

/** Something on this machine keeps every AI from thinking: core's words, Auni sorry. */
function Blocked({ reason }: { readonly reason: string }) {
  useAuniReport({ kind: "failed" });
  return (
    <FirstRunStage title="Connect your AI">
      <p role="alert" className="rounded-stage bg-wash px-5 py-4 text-ui text-pretty text-ink">
        {reason}
      </p>
    </FirstRunStage>
  );
}

/** An AI's logo on a pill, as its app shows it. One with none wears nothing: its name says it. */
function PillMark({ item }: { readonly item: Item }) {
  return hasMark(item.row.id) ? <AppMark id={item.row.id} size={20} /> : null;
}

/**
 * The one AI beside Auni, as its own mark (its provider's logo, `BrainMark`), the size Auni is:
 * what Auni thinks with, so the title is its name alone and the pill says only what to do.
 * `at` hears where it is, for Auni to look at.
 */
function AiMark({
  item,
  at,
}: {
  readonly item: Item;
  readonly at?: (mark: HTMLElement | null) => void;
}) {
  return (
    <span ref={at} aria-hidden className="flex">
      <BrainMark id={item.row.id} size={STATE_AUNI} />
    </span>
  );
}

/**
 * The owner's one AI: no list of one to pick from, only the one thing to do about it, as the
 * page's ink pill, and under the title only what it must say (why a try stopped, or a command
 * only the owner can run). Its title is the AI; starting it makes that the step's own ("Sign in
 * to Codex"). Auni waits on the owner, its eyes on the AI, the link between them still, until
 * they start it; while Auni installs it or starts its sign-in, the link runs.
 */
function OneAi({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const [mark, setMark] = useState<HTMLElement | null>(null);
  const action = actionFor(item);
  const installing = task?.kind === "installing";
  useAuniReport(
    task?.kind === "failed" || error
      ? { kind: "failed" }
      : { kind: "ai", phase: asking || installing ? "working" : "needed", at: mark },
  );
  return (
    <FirstRunStage
      beside={<AiMark item={item} at={setMark} />}
      linking={asking || installing}
      title={row.name}
      action={
        action || installing ? (
          <Button
            size="lg"
            className="w-full"
            disabled={asking || installing}
            aria-busy={asking || installing}
            onClick={() => action && run(action.kind)}
          >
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

/** Several AIs: Auni waiting on the owner over a pill each, working while one installs. */
function SeveralAis({
  rows,
  machine,
}: {
  readonly rows: readonly Item[];
  readonly machine: string;
}) {
  const busy = rows.some(({ task }) => task?.kind === "installing");
  useAuniReport({ kind: "ai", phase: busy ? "working" : "needed" });
  return (
    <FirstRunStage title="Connect your AI">
      <ul aria-label="Your AI" className="flex flex-col gap-3">
        {rows.map((item) => (
          <AiChoice key={item.row.id} item={item} machine={machine} />
        ))}
      </ul>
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
 * One AI's sign-in, as the whole page, its title what the step is for ("Sign in to Codex"), so
 * the code under it says what it is without a word: Auni works while the CLI starts or checks
 * what the owner did, waits on them, its eyes on the code (or the page), while those are theirs
 * to use, and once they've taken the code or opened the page, thinks, waiting on the sign-in;
 * all the while the link to the AI runs. What's read (the code) stands under the title and what
 * to do (the page, and Claude Code's prompt for the code its page gives back) is the step's way
 * on (`useBrainSignIn`). Back, in the page's corner, stops it and puts the AIs back.
 *
 *   <
 *              (o) ── [O]
 *           Sign in to Codex
 *   [           AUNI-DEMO            ]
 *   (    Copy code and open sign-in     )
 */
function SigningIn({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const [acted, setActed] = useState(false);
  const [yours, setYours] = useState<HTMLElement | null>(null);
  const view = task?.kind === "signing-in" ? task.view : null;
  const { shows, way } = useBrainSignIn({
    view,
    name: row.name,
    machine,
    onAct: () => setActed(true),
  });
  useAuniReport(
    error
      ? { kind: "failed" }
      : { kind: "ai", phase: !view ? "working" : acted ? "waiting" : "yours", at: yours },
  );
  return (
    <FirstRunStage
      beside={<AiMark item={item} />}
      linking
      title={`Sign in to ${row.name}`}
      back={<BackButton label="Cancel" disabled={asking} onClick={() => run("stop")} />}
      action={
        // What the owner uses first is what Auni looks at: the code, or with none, the page.
        <div ref={shows ? undefined : setYours} className="flex flex-col gap-3">
          {task?.kind === "checking" ? <SignInPending>Checking your sign-in</SignInPending> : way}
          {error ? (
            <p role="alert" className="text-center text-caption text-danger">
              {error}
            </p>
          ) : null}
        </div>
      }
    >
      {shows ? <div ref={setYours}>{shows}</div> : null}
    </FirstRunStage>
  );
}
