"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";

import type { AuniHandle } from "@/components/brand/auni";

import { STATE_TITLE, StateAuni, StateWayOn } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";

/**
 * A link that leads nowhere, drawn as every whole-page moment is (state-page.tsx, a gate's or a
 * first-run step's): Auni, which looks around for it (left, right, then back at the owner),
 * over the title, and one way on, at the optical middle of the space it has (Empty). Auni
 * glances at the pointer as it passes, so the moment has life without a word more. The same at
 * every width: the one ink pill 24px under the title, as wide as its words, so Auni and the title
 * lead.
 *
 *       (Auni, looking about)
 *        Page not found
 *          ( Go back )
 *
 * The way on is back to the page of Auni's the owner came from, when this tab has one (Go back);
 * else a page that is always there (`to`: a new take, unless said). Never back out of Auni: an
 * owner who came from a link elsewhere or an old bookmark has nothing of Auni's behind them, so
 * theirs is the new take (canGoBack).
 */
export function NotFoundView({
  title = "Page not found",
  to,
}: {
  readonly title?: string;
  readonly to?: { readonly href: string; readonly label: string };
}) {
  const way = to ?? { href: "/app/new", label: "New take" };
  const back = useCanGoBack();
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
      <StateWayOn className="items-center">
        {back ? (
          <Button size="lg" className="min-w-40 px-8" onClick={() => history.back()}>
            Go back
          </Button>
        ) : (
          <Button asChild size="lg" className="min-w-40 px-8">
            <Link href={way.href}>{way.label}</Link>
          </Button>
        )}
      </StateWayOn>
    </Empty>
  );
}

/**
 * Whether this tab has an earlier page of Auni's to go back to. The Navigation API lists only
 * this origin's pages (`canGoBack` is false when what came before was another site), so Back
 * never leaves Auni; a browser without it says none. The server, and the first paint, say none.
 */
function useCanGoBack(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const nav = pages();
      nav?.addEventListener("currententrychange", changed);
      return () => nav?.removeEventListener("currententrychange", changed);
    },
    () => pages()?.canGoBack ?? false,
    () => false,
  );
}

const pages = (): Navigation | undefined =>
  typeof navigation === "undefined" ? undefined : navigation;
