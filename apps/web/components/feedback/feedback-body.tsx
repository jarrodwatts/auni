"use client";

import { feedbackPost, feedbackSearchUrl, type Feedback, type FeedbackPost } from "@auni/shared";
import { ArrowUpRight, Check, ChevronDown, Copy, Lock } from "lucide-react";
import { useState } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Feedback the owner posts themselves, from their own GitHub account: what it would post, and
 * the buttons that open GitHub's form with it filled in, or copy it. Nothing is sent from here.
 * Whatever could point at their wallet is a tick they make, off until they do, with what it
 * would show said beside it and its exact words a tap away. A card in the chat
 * (`FeedbackBody`) and the report the owner starts themselves (`report-dialog.tsx`, which puts
 * the buttons on its footer band) share it.
 */
export interface FeedbackDraft {
  readonly feedback: Feedback;
  /** The optional parts the owner ticked, by field. */
  readonly ticked: ReadonlySet<string>;
  readonly tick: (field: string) => void;
  /** What would be posted, as ticked now. */
  readonly post: FeedbackPost;
  /** GitHub's form has been opened in the browser. */
  readonly opened: boolean;
  readonly open: () => void;
  readonly copied: boolean;
  /** The browser refused to copy, so GitHub's form is the way. */
  readonly blocked: boolean;
  readonly copy: () => void;
}

export function useFeedbackDraft(feedback: Feedback): FeedbackDraft {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [opened, setOpened] = useState(false);
  const clipboard = useClipboardCopy();
  const post = feedbackPost(feedback, ticked);
  return {
    feedback,
    ticked,
    tick: (field) => setTicked((before) => flipped(before, field)),
    post,
    opened,
    open: () => {
      window.open(post.url, "_blank", "noopener,noreferrer");
      setOpened(true);
    },
    copied: clipboard.copiedValue === post.text,
    blocked: clipboard.blocked,
    copy: () => clipboard.copy(post.text),
  };
}

function flipped(set: ReadonlySet<string>, field: string): Set<string> {
  const next = new Set(set);
  if (!next.delete(field)) next.add(field);
  return next;
}

/**
 * What will be posted, as T3 Code's info block: the issue's title, then each thing it says; each
 * optional part as a tick; and the one line that says what never goes in.
 */
export function FeedbackPosted({ draft }: { readonly draft: FeedbackDraft }) {
  const { feedback, ticked, post } = draft;
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  // The title already says a part that is its own last words (an idea, what happened).
  const rows = feedback.always.filter(({ value }) => !feedback.title.endsWith(value));
  return (
    <div className="flex flex-col gap-4" data-testid="feedback" data-kind={feedback.kind}>
      <div className="rounded-control border border-border/70 bg-background/55 p-3">
        <p className="text-ui font-medium text-pretty text-ink">{feedback.title}</p>
        {rows.length > 0 ? (
          <dl className="mt-2 flex flex-col gap-1.5">
            {rows.map((part) => (
              <div
                key={part.field}
                className="grid grid-cols-[minmax(0,2fr)_minmax(0,5fr)] gap-x-3 text-caption"
              >
                <dt className="text-muted-foreground">{part.label}</dt>
                <dd className="min-w-0 text-pretty text-ink wrap-anywhere">
                  {part.reads ?? part.value}
                  {/* The owner's words first; what is posted is the maintainers' name for it. */}
                  {part.reads ? (
                    <span className="block text-muted-foreground">Posted as {part.value}</span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      {feedback.optional.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {feedback.optional.map((part) => {
            const on = ticked.has(part.field);
            const seen = shown.has(part.field);
            return (
              <li key={part.field}>
                <AutoHeight>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => draft.tick(part.field)}
                    className="flex w-full items-start gap-2.5 rounded-control text-left focus-ring"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex size-4 flex-none items-center justify-center rounded-item border transition-colors duration-150",
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-field-edge bg-field",
                      )}
                    >
                      {on ? <Check className="size-3" strokeWidth={2.25} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-ui font-medium text-ink">
                        Also post {lowerFirst(part.label)}
                      </span>
                      <span className="block text-caption text-muted-foreground">
                        {part.warning}
                      </span>
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="micro"
                    aria-expanded={seen}
                    onClick={() => setShown((before) => flipped(before, part.field))}
                    className="mt-1 ml-[22px]"
                  >
                    {seen ? "Hide it" : "Exactly what it posts"}
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        "size-3 transition-transform duration-150",
                        seen && "rotate-180",
                      )}
                    />
                  </Button>
                  {seen ? (
                    <p className="mt-1 ml-[26px] border-l-2 border-border pl-3 text-caption whitespace-pre-wrap text-ink wrap-anywhere">
                      {part.value}
                    </p>
                  ) : null}
                </AutoHeight>
              </li>
            );
          })}
        </ul>
      ) : null}
      {ticked.size === 0 ? (
        <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Lock aria-hidden className="size-3.5 flex-none" />
          No amounts, addresses or keys
        </p>
      ) : null}
      {post.cut ? (
        <p className="text-caption text-muted-foreground">
          Too long for GitHub&apos;s form, so it gets a shorter copy. Copy has all of it.
        </p>
      ) : null}
      {draft.opened ? (
        <p role="status" className="text-caption text-muted-foreground">
          Press Submit on GitHub to post it.
        </p>
      ) : null}
      {draft.blocked ? (
        <p role="alert" className="text-caption text-muted-foreground">
          Copying was blocked, so GitHub&apos;s form is the way to post it.
        </p>
      ) : null}
    </div>
  );
}

/** "See if someone already asked": the issues open already that say the same thing. */
function FeedbackSearch({ feedback }: { readonly feedback: Feedback }) {
  return (
    <Button
      variant="link"
      size="micro"
      className="h-auto px-0 text-caption text-muted-foreground"
      onClick={() => window.open(feedbackSearchUrl(feedback), "_blank", "noopener,noreferrer")}
    >
      See if someone already asked
      <ArrowUpRight aria-hidden className="size-3" />
    </Button>
  );
}

/** Copy, then the strong action: open GitHub's form, filled in. */
export function FeedbackActions({
  draft,
  size,
}: {
  readonly draft: FeedbackDraft;
  readonly size?: "sm" | "md";
}) {
  return (
    <>
      <Button variant="outline" size={size} onClick={draft.copy}>
        {draft.copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {draft.copied ? "Copied" : "Copy"}
      </Button>
      <Button size={size} onClick={draft.open}>
        {draft.opened ? "Open again" : "Open on GitHub"}
        <ArrowUpRight aria-hidden />
      </Button>
    </>
  );
}

/** Feedback as a card under Auni's reply: what it posts, then its buttons on a row. */
export function FeedbackBody({ feedback }: { readonly feedback: Feedback }) {
  const draft = useFeedbackDraft(feedback);
  return (
    <div className="flex flex-col gap-4">
      <FeedbackPosted draft={draft} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="me-auto">
          <FeedbackSearch feedback={feedback} />
        </span>
        <FeedbackActions draft={draft} size="sm" />
      </div>
    </div>
  );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
