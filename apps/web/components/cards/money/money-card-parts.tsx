import { LogoImage, NoMark } from "@/components/brand/marks";
import { IntegrationMark } from "@/components/integrations/integration-mark";
import { FieldButton } from "@/components/private-input/field-button";
import { cn } from "@/lib/utils";

import type { MoneyCardMark } from "./action-card-content";
import styles from "./money-card.module.css";

/** A mark itself: its picture, else what stands in for it. */
export function MarkFace({ mark, size }: { readonly mark: MoneyCardMark; readonly size: number }) {
  switch (mark.kind) {
    case "integration":
      return <IntegrationMark integration={mark.integration} size={size} />;
    case "initials":
      return <NoMark size={size} />;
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
    <span aria-hidden className={cn("flex-none text-caption text-muted-foreground", styles.late)}>
      Can take a minute
    </span>
  );
}

/** A private field's button, as screens outside the conversation (an app's sheet) borrow it. */
export const MoneyButton = FieldButton;
