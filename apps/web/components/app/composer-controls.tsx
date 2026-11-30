"use client";

import type { ThreadId } from "@auni/shared";
import { toast } from "sonner";

import { AutonomyPicker } from "@/components/app/autonomy-picker";
import { ModelPicker } from "@/components/app/model-picker";
import { useChangeThread, useThreads } from "@/components/app/use-threads";
import { useThreadState } from "@/components/portfolio/use-portfolio";

/**
 * A chat's controls in its box, as T3 sets them before Send: what it may spend on its own (Ask
 * first, or Auto and its budget), then which AI answers and how hard it thinks. Each saves to the
 * chat at once.
 */
export function ChatComposerControls({
  threadId,
  disabled = false,
}: {
  readonly threadId: ThreadId;
  readonly disabled?: boolean;
}) {
  const { threads } = useThreads();
  const thread = threads.find(({ id }) => id === threadId);
  const changeThread = useChangeThread();
  const state = useThreadState(threadId);

  return (
    <>
      {thread ? (
        <AutonomyPicker
          shortcut
          actMode={thread.actMode}
          budgetUsd={thread.budgetUsd}
          freeBudgetUsd={state.data?.freeBudgetUsd ?? null}
          threadTitle={thread.title}
          disabled={disabled}
          onChange={(next) =>
            void changeThread(threadId, next).catch(() =>
              toast.error("Couldn't save what this chat may spend. Nothing changed. Try again."),
            )
          }
        />
      ) : null}
      <ModelPicker
        shortcut
        value={thread?.modelSelection}
        disabled={disabled}
        onChange={(modelSelection) =>
          void changeThread(threadId, { modelSelection }).catch(() =>
            toast.error("Couldn't save that model choice. Try again."),
          )
        }
      />
    </>
  );
}
