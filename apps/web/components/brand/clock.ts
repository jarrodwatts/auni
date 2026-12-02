import { pageClock, type Clock } from "@auni/character";

/** What a clock calls on each Auni it drives. */
type Ticker = Parameters<Clock["subscribe"]>[0];

/**
 * How many of the page's frames an Auni of `size` px is stepped and drawn on: every frame from
 * 40px up (a moment), every other one below (30 a second), where a mark in a line moves under a
 * pixel a frame anyway and a blink's shut lid still lands on a frame. Its time is carried, so
 * the motion is the same, only drawn less often.
 */
const framesFor = (size: number): number => (size >= 40 ? 1 : 2);

let placed = 0;

/**
 * One Auni's share of the page's one clock (the engine's `pageClock`): its frames every
 * `framesFor(size)` of the page's, staggered so small Aunis don't all draw on the same frame,
 * the time between carried over; the owner's input and a tab's return pass straight on.
 */
export function shareOfClock(size: () => number): Clock {
  const offset = (placed += 1);
  return {
    subscribe(ticker: Ticker) {
      let count = 0;
      let carried = 0;
      return pageClock().subscribe({
        frame(ms) {
          carried += ms;
          count += 1;
          if ((count + offset) % framesFor(size()) !== 0) return;
          const due = carried;
          carried = 0;
          ticker.frame(due);
        },
        returned: (ms) => ticker.returned?.(ms),
        input: () => ticker.input?.(),
        pointer: (at) => ticker.pointer?.(at),
      });
    },
  };
}
