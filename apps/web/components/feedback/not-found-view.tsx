import Link from "next/link";

import { STATE_TITLE, StateAuni, StateWayOn } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

/**
 * A link that leads nowhere, drawn as every whole-page moment is (state-page.tsx, a gate's or a
 * first-run step's): Auni, caught out, over the title, and one way on, at the optical middle of
 * the space it has (Empty). Auni leans after the pointer, so the moment has life without a word
 * more. Inside the app the sidebar stays beside it; on a phone there, the tab bar's New take is
 * the way on, so the page doesn't say it twice.
 *
 *          (Auni, oops)
 *        Page not found
 *   (       New take       )
 *
 * The way on goes to a page that is always there (`to`: a new take, unless said), never back
 * through the browser's history, which may lead out of Auni: a link from elsewhere, an old
 * bookmark. The browser's own Back is still there for that.
 */
export function NotFoundView({
  title = "Page not found",
  to,
}: {
  readonly title?: string;
  readonly to?: { readonly href: string; readonly label: string };
}) {
  const way = to ?? { href: "/app/new", label: "New take" };
  return (
    <Empty>
      <StateAuni state="oops" follows />
      <h1 className={STATE_TITLE}>{title}</h1>
      {/* In the app (no `to`), a phone's tab bar holds New take already. */}
      <StateWayOn className={cn(!to && "max-md:hidden")}>
        <Button asChild size="lg" className="w-full">
          <Link href={way.href}>{way.label}</Link>
        </Button>
      </StateWayOn>
    </Empty>
  );
}
