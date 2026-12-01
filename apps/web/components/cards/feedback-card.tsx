"use client";

import type { CardWire } from "@auni/shared";
import { Blocks, Bug, Lightbulb } from "lucide-react";
import { useId, useState } from "react";

import { FeedbackBody } from "@/components/feedback/feedback-body";
import { Button } from "@/components/ui/button";

const ICON = { app: Blocks, bug: Bug, idea: Lightbulb } as const;

/**
 * Auni offering to pass something on to its maintainers: an app the owner wished for, a bug, an
 * idea. It waits on no one and moves nothing, so it isn't a receipt: it is an offer, quiet words
 * under the answer with its glyph ("Ask for a Kintsu app"), a pill only when pointed at. What
 * would be posted, and the way to post it, open under it (see FeedbackBody, which posts nothing
 * itself).
 */
export function FeedbackCard({
  card,
}: {
  readonly card: Extract<CardWire, { readonly kind: "feedback" }>;
}) {
  const { feedback } = card;
  const Icon = ICON[feedback.kind];
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className="my-1 flex min-w-0 flex-col items-start gap-2">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
        className="max-w-full text-ink-2 hover:text-ink data-[state=open]:text-ink aria-expanded:text-ink"
      >
        <Icon aria-hidden className="size-4" strokeWidth={2} />
        <span className="truncate">{feedback.heading}</span>
      </Button>
      {open ? (
        <div id={bodyId} className="w-full rounded-field bg-wash p-4">
          <p className="mb-3 text-ui text-pretty text-ink-2">{feedback.why}</p>
          <FeedbackBody feedback={feedback} />
        </div>
      ) : null}
    </div>
  );
}
