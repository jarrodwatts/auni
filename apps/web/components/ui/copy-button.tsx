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
 * ink pill (`lg`, the sheet's width); beside something in a row, a small wash one. A refused
 * clipboard says so under it, with the way round it.
 *
 *   ( ⧉  Copy address )   ->   ( ✓  Copied )
 */
export function CopyButton({
  value,
  label = "Copy",
  named,
  variant = "primary",
  size = "lg",
  onCopied,
  className,
}: {
  readonly value: string;
  /** Its words: "Copy address". */
  readonly label?: string;
  /** What a screen reader hears it copies, when the words alone don't say: "your Base address". */
  readonly named?: string;
  readonly variant?: "primary" | "secondary";
  readonly size?: ComponentProps<typeof Button>["size"];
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
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {/* Both words share one cell, so the pill never changes width. */}
        <span className="grid">
          <span className={cn("[grid-area:1/1]", copied && "invisible")}>{label}</span>
          <span className={cn("[grid-area:1/1]", !copied && "invisible")}>Copied</span>
        </span>
      </Button>
      {clipboard.blocked ? (
        <p role="alert" className="text-caption text-ink-2">
          Copying was blocked. Select it to copy it.
        </p>
      ) : null}
    </>
  );
}
