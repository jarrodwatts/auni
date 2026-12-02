"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import type { AuniHandle } from "@/components/brand/auni";

import { STATE_TITLE, StateAuni, StateWayOn } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

/**
 * A link that leads nowhere, drawn as every whole-page moment is (state-page.tsx, a gate's or a
 * first-run step's): Auni, which looks around for it (left, right, then back at the owner),
 * over the title, and one way on, at the optical middle of the space it has (Empty). Auni
 * glances at the pointer as it passes, so the moment has life without a word more. Inside the app the sidebar stays beside it; on a phone there, the tab bar's New take is
 * the way on, so the page doesn't say it twice.
 *
 *       (Auni, looking about)
 *        Page not found
 *   (       New take       )
 *
 * The way on goes to a page that is always there (`to`: a new take, unless said), never back
 * through the browser's history, which may lead out of Auni: a link from elsewhere, an old
 * bookmark. The browser's own Back is still there for that.
 */
export function NotFoundView({
  title = "Page not found",
  to,
}: {
  readonly title?: string;
  readonly to?: { readonly href: string; readonly label: string };
}) {
  const way = to ?? { href: "/app/new", label: "New take" };
  const auni = useRef<AuniHandle>(null);
  // A beat after it shows, so the look about is seen from its start.
  useEffect(() => {
    const look = setTimeout(() => auni.current?.react("lookAround"), 500);
    return () => clearTimeout(look);
  }, []);
  return (
    <Empty>
      {/* The moment is Auni's own, looking about: 96px, the title and the way on under it. */}
      <StateAuni ref={auni} mood="idle" size={96} follows />
      <h1 className={STATE_TITLE}>{title}</h1>
      {/* In the app (no `to`), a phone's tab bar holds New take already. As wide as its words, so
          Auni and the title lead. */}
      <StateWayOn className={cn("items-center", !to && "max-md:hidden")}>
        <Button asChild size="lg" className="min-w-40 px-8">
          <Link href={way.href}>{way.label}</Link>
        </Button>
      </StateWayOn>
    </Empty>
  );
}
