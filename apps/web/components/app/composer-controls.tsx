"use client";

import type { ThreadId } from "@auni/shared";
import { Brain } from "lucide-react";
import type { ComponentProps } from "react";
import { toast } from "sonner";

import { AutonomyPicker } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { ModelChoices, useModelName } from "@/components/app/model-picker";
import { useChangeThread, useSpendingUnsaved, useThread } from "@/components/app/use-threads";
import { FoldRow } from "@/components/places/pane-sections";
import { useThreadState } from "@/components/portfolio/use-portfolio";

/**
 * A chat's box: one line at rest, the words and Send, as a new take's is. What the chat may spend
 * is the same chip in the same place as a new take's box: Ask first beside Send once the owner is
 * in the box (`data-reveal`, composer.css), Auto always, as the bolt and its word, the setting
 * that isn't the default being the one the box says at rest. Which AI answers is in the chat's
 * details (ChatModel), and an archived chat offers only Restore. While a card waits docked on the
 * box, the box is only the words and Send: the card is the thing to decide, and a question about
 * it the thing to write. Send waits while a change to what the chat may spend is being saved: a
 * message sent first ran under the Spending the owner had just left, Auto buying with no sheet
 * while the chip said Ask first (2026-12-01 review). One whose change didn't save stays in the
 * box, unsent, and the chip goes back to what core has.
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
  return (
    <Composer
      {...box}
      controls={
        quiet || !thread || thread.archived ? undefined : (
          <span data-reveal="" className="items-center">
            <ChatSpending threadId={threadId} disabled={box.disabled || box.sendDisabled} />
          </span>
        )
      }
      sendDisabled={box.sendDisabled || unsaved}
    />
  );
}

/**
 * What a chat may spend on its own (Ask first, or Auto), its mark and its word, as the box's chip,
 * its one place, as a new take's is: its sheet hangs over the box. Its word never repeats the
 * budget: the sheet and the details' meter say it. It saves to the chat at once.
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
 *       ====== ====== ====== ------ ------
 */
export function ChatModel({ threadId }: { readonly threadId: ThreadId }) {
  const thread = useThread(threadId);
  const changeThread = useChangeThread();
  const name = useModelName(thread?.modelSelection);
  if (!name) return null;
  return (
    <FoldRow mark={<Brain />} label="AI" end={name} quiet>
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
