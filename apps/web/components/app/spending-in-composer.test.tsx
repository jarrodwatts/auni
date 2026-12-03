// @vitest-environment happy-dom
import type { ThreadId } from "@auni/shared";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Thread } from "@/lib/data/views";

const core = vi.hoisted(() => ({ update: vi.fn(), list: vi.fn() }));

vi.mock("@/components/personalization/use-me", () => ({
  useMe: () => ({ reach: { staysOn: { stays: true }, machine: "this Mac" } }),
}));
vi.mock("@/components/app/app-dialogs", () => ({
  useAppDialogs: () => ({ openSettings: () => undefined }),
}));
// Core saving a chat change (PATCH /threads/:id), answered when a test says.
vi.mock("@/lib/data/threads", async (actual) => ({
  ...(await actual<typeof import("@/lib/data/threads")>()),
  updateThread: core.update,
}));
// The chat's row as the list keeps it, read from core (Spending's chip reads it, a change patches
// it); the AI picker and what's left of the budget aren't what this is about.
const useListed = () =>
  useQuery<readonly Thread[]>({ queryKey: ["threads"], queryFn: core.list, staleTime: Infinity })
    .data ?? [];
vi.mock("@/components/app/use-threads", async (actual) => ({
  ...(await actual<typeof import("@/components/app/use-threads")>()),
  useThreads: () => ({ threads: useListed() }),
  useThread: (threadId: ThreadId) => useListed().find(({ id }) => id === threadId),
}));
vi.mock("@/components/portfolio/use-portfolio", () => ({
  useThreadState: () => ({ data: null }),
}));
vi.mock("@/components/app/model-picker", () => ({ ModelPicker: () => null }));

import { AutonomyPicker } from "./autonomy-picker";
import { Composer } from "./composer";
import { ChatComposer } from "./composer-controls";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function draw(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(node));
  return host;
}

/** What an element says to a screen reader: the pill's "Let go to..." waits hidden until held. */
function said(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll("[aria-hidden]")) hidden.remove();
  return copy.textContent ?? "";
}

/**
 * Holds "Hold to turn on Auto" as a screen reader does, once the pill has been there long enough
 * for a press to count: the first activation fills it, the second within 4s sends.
 */
async function holdToTurnOn(times = 2) {
  await act(async () => new Promise((done) => setTimeout(done, 600)));
  const pill = document.querySelector<HTMLButtonElement>("[data-pill]")!;
  expect(said(pill)).toBe("Hold to turn on Auto");
  for (let press = 0; press < times; press += 1) await act(async () => pill.click());
}

/**
 * Opens Spending from Ask first: the track it leads with on Ask first, as on Auto (2026-12-03
 * council), and Auto's budget under it straight away.
 */
async function openAuto(host: HTMLElement) {
  await act(async () =>
    host.querySelector<HTMLButtonElement>("[data-testid=autonomy-picker]")!.click(),
  );
  const ways = [
    ...document.querySelectorAll(
      '[role=dialog][aria-label="Spending"] [role=radiogroup] [role=radio]',
    ),
  ];
  expect(ways.map((way) => way.getAttribute("aria-checked"))).toEqual(["true", "false"]);
}

// Spending's menu is a portal, but React hands its events up the tree it sits in: in a chat that
// is the reply box's own form, so Turn on used to send whatever draft sat in the box.
describe("Spending in a chat's box", () => {
  it("turns Auto on without sending the draft in the box", async () => {
    const sent = vi.fn();
    const changed = vi.fn();
    const host = await draw(
      <Composer
        placeholder="Reply"
        initialMessage="half-written thought, not ready"
        onSubmit={sent}
        controls={
          <AutonomyPicker box="over" actMode="ask_first" budgetUsd="0" onChange={changed} />
        }
      />,
    );
    await openAuto(host);
    await holdToTurnOn();
    expect(changed).toHaveBeenCalledWith({ actMode: "within_limits", budgetUsd: "500" });
    expect(sent).not.toHaveBeenCalled();
    expect(host.querySelector("textarea")!.value).toBe("half-written thought, not ready");
  });

  // Auto lets money move unasked: it is granted only as a move is allowed, by the hold, never by
  // a tap or by Enter in the budget.
  it("never turns Auto on from a tap, or from Enter in the budget", async () => {
    const changed = vi.fn();
    const host = await draw(
      <Composer
        placeholder="Reply"
        onSubmit={() => undefined}
        controls={
          <AutonomyPicker box="over" actMode="ask_first" budgetUsd="0" onChange={changed} />
        }
      />,
    );
    await openAuto(host);
    const budget = document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
    await act(async () => budget.form!.requestSubmit());
    await holdToTurnOn(1);
    expect(changed).not.toHaveBeenCalled();
  });

  it("never focuses the draft for a click inside one of its menus", async () => {
    const host = await draw(
      <Composer
        placeholder="Reply"
        onSubmit={() => undefined}
        controls={
          <AutonomyPicker box="over" actMode="ask_first" budgetUsd="0" onChange={() => undefined} />
        }
      />,
    );
    await openAuto(host);
    const words = document.querySelector<HTMLElement>('[role="radiogroup"]')!;
    await act(async () => words.click());
    expect(document.activeElement).not.toBe(host.querySelector("textarea"));
  });

  // On Auto already, the sheet shows the budget with nothing to grant; a new figure offers
  // "Hold to raise from $4,000" at once, and the budget Auto has stays until that hold.
  it("offers Hold to raise from the budget once the figure moves, and keeps the budget until it is held", async () => {
    const changed = vi.fn();
    const host = await draw(
      <AutonomyPicker
        box="over"
        actMode="within_limits"
        budgetUsd="4000"
        freeBudgetUsd="1300"
        onChange={changed}
      />,
    );
    await act(async () =>
      host.querySelector<HTMLButtonElement>("[data-testid=autonomy-picker]")!.click(),
    );
    expect(document.querySelector("[data-pill]")).toBeNull();
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[aria-label="Raise the budget"]')!.click(),
    );
    expect(document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!.value).toBe(
      "5,000",
    );
    await act(async () => new Promise((done) => setTimeout(done, 600)));
    const pill = document.querySelector<HTMLButtonElement>("[data-pill]")!;
    expect(said(pill)).toBe("Hold to raise from $4,000");
    expect(changed).not.toHaveBeenCalled();
    for (let press = 0; press < 2; press += 1) await act(async () => pill.click());
    expect(changed).toHaveBeenCalledWith({ actMode: "within_limits", budgetUsd: "5000" });
  });

  // On Auto the sheet leads with the two ways to run, and its hold says which way a new figure
  // moves the budget: no "+$1,000" line beside the figure saying it again (2026-12-02 council).
  it("leads with Ask first | Auto, and names the budget's way only on the hold", async () => {
    const host = await draw(
      <AutonomyPicker
        box="over"
        actMode="within_limits"
        budgetUsd="4000"
        freeBudgetUsd="1300"
        onChange={() => undefined}
      />,
    );
    await act(async () =>
      host.querySelector<HTMLButtonElement>("[data-testid=autonomy-picker]")!.click(),
    );
    const sheet = () => document.querySelector('[role=dialog][aria-label="Spending"]')!;
    const ways = [...sheet().querySelectorAll('[role="radiogroup"] [role="radio"]')];
    expect(ways.map((way) => [way.textContent, way.getAttribute("aria-checked")])).toEqual([
      ["Ask first", "false"],
      ["Auto", "true"],
    ]);
    const press = (label: string) =>
      act(async () =>
        document.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click(),
      );
    await press("Raise the budget");
    await act(async () => new Promise((done) => setTimeout(done, 600)));
    expect(said(sheet().querySelector("[data-pill]")!)).toBe("Hold to raise from $4,000");
    expect(sheet().textContent).not.toMatch(/[+−]\$/u);
    // A step down from $5,000 is $2,500, under the $4,000 it has.
    await press("Lower the budget");
    expect(said(sheet().querySelector("[data-pill]")!)).toBe("Hold to lower from $4,000");
  });

  it("offers the budget Auto had when it is turned back on", async () => {
    // Auto was on at $100, then paused to Ask first: core keeps its budget for next time.
    const host = await draw(
      <AutonomyPicker box="over" actMode="ask_first" budgetUsd="100" onChange={() => undefined} />,
    );
    await openAuto(host);
    expect(document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!.value).toBe(
      "100",
    );
  });
});

// On a phone a new take's sheet stands over the box at the thumb, where Auni and the question
// are: the stage is told how much room it takes, so they keep above it, and given it back.
describe("Spending in a new take's box", () => {
  it("tells the take's stage the room its sheet takes while it is open", async () => {
    const host = await draw(
      <section data-sheet-room="">
        <Composer
          placeholder="I think…"
          onSubmit={() => undefined}
          controls={
            <AutonomyPicker
              box="under"
              actMode="ask_first"
              budgetUsd="0"
              onChange={() => undefined}
            />
          }
        />
      </section>,
    );
    const stage = host.querySelector("section")!;
    expect(stage.style.getPropertyValue("--sheet-room")).toBe("");
    await openAuto(host);
    // Its height (none, drawn here) and the 16px it stands off the box.
    expect(stage.style.getPropertyValue("--sheet-room")).toBe("16px");
    await act(async () =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
    expect(document.querySelector('[role=dialog][aria-label="Spending"]')).toBeNull();
    expect(stage.style.getPropertyValue("--sheet-room")).toBe("");
  });
});

const THREAD = "5c23cd4e-a312-4a1b-ad1a-01316f33be02" as ThreadId;

/**
 * "AI buildout", on Auto with $4,000, in its box with a buy written in it, and core holding each
 * save of its Spending until told.
 */
async function chatOnAuto() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const chat = {
    id: THREAD,
    title: "AI buildout",
    actMode: "within_limits",
    budgetUsd: "4000.00",
    modelSelection: null,
  } as Partial<Thread> as Thread;
  client.setQueryData<readonly Thread[]>(["threads"], [chat]);
  // Core keeps it as it was until a save goes through.
  core.list.mockReset().mockResolvedValue([chat]);
  const saves: { body: unknown; settle: (ok: boolean) => void }[] = [];
  core.update.mockReset().mockImplementation(
    (_threadId: ThreadId, change: Partial<Thread>) =>
      new Promise((resolve, reject) =>
        saves.push({
          body: change,
          settle: (ok) =>
            ok ? resolve({ ...chat, ...change }) : reject(new Error("core is down")),
        }),
      ),
  );
  const sent = vi.fn();
  const host = await draw(
    <QueryClientProvider client={client}>
      <ChatComposer
        threadId={THREAD}
        placeholder="Reply"
        initialMessage="Buy $250 of Nvidia"
        onSubmit={sent}
      />
    </QueryClientProvider>,
  );
  return { host, saves, sent };
}

/** Switches to Ask first from the box's chip, which stays in the box, as a new take's does. */
async function askFirst(host: HTMLElement) {
  await act(async () =>
    host.querySelector<HTMLButtonElement>("[data-testid=autonomy-picker]")!.click(),
  );
  await act(async () =>
    document.querySelector<HTMLElement>('[role=dialog] [data-mode="ask_first"]')!.click(),
  );
}

/** Core answers a save, and what hears of it (on the next task, as Query tells) has. */
const answer = (save: { settle: (ok: boolean) => void }, ok: boolean) =>
  act(async () => {
    save.settle(ok);
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

const enter = (host: HTMLElement) =>
  act(async () =>
    host
      .querySelector("textarea")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
  );

// Spending switched to Ask first and a buy sent straight after: the buy went before core had
// saved Ask first, and ran on its own under the Auto budget the chip no longer showed (2026-12-01
// review, seen in the demo with core taking 3s to save).
describe("a chat's box while its Spending is being saved", () => {
  it("sends nothing until core has saved it, then sends", async () => {
    const { host, saves, sent } = await chatOnAuto();
    await askFirst(host);
    expect(saves.map(({ body }) => body)).toEqual([{ actMode: "ask_first" }]);
    await enter(host);
    expect(sent).not.toHaveBeenCalled();
    expect(host.querySelector("textarea")!.value).toBe("Buy $250 of Nvidia");
    await answer(saves[0]!, true);
    await enter(host);
    expect(sent).toHaveBeenCalledWith("Buy $250 of Nvidia");
  });

  it("keeps the words unsent when it couldn't be saved, and the chip says what core has", async () => {
    const { host, saves, sent } = await chatOnAuto();
    await askFirst(host);
    await answer(saves[0]!, false);
    expect(sent).not.toHaveBeenCalled();
    expect(host.querySelector("textarea")!.value).toBe("Buy $250 of Nvidia");
    expect(host.querySelector("[data-testid=autonomy-picker]")!.getAttribute("data-mode")).toBe(
      "auto",
    );
  });

  // Ask first, then Auto again, both still saving when core went down: each change rolled the chip
  // back to what it showed as it was asked, so the second put back the first's Ask first. Send
  // came back with the chip on Ask first while core still had Auto (codex on #28, 2026-12-01).
  it("says what core has once changes that overlapped all fail, before it sends", async () => {
    const { host, saves, sent } = await chatOnAuto();
    await askFirst(host);
    await openAuto(host);
    await holdToTurnOn();
    await answer(saves[0]!, false);
    await answer(saves[1]!, false);
    expect(host.querySelector("[data-testid=autonomy-picker]")!.getAttribute("data-mode")).toBe(
      "auto",
    );
    // Once core's list is read again after both refusals (on a busy machine, a few ticks later
    // than 10ms), the box sends.
    await vi.waitFor(async () => {
      await enter(host);
      expect(sent).toHaveBeenCalledWith("Buy $250 of Nvidia");
    });
  });
});
