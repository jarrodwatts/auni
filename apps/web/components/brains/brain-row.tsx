"use client";

import type { BrainsWire } from "@auni/shared";
import { Check } from "lucide-react";
import { useState, type ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { Button } from "@/components/ui/button";
import { CopyLine } from "@/components/ui/copy-line";
import { useBrainAsk } from "@/lib/data/brains";
import { cn } from "@/lib/utils";

import { BrainSignIn } from "./brain-sign-in";

type Item = BrainsWire["rows"][number];

/** What Auni can be asked to do for a brain: install its CLI, start its sign-in, or stop that. */
type AskKind = "sign-in" | "install" | "stop";

/** A brain's state where no button says it already: one the owner can't fix from here. */
const NOT_READY: Record<"not-installed" | "signed-out" | "expired" | "broken", string> = {
  "not-installed": "Not installed",
  "signed-out": "Not signed in",
  expired: "Sign-in expired",
  broken: "Can't start",
};

/** "your Claude Max subscription" as the start of a line: "Your Claude Max subscription". */
const asStart = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

const time = (at: string) =>
  new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Whether a brain can think now: ready, or resting until its limit resets. */
function brainThinks(row: Item["row"]): boolean {
  return row.state === "ready" || row.state === "resting";
}

/**
 * Asking Auni to do something about one brain, and how that ask went: a press shows at once,
 * and an ask that never reached core says so, in Auni's words.
 */
export function useBrainAction(id: string) {
  const ask = useBrainAsk();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = (kind: AskKind) => {
    setAsking(true);
    setError(null);
    ask({ id, kind })
      .catch(() => setError("Couldn't reach Auni. Try again."))
      .finally(() => setAsking(false));
  };
  return { run, asking, error } as const;
}

/**
 * The one thing to do about a brain, by its row's end: install it, or sign in, or try again
 * after either stopped. Nothing while Auni is already doing something, or when only the owner can
 * (a command in their own terminal).
 */
export function actionFor({
  row,
  task,
  canInstall,
  canSignIn,
}: Item): { readonly label: string; readonly kind: AskKind } | null {
  if (task && task.kind !== "failed") return null;
  if (canInstall) return { label: task ? "Try again" : "Install", kind: "install" };
  if (canSignIn)
    return {
      label: task ? "Try again" : row.state === "expired" ? "Sign in again" : "Sign in",
      kind: "sign-in",
    };
  return null;
}

/**
 * What the row says under the brain's name, only where it says something the button doesn't: a
 * "Not signed in" over Sign in is the same thing twice.
 */
function lineFor(item: Item, hasAction: boolean, machine: string): string | null {
  const { row, task } = item;
  if (task)
    return task.kind === "installing"
      ? `Installing on ${machine}`
      : task.kind === "signing-in"
        ? "Waiting for you"
        : task.kind === "checking"
          ? "Checking your sign-in"
          : null;
  if (row.state === "ready") return row.signedInAs ?? asStart(row.login);
  if (row.state === "resting") return `Limit resets at ${time(row.until)}`;
  return hasAction ? null : NOT_READY[row.state];
}

/**
 * One AI Auni can think with, as one calm row: its mark (its logo, or a neutral tile for one
 * with none) and name, a line only where the state isn't the button's own word, and the one
 * thing to do about it, done from this screen on any device. Auni installs a missing CLI into
 * its own tools folder, and runs the CLI's own sign-in on `machine`, which opens under the row
 * (`BrainSignIn`). Whichever device finishes it, every one sees it land.
 *
 *   [mark]  Codex             ( Sign in )
 *   [mark]  Claude Code          ✓ Ready
 *           jarrod@example.com
 */
export function BrainRow({
  item,
  machine,
  named = true,
}: {
  readonly item: Item;
  readonly machine: string;
  /** Its mark and name lead the row; a brain's own sheet, which wears both above, leaves them out. */
  readonly named?: boolean;
}) {
  const { row, task } = item;
  const { run, asking, error } = useBrainAction(row.id);
  const action = actionFor(item);
  const line = lineFor(item, action !== null, machine);
  const under = named ? "ps-9" : undefined;

  return (
    <li data-testid="brain-row" data-brain={row.id} className="py-1">
      <div className="flex min-h-14 items-center gap-3">
        {named ? <AppMark id={row.id} name={row.name} size={24} /> : null}
        <span className="min-w-0 flex-1">
          {named ? (
            <span className="block truncate text-body font-medium text-ink sm:text-ui">
              {row.name}
            </span>
          ) : null}
          {line ? (
            <span
              aria-live="polite"
              className={cn(
                "line-clamp-2",
                named ? "text-caption text-ink-2" : "text-body font-medium text-ink sm:text-ui",
              )}
            >
              {line}
            </span>
          ) : null}
        </span>
        {brainThinks(row) && !task ? (
          <span className="inline-flex flex-none items-center gap-1 text-caption font-medium text-ink">
            <Check aria-hidden className="size-3.5" />
            Ready
          </span>
        ) : action ? (
          <Button
            className="flex-none"
            disabled={asking}
            aria-busy={asking}
            onClick={() => run(action.kind)}
          >
            {action.label}
          </Button>
        ) : null}
      </div>

      {task?.kind === "signing-in" ? (
        <div className={cn("pt-2 pb-2", under)}>
          <BrainSignIn view={task.view} name={row.name} machine={machine} />
          <div className="mt-1 flex justify-center">
            <Button variant="ghost" size="sm" disabled={asking} onClick={() => run("stop")}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        brainNotes(item, machine, cn("pb-2", under))
      )}
      {error ? (
        <p role="alert" className={cn("pb-2 text-caption text-danger", under)}>
          {error}
        </p>
      ) : null}
    </li>
  );
}

/**
 * What a brain's row says under it, or null where there's nothing: why its last try stopped, in
 * the CLI's words; the commands only the owner can run, in a terminal on `machine`; or what's
 * broken.
 */
export function brainNotes(item: Item, machine: string, className?: string): ReactNode {
  const { row, task } = item;
  // What only the owner can do, in a terminal on this computer: one command a line.
  const commands =
    !task && !actionFor(item) && "fix" in row && row.state !== "broken"
      ? row.fix.split(", then ")
      : [];
  if (task?.kind === "failed")
    return <p className={cn("text-caption text-ink", className)}>{task.said}</p>;
  if (commands.length > 0)
    return (
      <div className={cn("flex flex-col gap-1.5 pt-1", className)}>
        <span className="text-caption text-ink-2">
          Run {commands.length > 1 ? "these" : "this"} in a terminal on {machine}
        </span>
        {commands.map((command) => (
          <CopyLine key={command} value={command} command />
        ))}
      </div>
    );
  if (row.state === "broken" && !task)
    return <p className={cn("text-caption text-ink-2", className)}>{row.fix}</p>;
  return null;
}
