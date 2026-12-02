"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";

import type { AuniHandle } from "@/components/brand/auni";

import { STATE_TITLE, StateAuni, StateStage } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";

/**
 * A link that leads nowhere, drawn as every whole-page moment is (state-page.tsx, a gate's or a
 * first-run step's): Auni, which looks around for it (left, right, then back at the owner),
 * over the title, and one way on, where every moment keeps it (`StateStage`: under the words on
 * a computer, at a phone's foot, the column's width). Auni glances at the pointer as it passes,
 * so the moment has life without a word more. The moment is Auni's own, so Auni is 96px, 20px
 * over the title (a 96px Auni needs a little more air than a gate's 64px, so the drop and the
 * words read as 16 and 24 apart, as the eye measures them); on a computer the pill hugs its
 * words, so Auni and the title lead.
 *
 *       (Auni, looking about)
 *        Page not found
 *          ( New take )
 *
 * The way on says where it goes. Back to the page of Auni's the owner came from, when this tab has
 * one (Go back); else a page that is always there (`to`, when said), or where Auni starts, a new
 * take, at every width (2026-12-03 council: a phone's said Go to Chats). Never back out of Auni:
 * an owner who came from a link elsewhere or an old bookmark has nothing of Auni's behind them
 * (canGoBack).
 */
export function NotFoundView({
  title = "Page not found",
  to = HOME,
}: {
  readonly title?: string;
  readonly to?: { readonly href: string; readonly label: string };
}) {
  const back = useCanGoBack();
  const auni = useRef<AuniHandle>(null);
  // A beat after it shows, so the look about is seen from its start.
  useEffect(() => {
    const look = setTimeout(() => auni.current?.react("lookAround"), 500);
    return () => clearTimeout(look);
  }, []);
  return (
    <div className="flex min-w-0 flex-1 flex-col px-4 pt-16 pb-4 sm:p-12">
      <StateStage
        head={
          <>
            <StateAuni ref={auni} mood="idle" size={96} follows className="not-last:mb-5" />
            <h1 className={STATE_TITLE}>{title}</h1>
          </>
        }
        wayOnClassName="sm:items-center"
        wayOn={
          back ? (
            <Button size="lg" className={HUGS} onClick={() => history.back()}>
              Go back
            </Button>
          ) : (
            <Button asChild size="lg" className={HUGS}>
              <Link href={to.href}>{to.label}</Link>
            </Button>
          )
        }
      />
    </div>
  );
}

/** Where Auni starts, at every width: a new take. */
const HOME = { href: "/app/new", label: "New take" } as const;

/** A computer's pill hugs its words; a phone's is the column's width, at the foot. */
const HUGS = "sm:min-w-40 sm:px-8";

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
