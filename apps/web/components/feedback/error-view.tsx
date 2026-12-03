"use client";

import { AUNI_REPO_URL } from "@auni/shared";

import { STATE_TITLE, StateAuni, StateStage } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";

/**
 * A screen that threw, drawn as every whole-page moment is (state-page.tsx): Auni, sorry, over
 * the title; one line, the only thing true of money that a page can say (core runs moves on its
 * own, so a move already allowed may still be going out, and the owner shouldn't allow it
 * again); and one way on, the screen's own retry, with Report it as quiet words under it. The
 * report is an issue on Auni's GitHub filled in with only the error's digest, which names
 * nothing of the owner's.
 *
 *              (sorry)
 *        Something went wrong
 *   A move you allowed may still be finishing.
 *   (            Reload             )
 *               Report it
 */
export function ErrorView({
  retry,
  digest,
  where,
}: {
  /** The way on: load the page again, or try the screen again. */
  readonly retry: { readonly label: string; readonly onClick: () => void };
  readonly digest: string | undefined;
  /** The issue's title: where the error showed. */
  readonly where: string;
}) {
  const report = new URL(`${AUNI_REPO_URL}/issues/new`);
  report.searchParams.set("title", where);
  report.searchParams.set("body", `What I was doing:\n\n\nError digest: ${digest ?? "none"}`);
  return (
    <div className="flex min-w-0 flex-1 flex-col px-4 pt-16 pb-4 sm:p-12">
      <StateStage
        head={
          <>
            <StateAuni mood="sorry" />
            <h1 className={STATE_TITLE}>Something went wrong</h1>
            <p className="mt-1.5 max-w-sm text-body text-pretty text-ink-2 sm:text-ui">
              A move you allowed may still be finishing.
            </p>
          </>
        }
        wayOnClassName="gap-1"
        wayOn={
          <>
            <Button size="lg" onClick={retry.onClick}>
              {retry.label}
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-ink-2 hover:text-ink">
              <a href={report.href} target="_blank" rel="noreferrer">
                Report it
              </a>
            </Button>
          </>
        }
      />
    </div>
  );
}
