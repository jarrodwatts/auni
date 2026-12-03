import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { core, page } = vi.hoisted(() => ({
  core: {
    starred: false as boolean | null | "unreachable",
    asks: true,
    stars: true as boolean | Promise<boolean>,
    answers: 0,
  },
  page: {
    focused: true,
    activeElement: null as { matches: (selector: string) => boolean } | null,
    events: new EventTarget(),
    fresh: true,
    opened: [] as string[],
    session: new Map<string, string>(),
  },
}));
vi.mock("@/lib/data/me", () => ({
  checkStar: async () => {
    if (core.starred === "unreachable") throw new Error("core is down");
    return core.starred;
  },
  getMe: async () => ({ starPrompt: core.asks ? "ask" : "answered" }),
  starOnGitHub: async () => core.stars,
  answerStarPrompt: async () => void (core.answers += 1),
}));

import { askForStarOnce, dismissStar, openGitHub, star, starAsk } from "./star-prompt";

const IDLE_MS = 30_000;

/** A page load: a fresh window and its listeners, while the tab's storage stays. */
function reload() {
  page.events = new EventTarget();
  vi.stubGlobal("window", {
    addEventListener: page.events.addEventListener.bind(page.events),
    removeEventListener: page.events.removeEventListener.bind(page.events),
    open: (url: string) => void page.opened.push(url),
  });
}

/** Every time the ask came up. */
let asked = 0;
const stopCounting = starAsk.subscribe(() => {
  if (starAsk.now() === "ask") asked += 1;
});

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(core, { starred: false, asks: true, stars: true, answers: 0 });
  Object.assign(page, { focused: true, activeElement: null, fresh: true, opened: [] });
  page.session = new Map();
  vi.stubGlobal("document", {
    hasFocus: () => page.focused,
    get activeElement() {
      return page.activeElement;
    },
  });
  reload();
  vi.stubGlobal("navigator", {
    userActivation: {
      get isActive() {
        return page.fresh;
      },
    },
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => page.session.get(key) ?? null,
    setItem: (key: string, value: string) => page.session.set(key, value),
  });
});

afterEach(async () => {
  // Each test starts with no ask up, and none of its answers.
  if (starAsk.now()) dismissStar();
  await vi.advanceTimersByTimeAsync(0);
  asked = 0;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

afterAll(stopCounting);

/** Starts a fresh page load, asks, and leaves the page idle long enough to be asked. */
async function idleAsk() {
  reload();
  const asked = askForStarOnce();
  await vi.advanceTimersByTimeAsync(IDLE_MS);
  await asked;
}

describe("the ask for a star", () => {
  it("asks only once the focused page has been idle", async () => {
    const asking = askForStarOnce();
    await vi.advanceTimersByTimeAsync(IDLE_MS - 1);
    page.events.dispatchEvent(new Event("keydown"));
    await vi.advanceTimersByTimeAsync(IDLE_MS - 1);
    expect(starAsk.now()).toBeNull();

    page.focused = false;
    await vi.advanceTimersByTimeAsync(IDLE_MS);
    expect(starAsk.now()).toBeNull();

    page.focused = true;
    page.activeElement = { matches: (selector) => selector === "iframe" };
    page.events.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(IDLE_MS);
    expect(starAsk.now()).toBeNull();

    page.activeElement = null;
    page.events.dispatchEvent(new Event("pointerdown"));
    await vi.advanceTimersByTimeAsync(IDLE_MS);
    await asking;
    expect(starAsk.now()).toBe("ask");
  });

  it("asks once a session, a reload of the tab included", async () => {
    await idleAsk();
    await idleAsk();
    expect(asked).toBe(1);
    page.session.clear();
    await idleAsk();
    expect(asked).toBe(2);
    // Same page load, even without storage: still never asks twice.
    page.session.clear();
    const sameLoad = askForStarOnce();
    await vi.advanceTimersByTimeAsync(IDLE_MS);
    await sameLoad;
    expect(asked).toBe(2);
  });

  it("never asks once their GitHub account starred Auni, or they answered elsewhere", async () => {
    core.starred = true;
    await idleAsk();
    page.session.clear();
    core.starred = false;
    core.asks = false;
    await idleAsk();
    expect(asked).toBe(0);
  });

  it("skips a session core can't be reached in, and still asks when gh couldn't say", async () => {
    core.starred = "unreachable";
    await idleAsk();
    expect(asked).toBe(0);
    page.session.clear();
    core.starred = null;
    await idleAsk();
    expect(asked).toBe(1);
  });

  it("takes Dismiss as an answer, and closes", async () => {
    await idleAsk();
    dismissStar();
    await vi.advanceTimersByTimeAsync(0);
    expect(core.answers).toBe(1);
    expect(starAsk.now()).toBeNull();
  });

  it("stars in place, says Starring meanwhile, and thanks them in the same row", async () => {
    let starred: (value: boolean) => void = () => {};
    core.stars = new Promise((resolve) => (starred = resolve));
    await idleAsk();
    const starring = star();
    expect(starAsk.now()).toBe("starring");
    starred(true);
    await starring;
    expect(starAsk.now()).toBe("thanks");
    expect(page.opened).toEqual([]);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(starAsk.now()).toBeNull();
    // Core kept the star as the answer: nothing more to send.
    expect(core.answers).toBe(0);
  });

  it("opens GitHub when it can't star here, or offers to while the tap has gone stale", async () => {
    core.stars = false;
    await idleAsk();
    await star();
    expect(page.opened).toEqual(["https://github.com/jarrodwatts/auni"]);
    expect(starAsk.now()).toBeNull();
    await vi.advanceTimersByTimeAsync(0);
    expect(core.answers).toBe(1);

    page.session.clear();
    page.opened = [];
    page.fresh = false;
    await idleAsk();
    await star();
    expect(page.opened).toEqual([]);
    expect(starAsk.now()).toBe("open");
    openGitHub();
    expect(page.opened).toEqual(["https://github.com/jarrodwatts/auni"]);
  });
});
