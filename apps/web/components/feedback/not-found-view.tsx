import Link from "next/link";

import { Auni } from "@/components/brand/auni";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/**
 * A link that leads nowhere: Auni, caught out, over a plain title, and one way on, at the optical
 * middle of the space it has (Empty). Auni is small, so the words and the way on lead; it leans
 * after the pointer, so the moment has life without a word more. Inside the app the sidebar
 * stays beside it.
 *
 *          (Auni, oops)
 *        Page not found
 *         ( New take )
 *
 * The way on goes to a page that is always there (`to`: a new take, unless said), never back
 * through the browser's history, which may lead out of Auni: a link from elsewhere, an old
 * bookmark. The browser's own Back is still there for that.
 */
export function NotFoundView({
  title = "Page not found",
  to = { href: "/app/new", label: "New take" },
}: {
  readonly title?: string;
  readonly to?: { readonly href: string; readonly label: string };
}) {
  return (
    <Empty>
      <EmptyMedia mascot>
        <Auni state="oops" size={56} follows />
      </EmptyMedia>
      <EmptyTitle as="h1">{title}</EmptyTitle>
      <EmptyContent>
        <Button asChild className="min-w-32">
          <Link href={to.href}>{to.label}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
