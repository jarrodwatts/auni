"use client";

import "./globals.css";

import { useEffect, useLayoutEffect } from "react";

import { Auni } from "@/components/brand/auni";
import { ErrorActions } from "@/components/feedback/error-actions";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { LOOK_KEY } from "@/lib/look-first";

import { FONT_VARIABLES } from "./fonts";

/**
 * What shows when the app's own frame threw: this page stands in for the whole document, so it
 * wears the look the owner picked itself. Auni, caught out, in the middle of the page, with the
 * ways out there are: load the page again, or tell Auni's makers (with only the error's digest,
 * which names nothing of the owner's). Of money it says only what's true: core runs moves on its
 * own, so a move already allowed may still be going out, and a page can't know it didn't.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Before the first paint, as app/layout.tsx's script does for the app.
  useLayoutEffect(() => {
    try {
      const look = localStorage.getItem(LOOK_KEY);
      if (look) document.documentElement.dataset.theme = look;
    } catch {
      // No storage: the light look.
    }
  }, []);

  return (
    <html lang="en" className={FONT_VARIABLES} suppressHydrationWarning>
      <body>
        <main id="main-content" className="flex min-h-dvh bg-paper">
          <Empty>
            <EmptyMedia mascot>
              <Auni state="oops" size={56} />
            </EmptyMedia>
            <EmptyTitle as="h1">Something went wrong</EmptyTitle>
            <EmptyDescription>A move you allowed may still be finishing.</EmptyDescription>
            <EmptyContent>
              <ErrorActions
                className="items-center"
                digest={error.digest}
                where="The web app showed its error page"
                retry={
                  <Button size="sm" onClick={() => window.location.reload()}>
                    Reload
                  </Button>
                }
              />
            </EmptyContent>
          </Empty>
        </main>
      </body>
    </html>
  );
}
