"use client";

import type { CardWire } from "@auni/shared";
import { Blocks, Bug, Lightbulb } from "lucide-react";

import { FeedbackBody } from "@/components/feedback/feedback-body";

import { QuietRow } from "./dock/receipt-row";

const ICON = { app: Blocks, bug: Bug, idea: Lightbulb } as const;

/**
 * Auni offering to pass something on to its maintainers: an app the owner wished for, a bug, an
 * idea. It waits on no one, so it is a quiet row in the thread; what would be posted, and the
 * way to post it, open under it (see FeedbackBody, which posts nothing itself).
 */
export function FeedbackCard({
  card,
}: {
  readonly card: Extract<CardWire, { readonly kind: "feedback" }>;
}) {
  const { feedback } = card;
  const Icon = ICON[feedback.kind];
  return (
    <QuietRow
      icon="none"
      mark={
        <span className="flex size-[18px] flex-none items-center justify-center rounded-full bg-glyph-plate text-glyph-ink">
          <Icon aria-hidden className="size-3" strokeWidth={2.25} />
        </span>
      }
      title={feedback.heading}
      more={
        <div className="flex flex-col gap-3">
          <p className="text-caption text-pretty text-muted-foreground">{feedback.why}</p>
          <FeedbackBody feedback={feedback} />
        </div>
      }
    />
  );
}
