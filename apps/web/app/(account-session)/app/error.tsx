"use client";

import { useEffect } from "react";

import { ErrorActions } from "@/components/feedback/error-actions";
import { Button } from "@/components/ui/button";

/**
 * A screen that threw, T3 Code's root error without its card, centred as not-found is: try it
 * again, or tell Auni's makers (with only the error's digest). Of money it says only what's
 * true: a move already allowed may still be going out.
 */
export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh min-w-0 flex-1 items-center justify-center bg-background p-6">
      <div className="flex max-w-sm flex-col items-center text-center">
        <h2 className="text-heading font-medium text-ink">Something went wrong</h2>
        <p className="mt-1 text-ui text-pretty text-muted-foreground">
          A move you&apos;d already allowed may still be finishing.
        </p>
        <ErrorActions
          className="mt-5 items-center"
          digest={error.digest}
          where="A screen in the web app hit an error"
          retry={
            <Button size="sm" onClick={() => retry()}>
              Try again
            </Button>
          }
        />
      </div>
    </div>
  );
}
