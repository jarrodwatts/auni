"use client";

import type { CardWire } from "@auni/shared";
import { Blocks, Bug, Lightbulb } from "lucide-react";
import { useId, useState } from "react";

import { FeedbackBody } from "@/components/feedback/feedback-body";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useWishHeld } from "./app-wishes";
import styles from "./money/money-card.module.css";

type FeedbackCardWire = Extract<CardWire, { readonly kind: "feedback" }>;

const ICON = { app: Blocks, bug: Bug, idea: Lightbulb } as const;

/**
 * Auni offering to pass something on to its maintainers: an app the owner wished for, a bug, an
 * idea. It waits on no one and moves nothing, so it isn't a receipt: it is an offer, quiet words
 * under the answer with its glyph ("Ask for a Kintsu app"), a pill only when pointed at. An app
 * wished for after a move made without it is drawn in that move's receipt instead, while it is on
 * screen (app-wishes.ts). What would be posted, and the way to post it, open under it (see
 * FeedbackBody, which posts nothing itself).
 */
export function FeedbackCard({ card }: { readonly card: FeedbackCardWire }) {
  const held = useWishHeld(card);
  // Held, it marks its place, so a turn holding nothing else gives up its room.
  return held ? <span hidden className={styles.heldWish} /> : <FeedbackOffer card={card} />;
}

/**
 * The offer itself: its words, opening to what would be posted. Inside a receipt (`inside`), its
 * glyph lines up with the receipt's words and what opens is lifted out of the receipt's wash.
 */
export function FeedbackOffer({
  card,
  inside = false,
}: {
  readonly card: FeedbackCardWire;
  readonly inside?: boolean;
}) {
  const { feedback } = card;
  const Icon = ICON[feedback.kind];
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className={cn("flex min-w-0 flex-col items-start gap-2", !inside && "my-1")}>
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
        className={cn(
          "max-w-full text-ink-2 hover:text-ink aria-expanded:text-ink",
          inside && "-ms-4 sm:-ms-3.5",
        )}
      >
        <Icon aria-hidden className="size-4" strokeWidth={2} />
        <span className="truncate">{feedback.heading}</span>
      </Button>
      {open ? (
        <div
          id={bodyId}
          className={cn("w-full rounded-field p-4", inside ? "bg-raised" : "bg-wash")}
        >
          <p className="mb-3 text-ui text-pretty text-ink-2">{feedback.why}</p>
          <FeedbackBody feedback={feedback} />
        </div>
      ) : null}
    </div>
  );
}
