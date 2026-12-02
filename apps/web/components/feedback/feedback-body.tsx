"use client";

import {
  APP_LISTINGS,
  feedbackPost,
  feedbackSearchUrl,
  type Feedback,
  type FeedbackPost,
} from "@auni/shared";
import { ArrowUpRight, Check, ChevronDown, Copy, Info } from "lucide-react";
import { useState } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { Auni } from "@/components/brand/auni";
import { hasMark } from "@/components/integrations/integration-mark";
import { AutoHeight } from "@/components/motion/auto-height";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Feedback the owner posts themselves, from their own GitHub account: what it would post, and
 * the buttons that open GitHub's form with it filled in, or copy it. Nothing is sent from here.
 * Whatever could point at their wallet is a tick they make, off until they do, with what it
 * would show said beside it and its exact words a tap away. A card in the chat
 * (`FeedbackBody`) and the report the owner starts themselves (`report-dialog.tsx`, which puts
 * the button at its foot) share it.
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
 * The words GitHub's list sorts an issue by, which core puts before its subject ("Bug: " and the
 * app, apps/core/src/feedback.ts): posted as they are, and left off where the owner reads the
 * issue, since the sheet or card around it already says which kind it is.
 */
const KIND_PREFIX = /^(?:Bug|Idea|App request): /u;

/**
 * What will be posted, as the issue itself. In the chat's card (`FeedbackBody`), a small wash
 * preview: the app it's about as its logo and name, or its subject, with Auni's version at its
 * end (its build one hover away), then each other thing it says, quiet. In the report sheet
 * (`centred`), what it's about as a hero instead: its logo over its name (for a report about Auni,
 * Auni itself, free and at rest, never a tile), and the name with an (i) after it, the two one
 * tap or hover from what the issue holds and what it never does, since GitHub's form shows it
 * all again before anything is posted; any other thing it says sits under it, quiet. Anything
 * that could point at the owner's wallet (a screen reader hears that none of it goes, while
 * nothing is ticked) is a tick under it, off until the owner makes it.
 *
 *   card:  +-------------------------------------+      sheet:       (logo)
 *          | (logo)  The app              0.3.0  |                The app (i)
 *          +-------------------------------------+
 */
export function FeedbackPosted({
  draft,
  centred = false,
}: {
  readonly draft: FeedbackDraft;
  readonly centred?: boolean;
}) {
  const { feedback, ticked, post } = draft;
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const named = feedback.always.find(({ field }) => field === "app")?.value;
  const app = APP_LISTINGS.find(({ name }) => name === named);
  const marked = app !== undefined && hasMark(app.id);
  // The title already says a part that is its own last words (an idea, what happened); the mark
  // says the app.
  const rows = feedback.always.filter(
    ({ field, value }) =>
      field !== "version" && !(field === "app" && marked) && !feedback.title.endsWith(value),
  );
  const version = feedback.always.find(({ field }) => field === "version");
  const subject = feedback.title.replace(KIND_PREFIX, "");
  const unsaid =
    ticked.size === 0 ? (
      // What the issue holds is all shown; a screen reader hears that nothing else goes.
      <span className="sr-only">. No amounts, addresses or keys.</span>
    ) : null;
  const facts =
    rows.length > 0 ? (
      <dl className="flex flex-col gap-0.5 text-caption text-ink-2">
        {rows.map((part) => (
          <div key={part.field} className="flex min-w-0 flex-wrap gap-x-1.5">
            <dt>{part.label}</dt>
            <dd className="min-w-0 text-pretty wrap-anywhere text-ink">
              {part.reads ?? part.value}
              {/* The owner's words first; what is posted is the maintainers' name for it. */}
              {part.reads ? <span className="block text-ink-2">Posted as {part.value}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    ) : null;
  return (
    <div className="flex flex-col gap-4" data-testid="feedback" data-kind={feedback.kind}>
      {centred ? (
        <>
          <div className="flex flex-col items-center gap-3 pt-2 text-center">
            {/* A report about Auni itself names no app: Auni, as itself, leads it. */}
            {marked || named ? <AppMark id={marked ? app.id : ""} size={48} /> : <Auni size={48} />}
            {/* The name and its (i) are one thing to tap or point at, a pill 44px tall round
                both, the (i)'s width again before the name so the name stays on the hero's axis. */}
            <Tip tip={<Holds parts={feedback.always} ticked={ticked.size > 0} />}>
              <div
                tabIndex={0}
                className="group/holds -my-2 flex min-h-11 max-w-full items-center gap-1.5 rounded-full px-3 transition-colors duration-150 ease-standard focus-ring hover:bg-hover"
              >
                <span aria-hidden className="size-4 flex-none" />
                <h3 className="min-w-0 text-title text-balance text-ink">
                  <span className="sr-only">GitHub issue: </span>
                  {subject}
                  {unsaid}
                </h3>
                <Info
                  aria-hidden
                  className="size-4 flex-none text-ink-3 transition-colors duration-150 group-hover/holds:text-ink-2"
                />
                <span className="sr-only">What it posts</span>
              </div>
            </Tip>
          </div>
          {facts ? <div className="rounded-stage bg-wash px-4 py-3.5">{facts}</div> : null}
        </>
      ) : (
        <div className="min-w-0 rounded-stage bg-wash px-4 py-3.5">
          <p className="flex min-w-0 items-center gap-3 text-body font-medium text-pretty text-ink sm:text-ui">
            {marked ? <AppMark id={app.id} size={24} /> : null}
            <span className="min-w-0 flex-1">
              <span className="sr-only">GitHub issue: </span>
              {subject}
            </span>
            {version ? (
              // "0.3.0 (c1f6b3fcd)": the release shown as any row's value (a version is no
              // address, so Geist, in even figures), its build in the tip; both are posted.
              <Tip tip={`${version.label}: ${version.value}`}>
                <span className="flex-none text-body font-normal text-ink-2 tabular-nums sm:text-ui">
                  <span className="sr-only">{version.label}: </span>
                  {version.value.split(" ")[0]}
                </span>
              </Tip>
            ) : null}
          </p>
          {unsaid}
          {facts ? <div className="mt-2">{facts}</div> : null}
        </div>
      )}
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
                    className="flex w-full items-start gap-3 rounded-field text-left focus-ring"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex size-5 flex-none items-center justify-center rounded-full transition-colors duration-150",
                        on ? "bg-auni text-paper" : "bg-wash ring-1 ring-ink-3 ring-inset",
                      )}
                    >
                      {on ? <Check className="size-3" strokeWidth={2.5} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-medium text-ink sm:text-ui">
                        Also post {lowerFirst(part.label)}
                      </span>
                      <span className="block text-caption text-ink-2">{part.warning}</span>
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="xs"
                    aria-expanded={seen}
                    onClick={() => setShown((before) => flipped(before, part.field))}
                    className="mt-1 ml-5 text-ink-2"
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
                    <p className="mt-1 ml-8 rounded-field bg-wash px-3 py-2 font-mono text-caption whitespace-pre-wrap text-ink wrap-anywhere">
                      {part.value}
                    </p>
                  ) : null}
                </AutoHeight>
              </li>
            );
          })}
        </ul>
      ) : null}
      {post.cut ? (
        <p className="text-caption text-ink-2">
          Too long for GitHub&apos;s form: Copy has all of it
        </p>
      ) : null}
      {draft.opened ? (
        <p role="status" className="text-caption text-ink-2">
          Press Submit on GitHub to post it
        </p>
      ) : null}
      {draft.blocked ? (
        <p role="alert" className="text-caption text-ink-2">
          Copying was blocked, so post it from GitHub&apos;s form
        </p>
      ) : null}
    </div>
  );
}

/**
 * What a report holds, as its (i) says it: each part it always posts, by its name and what it
 * says (a version as its release), then what it never does unless the owner ticks it.
 *
 *   App  The app
 *   Auni's version  0.3.0
 *   No amounts, addresses or keys
 */
function Holds({
  parts,
  ticked,
}: {
  readonly parts: Feedback["always"];
  readonly ticked: boolean;
}) {
  return (
    <span className="flex flex-col gap-0.5 text-left">
      {parts.map((part) => (
        <span key={part.field} className="block">
          {part.label}:{" "}
          {part.field === "version" ? part.value.split(" ")[0] : (part.reads ?? part.value)}
        </span>
      ))}
      {ticked ? null : <span className="block">No amounts, addresses or keys</span>}
    </span>
  );
}

/** GitHub's mark, in the ink of what it's on: where a report goes, shown rather than said. */
function GitHubMark({ className }: { readonly className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

/** "See if someone already asked": the issues open already that say the same thing. */
function FeedbackSearch({ feedback }: { readonly feedback: Feedback }) {
  return (
    <Button
      variant="link"
      size="xs"
      className="h-auto px-0 text-caption text-ink-2"
      onClick={() => window.open(feedbackSearchUrl(feedback), "_blank", "noopener,noreferrer")}
    >
      See if someone already asked
      <ArrowUpRight aria-hidden className="size-3" />
    </Button>
  );
}

/** What opens GitHub's form, filled in: a draft, which the owner reads over and posts. */
export const DRAFT = "Draft GitHub issue";

/**
 * Posting it: GitHub's form, filled in, opened as a draft for the owner to read over and post
 * (GitHub's mark on it, "Draft GitHub issue"), and a copy of the whole report. `stacked`, the open
 * is the sheet's whole width with the copy as quiet words under it, its mark and words one tight
 * pair centred under the pill's; else the two sit on a row, the open last.
 */
export function FeedbackActions({
  draft,
  size,
  stacked = false,
}: {
  readonly draft: FeedbackDraft;
  readonly size?: "sm" | "md" | "lg";
  readonly stacked?: boolean;
}) {
  const open = (
    <Button size={size} onClick={draft.open} className={cn(stacked && "w-full")}>
      <GitHubMark className="size-4.5" />
      {draft.opened ? "Open again" : DRAFT}
    </Button>
  );
  const copy = (
    <Button
      variant={stacked ? "ghost" : "secondary"}
      size={stacked ? "sm" : size}
      onClick={draft.copy}
      className={cn(stacked && "gap-1.5 text-ink")}
    >
      {/* Every copy's mark first, as CopyButton draws it. */}
      {draft.copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {draft.copied ? "Copied" : "Copy report"}
    </Button>
  );
  return stacked ? (
    <div className="flex flex-col items-center gap-3">
      {open}
      {copy}
    </div>
  ) : (
    <>
      {copy}
      {open}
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
