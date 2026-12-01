import type { Metadata } from "next";

import { NotFoundView } from "@/components/feedback/not-found-view";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
  alternates: { canonical: null },
};

/**
 * A link outside the app that leads nowhere (one inside it keeps the app's frame): its way on,
 * with no page of Auni's behind it, is into Auni.
 */
export default function NotFound() {
  return (
    <main id="main-content" className="flex min-h-svh bg-paper">
      <NotFoundView back={{ href: "/", label: "Open Auni" }} />
    </main>
  );
}
