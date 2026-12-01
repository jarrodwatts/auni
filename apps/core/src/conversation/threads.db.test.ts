import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "../db/client.ts";
import { actions, messages, threads } from "../db/schema.ts";
import { insertAction, insertThread, wipe } from "../test/db.ts";
import { listThreads } from "./threads.ts";

beforeEach(() => wipe(threads, messages));

const question = {
  type: "tool-suggest_replies",
  toolCallId: "call-1",
  state: "output-available",
  input: { question: "Want me to watch it?", options: [{ label: "Yes" }, { label: "No" }] },
  output: "Asked",
};

const at = (minute: number) => new Date(Date.UTC(2026, 9, 9, 12, minute));

/** The person's one listed thread's money in motion. */
async function moving() {
  const [thread] = await listThreads();
  return thread?.moving;
}

async function say(threadId: string, role: "user" | "assistant", parts: unknown[], minute: number) {
  await db.insert(messages).values({
    threadId,
    role,
    parts,
    createdAt: at(minute),
  });
}

/** A money card as a tool's result seals it into the thread. */
function cardOf(actionReference: string, name: string) {
  return {
    id: actionReference,
    kind: "action",
    title: `Buy about $250 of ${name}`,
    updatedAt: at(1).toISOString(),
    actionReference,
    tool: "stock_trade",
    venue: "stocks",
    logoUrl: `https://example.com/${name}.png`,
    logoName: name,
    summary: `Buy about $250 of ${name}`,
    lines: [],
    details: {},
    card: {
      title: `Buy ${name} for {amount}`,
      action: "Buy {amount}",
      working: `Buying ${name}`,
      context: null,
      figures: [],
      finePrint: null,
      receipt: { title: `Bought ${name}`, detail: null, amount: "spent" },
    },
    amount: { currency: { code: "USDC", decimals: 6 }, baseUnits: "250000000" },
    flow: "in",
    status: "awaiting_permission",
    error: null,
  } as const;
}

const cardsPart = (cards: readonly unknown[]) => ({ type: "data-cards", id: "m", data: { cards } });

describe("listThreads", () => {
  it("says which threads end on Auni's question, until the person answers it", async () => {
    const open = await insertThread();
    const answered = await insertThread();
    const settled = await insertThread();
    const offered = await insertThread();
    await say(open.id, "user", [{ type: "text", text: "Pearl?" }], 1);
    await say(open.id, "assistant", [question, { type: "text", text: "Here's Pearl." }], 2);
    await say(answered.id, "assistant", [question], 1);
    await say(answered.id, "user", [{ type: "text", text: "Yes" }], 2);
    await say(settled.id, "assistant", [question, { type: "data-cards", data: {} }], 1);
    const nextThings = { options: question.input.options };
    await say(offered.id, "assistant", [{ ...question, input: nextThings }], 1);

    const asking = Object.fromEntries((await listThreads()).map(({ id, asking }) => [id, asking]));
    expect(asking).toEqual({
      [open.id]: true,
      [answered.id]: false,
      [settled.id]: false,
      [offered.id]: false,
    });
  });

  it("counts a card's legs while any runs, and every running card in the thread together", async () => {
    const thread = await insertThread();
    await say(thread.id, "assistant", [{ type: "text", text: "Here's the plan." }], 1);
    const proposalId = randomUUID();
    const leg = (status: "running" | "done" | "failed") =>
      insertAction({ threadId: thread.id, proposalId, status, startedAt: at(3) });
    await Promise.all([leg("done"), leg("failed"), leg("running"), leg("running")]);
    await insertAction({ threadId: thread.id, status: "running", startedAt: at(4) });

    expect(await moving()).toEqual({ done: 1, failed: 1, total: 5 });
  });

  it("keeps a settled card on the row until the person reads past its start", async () => {
    const thread = await insertThread({ readAt: at(2) });
    await say(thread.id, "assistant", [{ type: "text", text: "Done." }], 1);
    const proposalId = randomUUID();
    await insertAction({
      threadId: thread.id,
      proposalId,
      status: "done",
      startedAt: at(3),
    });
    await insertAction({
      threadId: thread.id,
      proposalId,
      status: "done",
      startedAt: at(4),
    });

    expect(await moving()).toEqual({ done: 2, failed: 0, total: 2 });
    await db.update(threads).set({ readAt: at(5) });
    expect(await moving()).toBeNull();
  });

  // Closed by the owner while held, a move is recorded done or failed with only its run saying
  // so: its chat's row read "Went through" or "Didn't go through", where nothing confirmed either
  // (2026-12-01 review). It is the owner's own card, as a held one is.
  it("leaves out a move the owner closed while it was held, as it does one still held", async () => {
    const thread = await insertThread();
    await say(thread.id, "assistant", [{ type: "text", text: "Done." }], 1);
    await insertAction({
      threadId: thread.id,
      status: "done",
      startedAt: at(3),
      run: { held: "unrecorded", settledBy: "owner" },
    });
    await insertAction({
      threadId: thread.id,
      status: "failed",
      failureKind: "sent",
      startedAt: at(4),
      run: { settledBy: "owner" },
    });

    expect(await moving()).toBeNull();
  });

  // One leg of a card landed and the owner closed the other: the row said "Went through" in green
  // for the whole card, as though all of it had (codex on #31, 2026-12-01).
  it("never says a card with a move the owner closed went through", async () => {
    const thread = await insertThread();
    await say(thread.id, "assistant", [{ type: "text", text: "Done." }], 1);
    const proposalId = randomUUID();
    const leg = (fields: Parameters<typeof insertAction>[0]) =>
      insertAction({ threadId: thread.id, proposalId, startedAt: at(3), ...fields });
    await leg({ status: "done" });
    await leg({ status: "done", run: { held: "unrecorded", settledBy: "owner" } });
    expect(await moving()).toBeNull();
    // While another of its legs runs, it is money moving, and the closed one is counted as neither.
    await leg({ status: "running" });
    expect(await moving()).toEqual({ done: 1, failed: 0, total: 2 });
  });

  // A plan with one leg failed and another the owner closed dropped off the row whole, the
  // failure the owner hadn't read with it (codex on #31, 2026-12-01).
  it("still says a card's leg that didn't go through beside one the owner closed", async () => {
    const thread = await insertThread();
    await say(thread.id, "assistant", [{ type: "text", text: "Done." }], 1);
    const proposalId = randomUUID();
    const leg = (fields: Parameters<typeof insertAction>[0]) =>
      insertAction({ threadId: thread.id, proposalId, startedAt: at(3), ...fields });
    await leg({ status: "failed", failureKind: "funds" });
    await leg({ status: "failed", failureKind: "sent", run: { settledBy: "owner" } });
    expect(await moving()).toEqual({ done: 0, failed: 1, total: 1 });
  });

  it("says what a waiting card asks as its button does, with its money", async () => {
    const sell = await insertThread();
    const buy = await insertThread();
    const key = await insertThread();
    for (const thread of [sell, buy, key]) {
      await say(thread.id, "assistant", [{ type: "text", text: "Here it is." }], 1);
    }
    const face = (action: string) => ({
      title: action,
      action,
      working: action,
      context: "Will the Fed cut rates in December?",
      figures: [],
      finePrint: null,
      receipt: { title: action, detail: null, amount: null },
    });
    await insertAction({
      threadId: sell.id,
      status: "awaiting_permission",
      summary: 'Sell 310 Yes shares on "Will the Fed cut rates in December?"',
      amountUsd: "0",
      details: { returnsUsd: "201.50" },
      card: face("Sell Yes"),
    });
    await insertAction({
      threadId: buy.id,
      status: "awaiting_permission",
      amountUsd: "250",
      card: face("Buy {amount}"),
    });
    await insertAction({
      threadId: key.id,
      status: "awaiting_permission",
      tool: "request_secret",
      summary: "Elfa API key",
      amountUsd: "0",
      input: { field: "ELFA_API_KEY", app: "elfa", why: "To read what's being said" },
    });

    const lines = Object.fromEntries(
      (await listThreads()).map(({ id, waiting }) => [id, waiting?.says]),
    );
    expect(lines).toEqual({
      [sell.id]: "Sell Yes, about $201.50 back",
      [buy.id]: "Buy $250",
      [key.id]: "Paste your Elfa key",
    });
  });

  it("carries the waiting card as its thread holds it, so a row draws what its sheet does", async () => {
    const single = await insertThread();
    const planned = await insertThread();
    const unseen = await insertThread();
    const buy = await insertAction({
      threadId: single.id,
      status: "awaiting_permission",
      amountUsd: "250",
    });
    const proposalId = randomUUID();
    const legs = await Promise.all(
      ["Nvidia", "Tesla"].map((name) =>
        insertAction({
          threadId: planned.id,
          proposalId,
          status: "running",
          summary: `Buy about $900 of ${name}`,
          amountUsd: "900",
        }),
      ),
    );
    // One leg of the plan was sent and never heard back: it waits on the owner alone.
    await db.update(actions).set({ phase: "needs_owner" }).where(eq(actions.id, legs[1]!.id));
    await insertAction({ threadId: unseen.id, status: "awaiting_permission", amountUsd: "40" });
    await say(single.id, "assistant", [cardsPart([cardOf(buy.id, "Nvidia")])], 1);
    // A second card asked after it comes to the front of the dock: the row is the one in front.
    const later = await insertAction({ threadId: single.id, status: "awaiting_permission" });
    const card = cardOf(later.id, "Tesla");
    await say(single.id, "assistant", [cardsPart([card])], 2);
    const plan = {
      id: proposalId,
      kind: "action_plan",
      title: "AI buildout picks",
      updatedAt: at(1).toISOString(),
      proposalId,
      action: "Buy both for {amount}",
      moves: [],
      legs: legs.map((leg, index) => {
        const card = cardOf(leg.id, index === 0 ? "Nvidia" : "Tesla");
        const { actionReference, tool, venue, logoUrl, logoName, summary, lines } = card;
        const { details, card: face, amount, flow, status } = card;
        return {
          ...{ actionReference, tool, venue, logoUrl, logoName, summary, lines, details },
          ...{ card: face, amount, flow, status, line: null },
        };
      }),
    };
    await say(planned.id, "assistant", [cardsPart([plan])], 1);
    await say(unseen.id, "assistant", [{ type: "text", text: "Cut off." }], 1);

    const waiting = Object.fromEntries(
      (await listThreads()).map(({ id, waiting }) => [id, waiting?.card ?? null]),
    );
    expect(waiting[single.id]).toEqual(card);
    // The held leg is its own card, drawn from what the plan's card said of it.
    expect(waiting[planned.id]).toMatchObject({
      kind: "action",
      id: legs[1]!.id,
      logoName: "Tesla",
      summary: "Buy about $250 of Tesla",
    });
    // A move whose card no message holds (a turn cut off as it recorded it) has none to draw.
    expect(waiting[unseen.id]).toBeNull();
  });

  it("leaves out a card that was declined, waits, or started before the person last read", async () => {
    const thread = await insertThread({ readAt: at(5) });
    await say(thread.id, "assistant", [{ type: "text", text: "Want it?" }], 1);
    await insertAction({ threadId: thread.id, status: "cancelled" });
    await insertAction({ threadId: thread.id, status: "awaiting_permission" });
    await insertAction({ threadId: thread.id, status: "failed", startedAt: at(3) });

    expect(await moving()).toBeNull();
  });

  it("calls an answer unread until the thread is read after it", async () => {
    const thread = await insertThread();
    await say(thread.id, "assistant", [{ type: "text", text: "Done." }], 1);
    const unread = async () => (await listThreads())[0]?.unread;

    expect(await unread()).toBe(false);
    await db.update(threads).set({ repliedAt: sql`now() - interval '1 minute'` });
    expect(await unread()).toBe(true);
    await db.update(threads).set({ readAt: sql`now()` });
    expect(await unread()).toBe(false);
  });
});
