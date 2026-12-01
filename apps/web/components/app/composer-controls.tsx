"use client";

import type { ThreadId } from "@auni/shared";
import type { ComponentProps } from "react";
import { toast } from "sonner";

import { AutonomyPicker } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { ModelPicker } from "@/components/app/model-picker";
import { useChangeThread, useSpendingUnsaved, useThreads } from "@/components/app/use-threads";
import { useThreadState } from "@/components/portfolio/use-portfolio";

/**
 * A chat's box, with its controls before Send. Send waits while a change to what the chat may
 * spend is being saved: a message sent first ran under the Spending the owner had just left, Auto
 * buying with no sheet while the chip said Ask first (2026-12-01 review). One whose change
 * didn't save stays in the box, unsent, and the chip goes back to what core has.
 */
export function ChatComposer({
  threadId,
  ...box
}: Omit<ComponentProps<typeof Composer>, "controls"> & { readonly threadId: ThreadId }) {
  const unsaved = useSpendingUnsaved(threadId);
  return (
    <Composer
      {...box}
      controls={
        <ChatComposerControls threadId={threadId} disabled={box.disabled || box.sendDisabled} />
      }
      sendDisabled={box.sendDisabled || unsaved}
    />
  );
}

/**
 * A chat's controls in its box, from the row's start: what it may spend on its own (Ask first, or
 * Auto and its budget), then which AI answers and how hard it thinks. Each saves to the chat at
 * once.
 */
function ChatComposerControls({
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
          box="over"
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
