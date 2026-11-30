// The layout adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/routes/
// __root.tsx's root error view, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
import { AUNI_REPO_URL } from "@auni/shared";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The ways out of a screen that threw, T3 Code's: try again (`retry`, the screen's own), or
 * report it on Auni's GitHub, filled in with the error's digest and nothing else, since the
 * digest names nothing of the owner's. The digest shows under them, for a report by hand.
 */
export function ErrorActions({
  retry,
  digest,
  where,
  className,
}: {
  readonly retry: ReactNode;
  readonly digest: string | undefined;
  /** The issue's title: where the error showed. */
  readonly where: string;
  readonly className?: string;
}) {
  const report = new URL(`${AUNI_REPO_URL}/issues/new`);
  report.searchParams.set("title", where);
  report.searchParams.set("body", `What I was doing:\n\n\nError digest: ${digest ?? "none"}`);
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap gap-2">
        {retry}
        <Button asChild size="sm" variant="outline">
          <a href={report.href} target="_blank" rel="noreferrer">
            Report it
          </a>
        </Button>
      </div>
      {digest ? (
        <p className="font-mono text-caption text-muted-foreground">Error {digest}</p>
      ) : null}
    </div>
  );
}
