import {
  startedChatWireSchema,
  type ModelSelectionWire,
  type StartChatRequest,
  type ThreadActMode,
  type ThreadId,
} from "@auni/shared";

import { chatHref } from "@/lib/app-links";
import { CoreApiError, requestCore } from "@/lib/core";
import { toThread } from "@/lib/data/threads";
import type { Thread } from "@/lib/data/views";

/** Every conversation in Auni is a thread at `/app/chat/:id`. */

export function threadHref(thread: Pick<Thread, "id">): string {
  return chatHref(thread.id);
}

/** What the new take's box was set to when it was sent: its AI, and what it may spend unasked. */
export interface StartChatOptions {
  readonly modelSelection?: ModelSelectionWire | null;
  /** Ask first unless the owner turned Auto on in the box, within `budgetUsd` dollars. */
  readonly spending?: { readonly actMode: ThreadActMode; readonly budgetUsd: string };
}

/**
 * Neither ask to start a chat was answered with it: core may have made it all the same, and the
 * same words sent again (the same ids, see start-ids.ts) open it, or start it now if it wasn't.
 */
export class StartUnconfirmed extends Error {
  constructor(cause: unknown) {
    super("The chat's start wasn't confirmed.", { cause });
    this.name = "StartUnconfirmed";
  }
}

/**
 * A new thread with Auni, made with its first message: titled by it, with any starting settings,
 * and that message's turn queued. A lost answer or a server fault may still have made it, so it's
 * asked for once more, which core makes once (the same ids), and failing again it's unconfirmed;
 * a refusal comes back at once.
 */
export async function startChat(
  start: { readonly id: ThreadId; readonly messageId: string; readonly text: string },
  options?: StartChatOptions,
): Promise<{ readonly thread: Thread; readonly keyKeptOut: boolean }> {
  // A start that names none (search's Ask Auni) is Ask first.
  const spending = options?.spending ?? { actMode: "ask_first", budgetUsd: "0" };
  const body: StartChatRequest = {
    id: start.id,
    messageId: start.messageId as StartChatRequest["messageId"],
    text: start.text,
    ...(options?.modelSelection ? { modelSelection: options.modelSelection } : {}),
    // Said always: a start sent again finds the chat its first try made, which core then
    // lowers to what this one says, Ask first or a lower budget, and never raises.
    actMode: spending.actMode,
    ...(spending.actMode === "within_limits" ? { budgetUsd: spending.budgetUsd } : {}),
  };
  const ask = () => requestCore("places/chat", { method: "POST", body: JSON.stringify(body) });
  const answer = await ask().catch((error: unknown) => {
    if (error instanceof CoreApiError && error.status < 500) throw error;
    // The first may have gone through, so even a refusal now proves nothing.
    return ask().catch((again: unknown) => {
      throw new StartUnconfirmed(again);
    });
  });
  const { thread, keyKeptOut } = startedChatWireSchema.parse(answer);
  return { thread: toThread(thread), keyKeptOut: keyKeptOut === true };
}
