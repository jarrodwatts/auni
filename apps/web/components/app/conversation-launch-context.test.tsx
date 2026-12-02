// @vitest-environment happy-dom
import type { ThreadId } from "@auni/shared";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Thread } from "@/lib/data/views";

import { ConversationLaunchProvider, useConversationLaunch } from "./conversation-launch-context";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
/** What the launch context says, as last drawn. */
const seen: { launch: ReturnType<typeof useConversationLaunch> | null } = { launch: null };
function Watch() {
  const launch = useConversationLaunch();
  useEffect(() => {
    seen.launch = launch;
  });
  return null;
}

beforeEach(() => {
  // Timers only: the page's clock may stand still (a demo's, a recording's), as here.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <ConversationLaunchProvider>
        <Watch />
      </ConversationLaunchProvider>,
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const thread = { id: "t1" } as unknown as Thread;

describe("the launch stage's hand-over", () => {
  it("settles once the box has ridden down, however often the chat asks meanwhile", () => {
    const launch = () => seen.launch!;
    let started: ReturnType<ReturnType<typeof launch>["begin"]> = null;
    act(() => {
      started = launch().begin("Rate cuts are coming", "m1", undefined, 300, null);
    });
    act(() => launch().continueToThread(started!.id, thread));
    // The chat's words stream in, each asking to settle, quicker than the hold.
    const phases: (string | undefined)[] = [];
    for (let ask = 0; ask < 7; ask += 1) {
      act(() => launch().settle("t1" as ThreadId));
      act(() => vi.advanceTimersByTime(100));
      phases.push(launch().launch?.phase);
    }
    // Held until the box has ridden into the dock (springs.settle), not a moment past it.
    expect(phases.slice(0, 5)).not.toContain("settled");
    expect(phases).toContain("settled");
  });

  // A chat whose page came after its turn had moved on (its answer, or how it failed) faded in
  // under the stage's question and "Thinking", two copies at once (2026-12-03 council).
  it("goes at once when the chat beneath already shows more than it does", () => {
    const launch = () => seen.launch!;
    let started: ReturnType<ReturnType<typeof launch>["begin"]> = null;
    act(() => {
      started = launch().begin("How are my bets?", "m1", undefined, 300, null);
    });
    act(() => launch().continueToThread(started!.id, thread));
    act(() => launch().settle("t1" as ThreadId));
    expect(launch().launch?.phase).toBe("navigating");
    act(() => launch().settle("t1" as ThreadId, true));
    expect(launch().launch).toBeNull();
  });
});
