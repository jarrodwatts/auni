import { LogoImage, NoMark } from "@/components/brand/marks";
import { IntegrationMark } from "@/components/integrations/integration-mark";
import { cn } from "@/lib/utils";

import type { MoneyCardMark } from "./action-card-content";
import styles from "./money-card.module.css";

/** A mark itself: its picture, else what stands in for it. */
export function MarkFace({ mark, size }: { readonly mark: MoneyCardMark; readonly size: number }) {
  switch (mark.kind) {
    case "integration":
      return <IntegrationMark integration={mark.integration} size={size} />;
    case "initials":
      return <NoMark size={size} label={mark.name} />;
    case "image":
      return (
        <LogoImage
          // A mark drawn on transparency sits on the white circle, clear of its edge.
          className={mark.inset ? "p-[18%]" : undefined}
          fallback={<MarkFace mark={mark.fallback} size={size} />}
          size={size}
          src={mark.src}
        />
      );
  }
}

/** Said beside what's happening only once the wait is long enough to wonder about. */
export function Late() {
  return (
    <span aria-hidden className={cn("flex-none text-caption text-ink-2", styles.late)}>
      Can take a minute
    </span>
  );
}
