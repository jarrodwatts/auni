// The layout adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/routes/
// __root.tsx's not-found view, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
import Link from "next/link";

import { Button } from "@/components/ui/button";

/**
 * A link that leads nowhere, T3 Code's way: a plain title in the middle of the space it has and
 * one way back, no art. Inside the app the sidebar stays beside it. A chat that is gone says so,
 * and leads to a new take.
 */
export function NotFoundView({
  title = "Page not found",
  back = { href: "/", label: "Back" },
}: {
  readonly title?: string;
  readonly back?: { readonly href: string; readonly label: string };
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <h1 className="text-heading font-medium text-ink">{title}</h1>
        <Button asChild>
          <Link href={back.href}>{back.label}</Link>
        </Button>
      </div>
    </div>
  );
}
