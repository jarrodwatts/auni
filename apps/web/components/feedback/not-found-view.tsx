import Link from "next/link";

import { Auni } from "@/components/brand/auni";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/**
 * A link that leads nowhere: Auni, caught out, over a plain title, and one way back, centred in
 * the space it has. Inside the app the sidebar stays beside it. A chat that is gone says so, and
 * leads to a new take.
 *
 *          (Auni, oops)
 *        Page not found
 *           ( Back )
 */
export function NotFoundView({
  title = "Page not found",
  back = { href: "/", label: "Back" },
}: {
  readonly title?: string;
  readonly back?: { readonly href: string; readonly label: string };
}) {
  return (
    <Empty>
      <EmptyMedia mascot>
        <Auni state="oops" size={96} />
      </EmptyMedia>
      <EmptyTitle as="h1">{title}</EmptyTitle>
      <EmptyContent>
        <Button asChild className="min-w-32">
          <Link href={back.href}>{back.label}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
