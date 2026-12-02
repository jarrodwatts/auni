"use client";

import { useEffect } from "react";

import { ErrorView } from "@/components/feedback/error-view";

/**
 * A screen that threw, drawn as the whole app's error page is (ErrorView): Auni, sorry, the one
 * line about money, then try it again, or tell Auni's makers.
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
    <div className="flex min-h-dvh min-w-0 flex-1 bg-paper">
      <ErrorView
        digest={error.digest}
        where="A screen in the web app hit an error"
        retry={{ label: "Try again", onClick: retry }}
      />
    </div>
  );
}
