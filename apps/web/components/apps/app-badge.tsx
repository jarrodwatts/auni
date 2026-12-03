import type { AppWire } from "@auni/shared";
import { KeyRound } from "lucide-react";

import { cn } from "@/lib/utils";

import { AppMark } from "./app-mark";
import { appStanding, keysNeeded } from "./app-standing";

/**
 * What an app waits on the owner for, or what's in its way, in ink-2 words, the one name that
 * state goes by everywhere ("Needs a key", "Needs keys"; its sheet's way on is "Add keys"), or the
 * service's own trouble in danger's words. Never a pill, a dot or cobalt. Keys it still needs are
 * also the badge on its logo (`NeedMark`), so the words never carry a glyph of their own.
 *
 *   Needs a key        Off        Out of credits
 */
export function AppBadge({
  app,
  className,
}: {
  readonly app: AppWire;
  readonly className?: string;
}) {
  const { badge } = appStanding(app);
  if (!badge) return null;
  return (
    <span
      className={cn(
        "truncate text-caption font-medium",
        badge.tone === "loss" ? "text-danger" : "text-ink-2",
        className,
      )}
    >
      {badge.says}
    </span>
  );
}

/**
 * An app's logo with what it waits on the owner for, when that is its keys: a small ink disc
 * with a key on the logo's corner, cut out of the surface it sits on (a tile's wash), as a
 * receipt's network badge is. So every tile keeps one shape, logo, name and one value line, and
 * one holding money says it needs keys without a third line under its worth (2026-12-02, Halo
 * council, apps-2 round 2: "Needs keys" under $408.58 set its row's height and left the other
 * tiles a quarter empty). Read aloud with the words, not by itself. Off, the logo is faded.
 *
 *   [logo]
 *        (k)
 */
export function NeedMark({
  app,
  size,
  faded,
}: {
  readonly app: AppWire;
  readonly size: number;
  /** Faded and grey, as an app that's off, or a service not in use, is drawn. */
  readonly faded: boolean;
}) {
  const keys = app.on && keysNeeded(app).length > 0;
  const badge = Math.max(14, Math.round(size * 0.45));
  return (
    <span className="relative flex w-fit flex-none">
      <span className={cn("flex", faded && "opacity-55 grayscale")}>
        <AppMark id={app.id} name={app.name} size={size} />
      </span>
      {keys ? (
        <span
          aria-hidden
          data-testid="app-key-badge"
          className="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-ink text-paper ring-2 ring-wash"
          style={{ width: badge, height: badge }}
        >
          <KeyRound style={{ width: badge * 0.56, height: badge * 0.56 }} strokeWidth={2.4} />
        </span>
      ) : null}
    </span>
  );
}
