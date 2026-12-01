"use client";

import type { ThreadId } from "@auni/shared";
import { Brain } from "lucide-react";
import type { ComponentProps } from "react";
import { toast } from "sonner";

import { AutonomyPicker } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { ModelChoices, useModelName } from "@/components/app/model-picker";
import { useChangeThread, useSpendingUnsaved, useThreads } from "@/components/app/use-threads";
import { FoldRow } from "@/components/places/pane-sections";
import { useThreadState } from "@/components/portfolio/use-portfolio";

/**
 * A chat's box: one line at rest, its one control (what the chat may spend on its own, as its
 * mark) by Send; which AI answers is in the chat's details (ChatModel). While a card waits
 * docked on it, the box is only the words and Send: the card is the thing to decide, and a
 * question about it the thing to write. Send waits while a change to what the chat may spend is
 * being saved: a message sent first ran under the Spending the owner had just left, Auto buying
 * with no sheet while the chip said Ask first (2026-12-01 review). One whose change didn't save
 * stays in the box, unsent, and the chip goes back to what core has.
 */
export function ChatComposer({
  threadId,
  quiet = false,
  ...box
}: Omit<ComponentProps<typeof Composer>, "controls" | "pill"> & {
  readonly threadId: ThreadId;
  /** A card waits docked on the box: no controls beside the words. */
  readonly quiet?: boolean;
}) {
  const unsaved = useSpendingUnsaved(threadId);
  return (
    <Composer
      {...box}
      pill
      controls={
        quiet ? undefined : (
          <ChatSpending threadId={threadId} disabled={box.disabled || box.sendDisabled} />
        )
      }
      sendDisabled={box.sendDisabled || unsaved}
    />
  );
}

/**
 * What a chat may spend on its own (Ask first, or Auto and its budget), as the box's one chip,
 * its mark alone. It saves to the chat at once.
 */
function ChatSpending({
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
  if (!thread) return null;
  return (
    <AutonomyPicker
      shortcut
      bare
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
  );
}

/**
 * Which AI answers in a chat and how hard it thinks, as a row of its details: "AI" and the
 * model's name, folding open in place to the same choices a new take's sheet has, as the
 * details' other rows open (FoldRow), never a second sheet over them. A pick saves to the chat.
 *
 *   (b) AI                    Opus  v
 *       Opus                        ✓
 *       Sonnet
 *       Effort  High
 *       .-----.----(o)----.-----.
 */
export function ChatModel({ threadId }: { readonly threadId: ThreadId }) {
  const { threads } = useThreads();
  const thread = threads.find(({ id }) => id === threadId);
  const changeThread = useChangeThread();
  const name = useModelName(thread?.modelSelection);
  if (!name) return null;
  return (
    <FoldRow mark={<Brain />} label="AI" end={name}>
      {/* The choices' words under the row's own ("AI"), their tick under its chevron. */}
      <div className="ps-[42px] pe-1 pb-2">
        <ModelChoices
          value={thread?.modelSelection}
          onChange={(modelSelection) =>
            void changeThread(threadId, { modelSelection }).catch(() =>
              toast.error("Couldn't save that model choice. Try again."),
            )
          }
        />
      </div>
    </FoldRow>
  );
}
