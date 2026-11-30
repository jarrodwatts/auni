"use client";

import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One of a private field's buttons: its main one, or a quiet one beside it. Busy, it keeps its
 * width and shows a spinner in place of its words.
 */
export function FieldButton({
  busy = false,
  busyLabel,
  children,
  className,
  disabled,
  onClick,
  tone,
}: {
  readonly busy?: boolean | undefined;
  /** What a screen reader hears while it's busy, since the hidden label is hidden from it too. */
  readonly busyLabel?: string;
  readonly children: ReactNode;
  readonly className?: string;
  readonly disabled?: boolean | undefined;
  readonly onClick: () => void;
  readonly tone: "primary" | "quiet" | "outline";
}) {
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        buttonVariants({
          variant: tone === "quiet" ? "secondary" : tone,
          size: "lg",
        }),
        "font-semibold",
        // A main button that can't be pressed yet waits pale, and darkens the moment it can.
        tone === "primary" &&
          !busy &&
          "disabled:bg-foreground/[0.06] disabled:text-muted-foreground disabled:opacity-100",
        busy && "disabled:opacity-100",
        className,
      )}
    >
      {/* The label keeps its room while the spinner shows, so the button never changes width. */}
      <span className={cn("flex min-w-0 items-center gap-2", busy && "invisible")}>{children}</span>
      {busy ? (
        <LoaderCircle
          aria-hidden
          className="absolute inset-0 m-auto size-4 animate-spin motion-reduce:animate-none"
        />
      ) : null}
      {busy && busyLabel ? <span className="sr-only">{busyLabel}</span> : null}
    </button>
  );
}
