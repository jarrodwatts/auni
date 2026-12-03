"use client";

import "./globals.css";

import { useEffect, useLayoutEffect } from "react";

import { ErrorView } from "@/components/feedback/error-view";
import { LOOK_KEY } from "@/lib/look-first";

import { FONT_VARIABLES } from "./fonts";

/**
 * What shows when the app's own frame threw: this page stands in for the whole document, so it
 * wears the look the owner picked itself, and draws what every screen that threw does
 * (ErrorView): Auni, sorry, and the ways on, load the page again or tell Auni's makers.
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
          <ErrorView
            digest={error.digest}
            where="The web app showed its error page"
            retry={{ label: "Reload", onClick: () => window.location.reload() }}
          />
        </main>
      </body>
    </html>
  );
}
