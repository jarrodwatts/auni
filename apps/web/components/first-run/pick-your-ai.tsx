"use client";

import type { BrainsWire } from "@auni/shared";

import { BrainRow, useBrainAction } from "@/components/brains/brain-row";
import { BrainSignIn } from "@/components/brains/brain-sign-in";

import { BackButton, FirstRunStage } from "./stage";

type Item = BrainsWire["rows"][number];

/**
 * First run when no AI can think yet, the one thing that stops it. Auni sleeps over the owner's
 * AIs until one is lent: each a row made ready from here. Once a sign-in starts it is the whole
 * page, Auni waiting on the owner over the code or the page; the moment an AI can think, first
 * run moves on to the take, Auni awake over the question. Whose login it is and what it costs is
 * one hover away on the title.
 *
 *              (asleep)                   <      (needs you)
 *           Connect your AI                    Sign in to Codex
 *   +--------------------------------+    +------------------+
 *   | [C] Claude Code    ( Sign in ) |    |    ABCD-1234   c |
 *   | [O] Codex          ( Install ) |    +------------------+
 *   +--------------------------------+    ( Copy code and open )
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
  const busy = brains.rows.some(({ task }) => task?.kind === "installing");
  return (
    <FirstRunStage
      mascot={brains.blocked ? "oops" : busy ? "working" : "asleep"}
      title="Connect your AI"
      titleTip={`Auni thinks with your own Claude or ChatGPT login, on ${machine}. It counts toward that plan, and Auni never keeps a copy.`}
    >
      {brains.blocked ? (
        <p role="alert" className="rounded-stage bg-wash px-5 py-4 text-ui text-pretty text-ink">
          {brains.blocked}
        </p>
      ) : (
        <ul
          aria-label="Your AI"
          className="rounded-stage wash-surface px-4 py-1.5 *:not-first:border-t *:not-first:border-hairline"
        >
          {brains.rows.map((item) => (
            <BrainRow key={item.row.id} item={item} machine={machine} />
          ))}
        </ul>
      )}
    </FirstRunStage>
  );
}

/**
 * One AI's sign-in, as the whole page: Auni waits on the owner while the page and its code are
 * theirs to use, and works while the CLI starts or checks what they did. Back stops it and puts
 * the AIs back.
 */
function SigningIn({ item, machine }: { readonly item: Item; readonly machine: string }) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const waiting = task?.kind === "signing-in" && task.view !== null;
  return (
    <FirstRunStage
      mascot={waiting ? "needs-you" : "working"}
      title={`Sign in to ${row.name}`}
      back={
        <BackButton label="Cancel" disabled={asking} onClick={() => run("stop")} />
      }
    >
      {task?.kind === "signing-in" ? (
        <BrainSignIn view={task.view} name={row.name} machine={machine} />
      ) : (
        <p aria-live="polite" className="text-center text-ui text-ink-2">
          Checking your sign-in
        </p>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-center text-caption text-danger">
          {error}
        </p>
      ) : null}
    </FirstRunStage>
  );
}
