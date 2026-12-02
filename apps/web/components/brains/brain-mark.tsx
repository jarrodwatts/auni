import { Sparkles } from "lucide-react";

import { AppMark } from "@/components/apps/app-mark";
import { hasMark } from "@/components/integrations/integration-mark";

/**
 * An AI's mark, the one way the owner's AI is pictured anywhere (first run, Settings, a chat's
 * details): its provider's own logo, or, for one with none (the demo's), the AI glyph on a quiet
 * tile of the logo's shape. The tile is a fill and nothing round it (a ring is a border box): the
 * field's own fill (`well`), wash on the paper and raised on a wash group, so it never melts into
 * what it sits on. Never Auni: the mascot is Auni alone.
 */
export function BrainMark({ id, size }: { readonly id: string; readonly size: number }) {
  if (hasMark(id)) return <AppMark id={id} size={size} />;
  return (
    <span
      aria-hidden
      data-slot="brain-mark"
      className="flex flex-none items-center justify-center bg-well text-ink"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
    >
      <Sparkles style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />
    </span>
  );
}
