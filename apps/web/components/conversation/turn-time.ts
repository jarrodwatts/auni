// Adapted from T3 Code (https://github.com/pingdotgg/t3code, packages/shared/src/
// orchestrationTimingCopy.ts and apps/web/src/components/chat/TimelineWorkGroupRows.logic.ts,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.

/**
 * How long something took, the way T3 Code says it: "340ms", "4.2s", "41s", "1m 3s", "1h 2m 3s".
 * Under ten seconds it keeps a tenth; the unit is chosen after rounding, so 59.6s never reads
 * "60s".
 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0ms";
  if (ms < 1_000) return `${Math.max(1, Math.round(ms))}ms`;
  if (ms < 10_000) return `${Math.round(ms / 100) / 10}s`;
  const total = Math.round(ms / 1_000);
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const seconds = total % 60;
  if (hours === 0) return `${minutes}m ${seconds}s`;
  if (minutes > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return seconds > 0 ? `${hours}h ${seconds}s` : `${hours}h`;
}

/** A live turn's count: whole seconds, which tick once a second, then minutes as above. */
export function formatWorking(elapsedMs: number): string {
  const seconds = Math.max(0, Math.floor(elapsedMs / 1_000));
  return seconds < 60 ? `${seconds}s` : formatDuration(seconds * 1_000);
}

/** Where a turn is, for the one line at its head. */
export interface TurnLineState {
  /** Auni is still at it. */
  readonly live: boolean;
  /** How long it worked or has been working; null when nobody knows. */
  readonly ms: number | null;
  /** The owner stopped it. */
  readonly stopped?: boolean;
  /** It failed or was cut off before it finished. */
  readonly failed?: boolean;
}

/**
 * What a turn's line says: "Working for 12s" while it runs, then "Worked for 41s", or how it
 * ended short: "You stopped after 9s" when the owner stopped it, "Stopped after 9s" when it
 * stopped by itself.
 */
export function turnLineWords({ live, ms, stopped, failed }: TurnLineState): string {
  if (live) return ms === null ? "Working" : `Working for ${formatWorking(ms)}`;
  const took = ms === null ? null : formatDuration(ms);
  if (stopped) return took ? `You stopped after ${took}` : "You stopped this answer";
  if (failed) return took ? `Stopped after ${took}` : "Stopped";
  return took ? `Worked for ${took}` : "Worked";
}
