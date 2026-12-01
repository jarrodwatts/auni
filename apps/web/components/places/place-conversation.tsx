"use client";

import type { ThreadId } from "@auni/shared";

import { COMPOSER_DOCK_CLASS_NAME, ComposerStandin } from "@/components/app/composer-shell";
import { TRANSCRIPT_COLUMN_CLASS_NAME } from "@/components/app/conversation-history-preview";
import { ThreadPane } from "@/components/app/thread-pane";
import { TimelineSkeleton } from "@/components/ui/skeleton";

/** A thread's conversation, or its shape while its thread resolves. */
export function PlaceConversation({
  threadId,
  placeholder,
}: {
  readonly threadId: ThreadId | null;
  readonly placeholder: string;
}) {
  if (threadId) return <ThreadPane key={threadId} threadId={threadId} placeholder={placeholder} />;
  return (
    <div className="flex min-h-0 flex-1 flex-col px-0 sm:px-5 sm:pb-4 lg:px-8 lg:pb-5">
      <div className="min-h-0 flex-1 overflow-hidden" data-timeline-loading="true">
        <div className={TRANSCRIPT_COLUMN_CLASS_NAME}>
          <TimelineSkeleton />
        </div>
      </div>
      <div className={COMPOSER_DOCK_CLASS_NAME}>
        <ComposerStandin pill placeholder={placeholder} />
      </div>
    </div>
  );
}
