// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineUserMessageRow.tsx, TimelineAssistantRows.tsx and MessageCopyButton.tsx, commit
// 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * A message's time and actions, under it. They stay out of the way until wanted: shown while
 * the message is pointed at or focus is in them, and always on a touch screen, where nothing
 * points. They keep their room either way, so showing them moves nothing.
 */
export function MessageActionsRow({
  align,
  children,
  className,
}: {
  readonly align: "start" | "end";
  readonly children: React.ReactNode;
  readonly className?: string;
}) {
  return (
    <div
      data-slot="message-actions"
      className={cn(
        "flex min-h-6 items-center gap-0.5 opacity-0 transition-opacity duration-200 ease-standard group-hover/message:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none",
        align === "end" && "justify-end",
        className,
      )}
    >
      {children}
    </div>
  );
}

const FULL_DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "short" });

/** When a message was sent, as a time; the whole date while pointed at. */
export function MessageTimestamp({
  createdAt,
  className,
}: {
  readonly createdAt: string;
  readonly className?: string;
}) {
  const sent = new Date(createdAt);
  if (Number.isNaN(sent.getTime())) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* The server renders in its own time zone; only the browser knows the owner's. The
              mismatch is expected, so hydration must not warn about it. */}
          <time
            className={cn("text-caption text-muted-foreground tabular-nums", className)}
            dateTime={createdAt}
            suppressHydrationWarning
          >
            {sent.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
          </time>
        </TooltipTrigger>
        <TooltipContent>{FULL_DATE.format(sent)}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Copies a message's words; a tick says it did, for a second. */
export function CopyMessageAction({ text }: { readonly text: string }) {
  const { blocked, copiedValue, copy } = useClipboardCopy();
  const copied = copiedValue === text;
  return (
    <MessageRowAction
      label={copied ? "Copied" : blocked ? "This browser won't copy" : "Copy message"}
      onClick={() => copy(text)}
    >
      {copied ? <Check aria-hidden className="text-foreground" /> : <Copy aria-hidden />}
    </MessageRowAction>
  );
}

/** One small quiet button under a message, named by its tooltip. */
export function MessageRowAction({
  children,
  label,
  onClick,
}: {
  readonly children: React.ReactNode;
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            aria-label={label}
            className="[&_svg:not([class*='size-'])]:size-3 sm:[&_svg:not([class*='size-'])]:size-3"
            onClick={onClick}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
