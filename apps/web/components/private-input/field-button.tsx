"use client";

import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One of a private field's buttons: its main one (an ink pill), or a quiet one beside it (a wash
 * pill), each 52px tall. A main one that can't be pressed yet waits as a wash pill with its word
 * at 45% ink, and turns ink the moment it can. Busy, it keeps its width and shows a spinner in place of its words.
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
  readonly tone: "primary" | "quiet";
}) {
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        buttonVariants({ variant: tone === "quiet" ? "secondary" : "primary", size: "lg" }),
        // Waiting to be pressed, the main one is Halo's waiting pill: the wash, its word at 45%
        // ink, readable and plainly not ready; the ink pill the moment it can be pressed. Drawn
        // as colours, not see-through: a see-through button is drawn on a layer of its own,
        // which left a lighter block behind its words.
        tone === "primary" && "disabled:bg-wash disabled:text-ink-3 disabled:opacity-100",
        busy && (tone === "primary" ? "disabled:bg-ink disabled:text-paper" : ""),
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
