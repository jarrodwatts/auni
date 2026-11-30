"use client";

import {
  createContext,
  use,
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/**
 * What the dock and the thread agree on, so a card is in exactly one of them: while the dock
 * holds a card, the thread draws nothing for it (no stand-in, direction.md 3); as it folds, the
 * thread draws its receipt row unseen, for the amount to land on; once folded, the row is the
 * card. The dock writes here; rows read.
 */
export class DockBoard {
  private readonly held = new Set<string>();
  private readonly landing = new Set<string>();
  private readonly rows = new Map<string, HTMLElement>();
  private readonly waiters = new Map<string, ((row: HTMLElement) => void)[]>();
  private readonly listeners = new Set<() => void>();
  private version = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  snapshot = () => this.version;

  private changed() {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  /** The cards the dock holds now; the thread draws none of them. */
  hold(ids: Iterable<string>): void {
    const next = new Set(ids);
    if (next.size === this.held.size && [...next].every((id) => this.held.has(id))) return;
    this.held.clear();
    for (const id of next) this.held.add(id);
    this.changed();
  }

  holds(id: string): boolean {
    return this.held.has(id);
  }

  /** A card folding into the thread: its row is drawn, unseen, for the amount to land on. */
  land(id: string): void {
    this.held.delete(id);
    this.landing.add(id);
    this.changed();
  }

  /** The amount has landed: the row is the card now. */
  landed(id: string): void {
    if (this.landing.delete(id)) this.changed();
  }

  isLanding(id: string): boolean {
    return this.landing.has(id);
  }

  /** A row in the thread, as it mounts and unmounts. */
  row(id: string, element: HTMLElement | null): void {
    if (!element) {
      this.rows.delete(id);
      return;
    }
    this.rows.set(id, element);
    for (const resolve of this.waiters.get(id) ?? []) resolve(element);
    this.waiters.delete(id);
  }

  /** The row once it's in the thread: now, or as it mounts (null if it doesn't within `ms`). */
  whenRow(id: string, ms = 500): Promise<HTMLElement | null> {
    const there = this.rows.get(id);
    if (there) return Promise.resolve(there);
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), ms);
      this.waiters.set(id, [
        ...(this.waiters.get(id) ?? []),
        (row) => {
          clearTimeout(timer);
          resolve(row);
        },
      ]);
    });
  }
}

const Board = createContext<DockBoard | null>(null);

/** One board for a chat: its dock and its thread share it. */
export function DockBoardProvider({ children }: { readonly children: ReactNode }) {
  const [board] = useState(() => new DockBoard());
  return <Board value={board}>{children}</Board>;
}

export function useDockBoard(): DockBoard | null {
  return use(Board);
}

const never = () => () => undefined;
const zero = () => 0;

/**
 * How the thread draws a dock card's row: not at all while the dock holds it, unseen while it
 * folds in, and plainly otherwise. With no dock around (a card shown outside a chat), plainly.
 */
export function useDockRow(id: string): {
  /** A dock is here: a card waiting on the owner is in it, not the thread. */
  readonly inDock: boolean;
  readonly held: boolean;
  readonly landing: boolean;
  readonly ref: (element: HTMLElement | null) => void;
} {
  const board = useDockBoard();
  useSyncExternalStore(board?.subscribe ?? never, board?.snapshot ?? zero, zero);
  const ref = useCallback((element: HTMLElement | null) => board?.row(id, element), [board, id]);
  return {
    inDock: board !== null,
    held: board?.holds(id) ?? false,
    landing: board?.isLanding(id) ?? false,
    ref,
  };
}
