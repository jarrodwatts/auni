import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let intervalId: number | null = null;

/**
 * Subscribes to one shared 1-second clock across the tab. Starts the interval on
 * the first live subscriber and clears it as soon as the last one unsubscribes.
 */
export function subscribeSecondTick(listener: () => void): () => void {
  listeners.add(listener);
  if (intervalId === null && typeof window !== "undefined") {
    intervalId = window.setInterval(() => {
      for (const callback of listeners) callback();
    }, 1_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && intervalId !== null && typeof window !== "undefined") {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  };
}

/** The tab's clock, read once a second while something counts. */
let clock = 0;
function subscribeClock(onTick: () => void): () => void {
  // Read now: React looks again once it has subscribed, and draws the fresh count.
  clock = Date.now();
  return subscribeSecondTick(() => {
    clock = Date.now();
    onTick();
  });
}
const readClock = () => clock;
const stillClock = () => () => undefined;

/**
 * The time now, read again each second while `live`; 0 until the first read in this browser,
 * so a server render and the first paint agree. A count reads it as "nothing yet" there.
 */
export function useSecondClock(live: boolean): number {
  return useSyncExternalStore(live ? subscribeClock : stillClock, readClock, readClock);
}
