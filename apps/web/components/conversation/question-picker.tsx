// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ComposerPendingUserInputPanel.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useComposerLead } from "@/components/app/composer";
import { Button } from "@/components/ui/button";
import { joinPicks, type AuniQuestion } from "@/lib/conversation";
import { cn } from "@/lib/utils";

/** Keys typed into a field are words, never picks. */
function typingInField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, select") !== null)
  );
}

/**
 * Auni's open question, docked at the head of the reply box: its answers
 * stacked under it, each a tap or its number key away. A question that takes
 * several answers checks them instead, and Send takes them together. The
 * words below stay the way to say something else, and closing it (or Esc)
 * leaves only them.
 *
 * Replies offered with no question are the next things the owner might say,
 * so they take one line, not a list: the first as the main button, the rest
 * as quiet words beside it (see NextReplies).
 */
export function QuestionPicker({
  question,
  onClose,
}: {
  readonly question: AuniQuestion;
  readonly onClose: () => void;
}) {
  const { disabled, send } = useComposerLead();
  const [checked, setChecked] = useState<readonly string[]>([]);
  const [sent, setSent] = useState<readonly string[] | null>(null);

  const answer = (labels: readonly string[]) => {
    if (labels.length === 0 || disabled || sent) return;
    setSent(labels);
    // Picks join in the question's own order, however they were tapped.
    send(
      joinPicks(
        question.options.map(({ label }) => label).filter((label) => labels.includes(label)),
      ),
    );
  };
  const toggle = (label: string) =>
    setChecked((current) =>
      current.includes(label) ? current.filter((entry) => entry !== label) : [...current, label],
    );
  const choose = (label: string) => (question.multiple ? toggle(label) : answer([label]));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || typingInField(event.target)) return;
      // A dialog over the thread takes its own Esc.
      if (event.key === "Escape" && !event.defaultPrevented) {
        onClose();
        return;
      }
      const option = question.options[Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      choose(option.label);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (question.question === null)
    return (
      <NextReplies
        options={question.options.map(({ label }) => label)}
        disabled={disabled}
        sent={sent?.[0] ?? null}
        onPick={(label) => answer([label])}
      />
    );

  return (
    <div role="group" aria-label={question.question}>
      <div className="flex items-start gap-2 ps-3 pe-1.5 pt-2 pb-1">
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-reading text-foreground/85" dir="auto">
            {question.question}
          </p>
          {question.multiple ? (
            <p className="text-fine text-secondary-label">Pick any that fit</p>
          ) : null}
        </div>
        {question.multiple ? (
          <Button
            type="button"
            size="xs"
            disabled={checked.length === 0 || disabled || sent !== null}
            onClick={() => answer(checked)}
          >
            {checked.length > 1 ? `Send ${checked.length}` : "Send"}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Close question"
          title="Close (Esc)"
          disabled={sent !== null}
          onClick={onClose}
        >
          <X aria-hidden />
        </Button>
      </div>
      {/* Capped, so on a phone the answer it asks about stays readable above. */}
      <ul className="flex max-h-[min(24rem,34dvh)] flex-col overflow-y-auto overscroll-contain px-1 pb-1">
        {question.options.map((option, index) => {
          const on = (question.multiple ? checked : (sent ?? [])).includes(option.label);
          return (
            <li key={option.label}>
              <button
                type="button"
                aria-pressed={question.multiple ? on : undefined}
                disabled={disabled || sent !== null}
                onClick={() => choose(option.label)}
                className={cn(
                  "group/option flex w-full items-start gap-2.5 rounded-compact py-1.5 ps-2 pe-1 text-start transition-colors duration-150 focus-ring-inset",
                  on ? "text-foreground" : "text-foreground/70 hover:bg-accent",
                  disabled || sent !== null ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                  sent !== null && on && "opacity-100",
                )}
              >
                <span aria-hidden className="flex h-5 shrink-0 items-center">
                  {question.multiple ? <CheckMark on={on} /> : <RadioMark on={on} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-ui font-medium" dir="auto">
                    {option.label}
                  </span>
                  {option.hint ? (
                    <span className="text-fine text-secondary-label" dir="auto">
                      {option.hint}
                    </span>
                  ) : null}
                </span>
                {index < 9 ? (
                  <span
                    aria-hidden
                    className="flex h-5 w-7 shrink-0 items-center justify-center pointer-coarse:hidden sm:w-6"
                  >
                    <kbd className="flex h-5 min-w-5 items-center justify-center rounded-item bg-foreground/[0.07] px-1 font-sans text-caption font-medium text-muted-foreground">
                      {index + 1}
                    </kbd>
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** T3's radio, drawn: an edge, filled blue with a white dot once picked. */
function RadioMark({ on }: { readonly on: boolean }) {
  return (
    <span
      className={cn(
        "flex size-4.5 items-center justify-center rounded-full border sm:size-4",
        on ? "border-primary bg-primary" : "border-foreground/55 bg-background",
      )}
    >
      {on ? <span className="size-1.5 rounded-full bg-primary-foreground" /> : null}
    </span>
  );
}

/** T3's checkbox, drawn: an edge, filled blue with a white tick once picked. */
function CheckMark({ on }: { readonly on: boolean }) {
  return (
    <span
      className={cn(
        "flex size-4.5 items-center justify-center rounded-item border sm:size-4",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-foreground/55 bg-background",
      )}
    >
      {on ? <Check className="size-3" strokeWidth={2.5} /> : null}
    </span>
  );
}

/**
 * Replies offered with no question: one line at the head of the reply box. The first is what
 * Auni would say next in the owner's place, as the main button; any other is a quiet word
 * beside it. Number keys pick as they do for a question, and Esc closes it; it is too small to
 * need a button for that.
 */
function NextReplies({
  options,
  disabled,
  sent,
  onPick,
}: {
  readonly options: readonly string[];
  readonly disabled: boolean;
  readonly sent: string | null;
  readonly onPick: (label: string) => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-1 px-2 pt-2 pb-1"
      role="group"
      aria-label="Suggested replies"
    >
      {options.map((label, index) => (
        <Button
          key={label}
          type="button"
          size="xs"
          variant={index === 0 ? "primary" : "ghost"}
          disabled={disabled || sent !== null}
          onClick={() => onPick(label)}
          className={cn(
            "max-w-full min-w-0 shrink",
            // The one picked stays as it was; the rest step back.
            sent !== null && (sent === label ? "disabled:opacity-100" : "disabled:opacity-40"),
          )}
        >
          <span className="truncate">{label}</span>
        </Button>
      ))}
    </div>
  );
}
