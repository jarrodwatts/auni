"use client";

import type { ThreadActMode, ThreadId } from "@auni/shared";
import type { ComponentProps } from "react";
import { toast } from "sonner";

import { AutonomyPicker } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { ModelPicker } from "@/components/app/model-picker";
import { useChangeThread, useSpendingUnsaved, useThread } from "@/components/app/use-threads";
import { useThreadState } from "@/components/portfolio/use-portfolio";

/**
 * A chat's box: one line at rest, the words and Send, the same box a new take's is, with the same
 * two chips in the same places, so each setting has one home wherever the owner writes: what the
 * chat may spend (Ask first, or Auto and its budget) and which AI answers. They come in beside
 * Send once the owner is in the box (`data-reveal`, composer.css), and always while the chat is
 * on Auto, the setting that isn't the default being the one the box says at rest. An archived
 * chat offers only Restore. While a card waits docked on the box, the box is only the words and
 * Send: the card is the thing to decide, and a question about it the thing to write. Send waits
 * while a change to what the chat may spend is being saved: a message sent first ran under the
 * Spending the owner had just left, Auto buying with no sheet while the chip said Ask first
 * (2026-12-01 review). One whose change didn't save stays in the box, unsent, and the chip goes
 * back to what core has.
 */
export function ChatComposer({
  threadId,
  quiet = false,
  ...box
}: Omit<ComponentProps<typeof Composer>, "controls"> & {
  readonly threadId: ThreadId;
  /** A card waits docked on the box: no controls beside the words. */
  readonly quiet?: boolean;
}) {
  const unsaved = useSpendingUnsaved(threadId);
  const thread = useThread(threadId);
  const disabled = box.disabled || box.sendDisabled;
  return (
    <Composer
      {...box}
      controls={
        quiet || !thread || thread.archived ? undefined : (
          <>
            <span data-reveal="" className="items-center">
              <ChatSpending threadId={threadId} disabled={disabled} />
            </span>
            <span data-reveal="" className="items-center">
              <ChatModel threadId={threadId} disabled={disabled} />
            </span>
          </>
        )
      }
      sendDisabled={box.sendDisabled || unsaved}
    />
  );
}

/**
 * What a chat may spend on its own, as the box's chip: what it may spend now, what Auto has left,
 * and a change saved to the chat at once (a toast if it didn't save). Its sheet hangs over the
 * box.
 */
function ChatSpending({
  threadId,
  disabled = false,
}: {
  readonly threadId: ThreadId;
  readonly disabled?: boolean;
}) {
  const thread = useThread(threadId);
  const changeThread = useChangeThread();
  const state = useThreadState(threadId);
  if (!thread) return null;
  return (
    <AutonomyPicker
      shortcut
      box="over"
      disabled={disabled}
      actMode={thread.actMode}
      budgetUsd={thread.budgetUsd}
      freeBudgetUsd={state.data?.freeBudgetUsd ?? null}
      threadTitle={thread.title}
      onChange={(next: { readonly actMode: ThreadActMode; readonly budgetUsd?: string }) =>
        void changeThread(threadId, next).catch(() =>
          toast.error("Couldn’t save what this chat may spend. Nothing changed. Try again."),
        )
      }
    />
  );
}

/**
 * Which AI answers in a chat and how hard it thinks, as the box's chip, the same one a new take's
 * box has. A pick saves to the chat.
 */
function ChatModel({
  threadId,
  disabled = false,
}: {
  readonly threadId: ThreadId;
  readonly disabled?: boolean;
}) {
  const thread = useThread(threadId);
  const changeThread = useChangeThread();
  if (!thread) return null;
  return (
    <ModelPicker
      shortcut
      box="over"
      disabled={disabled}
      value={thread.modelSelection}
      onChange={(modelSelection) =>
        void changeThread(threadId, { modelSelection }).catch(() =>
          toast.error("Couldn’t save that model choice. Try again."),
        )
      }
    />
  );
}
