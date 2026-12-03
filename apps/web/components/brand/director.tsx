"use client";

import {
  createContext,
  use,
  useCallback,
  useId,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useThreads } from "@/components/app/use-threads";
import { attentionOf } from "@/components/places/attention";

import type { AuniMood } from "./auni";
import {
  direct,
  GLAD_MS,
  RELIEF_MS,
  sameDirection,
  type Direction,
  type Report,
} from "./direction";

/** How long a place's last mood is handed to an Auni appearing in it (Direction.from). */
const HANDOFF_MS = 1_000;

/**
 * Auni's director: one source of truth for what Auni shows, so its face says what the agent is
 * really doing. The live parts of the app report what is true in the place they're in (a scope:
 * a chat, a new take), each under its own key, with `useAuniReport`: the turn (turn-body.tsx),
 * a failure (thread-pane.tsx), a card docked, a move sent and how it went (move-sheet.tsx), the
 * owner's hold (use-hold.ts), the owner typing (composer-caret.ts). Every `<Auni>` in that scope
 * that shows the agent takes its mood from `useAuni()`, by the rules in direction.ts:
 *
 *   reporters ──▶ scope's facts ──direct()──▶ Direction ──▶ <Auni {...useAuni()} />
 *
 * Outside any scope (a still page, a gate), `useAuni` is idle and a report goes nowhere.
 */

/** One place's facts, and the direction they come to. */
class Scope {
  readonly #reports = new Map<string, Report>();
  readonly #listeners = new Set<() => void>();
  #direction: Direction = IDLE;
  /** When a move here last really landed: glad lasts GLAD_MS from it. */
  #landedAt: number | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** When the owner last let go of Allow before full: a relieved moment, RELIEF_MS long. */
  #reliefAt: number | null = null;
  #reliefTimer: ReturnType<typeof setTimeout> | undefined;
  /** The mood shown until the last change, while an Auni appearing now should start there. */
  #from: { readonly mood: AuniMood; readonly until: number } | null = null;
  #handoff: ReturnType<typeof setTimeout> | undefined;

  readonly direction = () => this.#direction;

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** What `key` says now; null takes it back. The same fact again changes nothing. */
  report(key: string, report: Report | null): void {
    const was = this.#reports.get(key) ?? null;
    if (sameReport(was, report)) return;
    if (report) this.#reports.set(key, report);
    else this.#reports.delete(key);
    if (isLanded(report) && !isLanded(was)) {
      this.#landedAt = performance.now();
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => this.#update(), GLAD_MS);
    }
    // A hold let go before the pill was full: nothing was sent, and Auni lets its breath go.
    if (was?.kind === "hold" && report?.kind !== "hold" && was.hold.progress() < 1) {
      this.#reliefAt = performance.now();
      clearTimeout(this.#reliefTimer);
      this.#reliefTimer = setTimeout(() => this.#update(), RELIEF_MS);
    }
    if (report?.kind === "hold") this.#reliefAt = null;
    this.#update();
  }

  #update(): void {
    // The page's own clock: a picture's stopped `Date` would keep glad for ever.
    const now = performance.now();
    const landed = this.#landedAt !== null && now - this.#landedAt < GLAD_MS;
    if (!landed) this.#landedAt = null;
    const relief = this.#reliefAt !== null && now - this.#reliefAt < RELIEF_MS;
    if (!relief) this.#reliefAt = null;
    const facts = direct([...this.#reports.values()], { landed, relief });
    // Handed on only from a mood an Auni was showing: a place nobody watched has nothing to hand.
    if (facts.mood !== this.#direction.mood && this.#listeners.size > 0) {
      this.#from = { mood: this.#direction.mood, until: now + HANDOFF_MS };
      clearTimeout(this.#handoff);
      this.#handoff = setTimeout(() => this.#update(), HANDOFF_MS);
    }
    const from = this.#from && now < this.#from.until ? this.#from.mood : null;
    if (!from) this.#from = null;
    const next = from ? { ...facts, from } : facts;
    if (sameDirection(next, this.#direction)) return;
    this.#direction = next;
    for (const listener of [...this.#listeners]) listener();
  }
}

const IDLE: Direction = { mood: "idle" };

const isLanded = (report: Report | null) => report?.kind === "move" && report.moment === "landed";

/** Two reports alike: every field the same, a source or an element by identity. */
function sameReport(a: Report | null, b: Report | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every(
    (key) =>
      (a as unknown as Record<string, unknown>)[key] ===
      (b as unknown as Record<string, unknown>)[key],
  );
}

/** Every scope's facts, for the whole app. */
class Director {
  readonly #scopes = new Map<string, Scope>();

  scope(id: string): Scope {
    let scope = this.#scopes.get(id);
    if (!scope) {
      // Kept for the page's life: a few facts a chat, and never stale for a part still holding it.
      scope = new Scope();
      this.#scopes.set(id, scope);
    }
    return scope;
  }
}

const DirectorContext = createContext<Director | null>(null);
const ScopeContext = createContext<string | null>(null);

/** The app's one director; every scope and `<Auni>` under it shares it. */
export function AuniDirector({ children }: { readonly children: ReactNode }) {
  const [director] = useState(() => new Director());
  return <DirectorContext value={director}>{children}</DirectorContext>;
}

/** A place Auni shows the agent in: a chat (`thread:<id>`), a new take. */
export function AuniScope({ id, children }: { readonly id: string; readonly children: ReactNode }) {
  return <ScopeContext value={id}>{children}</ScopeContext>;
}

/** The id of the place this is in (a chat's `thread:<id>`, a new take's `new`), or null. */
export function useAuniScope(): string | null {
  const director = use(DirectorContext);
  const id = use(ScopeContext);
  return director ? id : null;
}

/** The scope this is in, or null outside every scope (or with no director). */
function useScope(): Scope | null {
  const director = use(DirectorContext);
  const id = use(ScopeContext);
  return director && id ? director.scope(id) : null;
}

/**
 * Tells the director what is true here, now: one fact, or null for none. Kept up as the caller
 * renders, taken back as it goes.
 */
export function useAuniReport(report: Report | null): void {
  const scope = useScope();
  const key = useId();
  // After every render: the scope ignores the same fact again, so this costs a comparison.
  useLayoutEffect(() => {
    scope?.report(key, report);
  });
  useLayoutEffect(() => () => scope?.report(key, null), [scope, key]);
}

/**
 * For a fact an event makes true rather than a render (a press going down, then let go): a
 * function that tells it as it happens. Taken back as the caller goes.
 */
export function useAuniReporter(): (report: Report | null) => void {
  const scope = useScope();
  const key = useId();
  useLayoutEffect(() => () => scope?.report(key, null), [scope, key]);
  return useCallback((report: Report | null) => scope?.report(key, report), [scope, key]);
}

const never = () => () => undefined;
const idle = () => IDLE;

/**
 * What Auni shows here, from the director: spread it on `<Auni>`. Idle outside a scope, and on
 * the server, whose first paint is the still idle pose.
 */
export function useAuni(): Direction {
  const scope = useScope();
  return useSyncExternalStore(scope?.subscribe ?? never, scope?.direction ?? idle, idle);
}

/** How many cards wait on the owner across every chat: the app-wide places' Auni (the tab). */
export function useWaitingCount(): number {
  const { threads } = useThreads();
  return threads.filter((thread) => attentionOf(thread) === "waiting").length;
}
