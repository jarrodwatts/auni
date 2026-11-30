import { TriangleAlert } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Whether the other side takes the money on its network (`networkQuestion`'s words), as Withdraw
 * and a send's sheet both draw it: in words at rest, never one tap away, since the hold beside it
 * sends the money.
 */
export function NetworkQuestion({
  text,
  className,
  ...rest
}: { readonly text: string } & Omit<ComponentProps<"p">, "children">) {
  return (
    <p className={cn("flex w-fit items-start gap-2 text-ui text-ink-soft", className)} {...rest}>
      <TriangleAlert aria-hidden className="mt-0.5 size-3.5 flex-none" />
      <span>{text}</span>
    </p>
  );
}
