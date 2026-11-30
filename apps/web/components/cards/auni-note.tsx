import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Auni saying why, in its own voice: one quiet block, headed as its. A pick's detail and the
 * tape share it, so Auni reads the same wherever it speaks.
 */
export function AuniNote({
  children,
  className,
}: {
  readonly children: ReactNode;
  /** Where it sits: its margins in the surface around it. */
  readonly className?: string;
}) {
  return (
    <div className={cn("rounded-card bg-accent px-3.5 pt-2.5 pb-3", className)}>
      <p className="text-caption font-medium text-muted-foreground">What Auni thinks</p>
      <p className="mt-1 text-ui leading-[1.45] text-pretty text-ink">{children}</p>
    </div>
  );
}
