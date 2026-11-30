import type { ReactNode } from "react";

import { Conversation, ConversationContent } from "@/components/ai-elements/conversation";

/**
 * The chat's lane, shared so a stand-in and the live thread line up to the pixel: T3 Code's 46rem
 * column, 12px from a phone's edges, opening 24px down so the header's fade covers nothing at rest.
 */
export const TRANSCRIPT_COLUMN_CLASS_NAME =
  "relative mx-auto w-full max-w-[46rem] px-3 pt-6 sm:px-0";

/** A transcript nothing arrives in, drawn in the same frame the live thread will be. */
export function ConversationHistoryPreview({ children }: { readonly children: ReactNode }) {
  return (
    <Conversation>
      <ConversationContent className={TRANSCRIPT_COLUMN_CLASS_NAME}>{children}</ConversationContent>
    </Conversation>
  );
}
