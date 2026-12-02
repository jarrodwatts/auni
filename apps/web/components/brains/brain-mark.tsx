import { Sparkle } from "lucide-react";

import { AppMark } from "@/components/apps/app-mark";
import { hasMark } from "@/components/integrations/integration-mark";

/**
 * An AI's mark, the one way the owner's AI is pictured anywhere (first run, Settings, a chat's
 * details): its provider's own logo, or, for one with none (the demo's), the AI glyph on a quiet
 * wash tile of the logo's shape, its fill its only edge. Never Auni: the mascot is Auni alone.
 */
export function BrainMark({ id, size }: { readonly id: string; readonly size: number }) {
  if (hasMark(id)) return <AppMark id={id} size={size} />;
  return (
    <span
      aria-hidden
      data-slot="brain-mark"
      className="flex flex-none items-center justify-center bg-wash text-ink"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
    >
      <Sparkle style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />
    </span>
  );
}
