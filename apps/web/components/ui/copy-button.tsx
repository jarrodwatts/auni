"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";
import { cn } from "@/lib/utils";

/**
 * Copy, drawn one way wherever Auni copies something: a pill with the copy's mark first and
 * its words naming what it copies where two could be confused ("Copy address", "Copy private
 * key"), turning to a tick and "Copied" in the same width. As a sheet's main action it is the
 * ink pill (`lg`, the sheet's width); beside something in a row, a small wash one, or by a
 * heading its mark and word alone (`ghost`). A compact pill on a page of its own (a gate's) is
 * its words alone (`mark={false}`). A refused clipboard says so under it, with the way round it.
 *
 *   ( ⧉  Copy address )   ->   ( ✓  Copied )
 */
export function CopyButton({
  value,
  label = "Copy",
  named,
  variant = "primary",
  size = "lg",
  mark = true,
  onCopied,
  className,
}: {
  readonly value: string;
  /** Its words: "Copy address". */
  readonly label?: string;
  /** What a screen reader hears it copies, when the words alone don't say: "your Base address". */
  readonly named?: string;
  /** `ghost`: its mark and word alone until pointed at, beside a heading (an address's). */
  readonly variant?: "primary" | "secondary" | "ghost";
  readonly size?: ComponentProps<typeof Button>["size"];
  /** Leads with the copy's mark; a compact pill on a page of its own is its words alone. */
  readonly mark?: boolean;
  /** Hears that it has copied, for a page whose next step comes once it has. */
  readonly onCopied?: () => void;
  readonly className?: string;
}) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === value;
  useEffect(() => {
    if (copied) onCopied?.();
  }, [copied, onCopied]);
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => clipboard.copy(value)}
        aria-label={copied ? "Copied" : named ? `Copy ${named}` : label}
        className={className}
      >
        <CopyFace copied={copied} label={label} mark={mark} />
      </Button>
      {clipboard.blocked ? (
        <p role="alert" className="text-caption text-ink-2">
          {COPY_BLOCKED}
        </p>
      ) : null}
    </>
  );
}

/** What a page says when the browser refused the clipboard, with the way round it. */
export const COPY_BLOCKED = "Copying was blocked. Select it to copy it.";

/**
 * What a copy pill shows, for one a page lays out itself (a command's row): the copy's mark and
 * its words, or a tick and "Copied" in the same width; without its `mark`, the words alone.
 */
export function CopyFace({
  copied,
  label = "Copy",
  mark = true,
}: {
  readonly copied: boolean;
  readonly label?: string;
  readonly mark?: boolean;
}) {
  return (
    <>
      {mark ? copied ? <Check aria-hidden /> : <Copy aria-hidden /> : null}
      {/* Both words share one cell, so the pill never changes width. */}
      <span className="grid">
        <span className={cn("[grid-area:1/1]", copied && "invisible")}>{label}</span>
        <span className={cn("[grid-area:1/1]", !copied && "invisible")}>Copied</span>
      </span>
    </>
  );
}
