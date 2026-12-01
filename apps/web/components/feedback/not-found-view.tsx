"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { Auni } from "@/components/brand/auni";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/**
 * A link that leads nowhere: Auni, caught out, over a plain title, and one way on, a little above
 * the middle of the space it has (Empty). Auni is small, so the words and the way on lead; it
 * leans after the pointer, so the moment has life without a word more. Inside the app the sidebar
 * stays beside it.
 *
 *          (Auni, oops)
 *        Page not found
 *           ( Back )
 *
 * The button goes back when this tab has a page of Auni's behind this one; a link from anywhere
 * else has none, so the button names where it leads instead (`back`: a new take, unless said).
 */
export function NotFoundView({
  title = "Page not found",
  back = { href: "/app/new", label: "New take" },
}: {
  readonly title?: string;
  readonly back?: { readonly href: string; readonly label: string };
}) {
  const router = useRouter();
  const behind = useSyncExternalStore(watchHistory, hasPageBehind, () => false);
  return (
    <Empty>
      <EmptyMedia mascot>
        <Auni state="oops" size={56} follows />
      </EmptyMedia>
      <EmptyTitle as="h1">{title}</EmptyTitle>
      <EmptyContent>
        {behind ? (
          <Button className="min-w-32" onClick={() => router.back()}>
            Back
          </Button>
        ) : (
          <Button asChild className="min-w-32">
            <Link href={back.href}>{back.label}</Link>
          </Button>
        )}
      </EmptyContent>
    </Empty>
  );
}

/**
 * Whether this tab came here from another page of Auni's. The Navigation API lists only this
 * origin's pages, so a link from elsewhere, or a new tab, has nothing behind it; without the API,
 * the button names its place.
 */
const hasPageBehind = () => typeof navigation !== "undefined" && navigation.canGoBack;

function watchHistory(changed: () => void): () => void {
  if (typeof navigation === "undefined") return () => {};
  navigation.addEventListener("currententrychange", changed);
  return () => navigation.removeEventListener("currententrychange", changed);
}
