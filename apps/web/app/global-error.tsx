"use client";

import "./globals.css";

import { useEffect, useLayoutEffect } from "react";

import { StandalonePage } from "@/components/auth/gate-screen";
import { ErrorActions } from "@/components/feedback/error-actions";
import { Button } from "@/components/ui/button";
import { LOOK_KEY } from "@/lib/look-first";

import { FONT_VARIABLES } from "./fonts";

/**
 * What shows when the app's own frame threw: this page stands in for the whole document, so it
 * wears the look the owner picked itself. T3 Code's root error, a standalone page with the ways
 * out there are: load the page again, or tell Auni's makers (with only the error's digest, which
 * names nothing of the owner's). Of money it says only what's true: core runs moves on its own,
 * so a move already allowed may still be going out, and a page can't know it didn't.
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
        <StandalonePage
          title="Something went wrong"
          description="A move you'd already allowed may still be finishing."
        >
          <ErrorActions
            digest={error.digest}
            where="The web app showed its error page"
            retry={
              <Button size="sm" onClick={() => window.location.reload()}>
                Reload
              </Button>
            }
          />
        </StandalonePage>
      </body>
    </html>
  );
}
