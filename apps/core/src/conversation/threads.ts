import {
  ASK_TOOL_NAMES,
  isAsk,
  threadWaitingSchema,
  type messageWireSchema,
  type threadWireSchema,
} from "@auni/shared";
import { and, asc, desc, eq, exists, inArray, notInArray, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";

import { db } from "../db/client.ts";
import {
  actions,
  automations,
  messages,
  threads,
  type ActionRow,
  type MessageRow,
  type ThreadRow,
} from "../db/schema.ts";
import { askWaits } from "../asks.ts";
import { cardMoneys, filledFace } from "../money/recipes/index.ts";
import { askLine } from "../money/summaries.ts";
import { replyTargets } from "./history.ts";
import { publishThreadRow } from "./stream.ts";

/** A turn marker older than this is a crashed turn, not a running one. */
const TURN_STALE_MS = 30 * 60_000;

/** Whether a reply is being written in this thread right now. */
export function turnRunning(thread: Pick<ThreadRow, "turnStartedAt">): boolean {
  return (
    thread.turnStartedAt !== null && Date.now() - thread.turnStartedAt.getTime() < TURN_STALE_MS
  );
}

export type ThreadWire = z.input<typeof threadWireSchema>;
type MessageWire = z.input<typeof messageWireSchema>;

/** Money allowed in a thread, by legs: how many went through and how many didn't, of all of them. */
type Moving = NonNullable<ThreadWire["moving"]>;

type Waiting = NonNullable<ThreadWire["waiting"]>;

/** What a thread's row says beyond the thread itself: what waits on the person, what moves, and counts. */
interface RowFacts {
  /** The newest card still waiting on them: its sentence, and the card. */
  readonly waiting?: Waiting | null;
  /** Auni's last answer ends on a question nobody has answered. */
  readonly question?: boolean;
  readonly moving?: Moving | null;
  readonly watchCount?: number;
  readonly moveCount?: number;
}

/** A thread with a card still waiting on the person needs them. */
export function threadWire(thread: ThreadRow, facts: RowFacts = {}): ThreadWire {
  const running = turnRunning(thread);
  const waiting = facts.waiting ?? null;
  return {
    id: thread.id,
    title: thread.title,
    status: running ? "running" : waiting ? "needs_user" : "idle",
    runningSince: running ? (thread.turnStartedAt?.toISOString() ?? null) : null,
    actMode: thread.actMode,
    budgetUsd: thread.budgetUsd,
    notes: thread.notes?.trim() ? thread.notes : null,
    modelSelection: thread.modelSelection,
    watchCount: facts.watchCount ?? 0,
    moveCount: facts.moveCount ?? 0,
    pinnedAt: thread.pinnedAt?.toISOString() ?? null,
    archivedAt: thread.archivedAt?.toISOString() ?? null,
    waiting,
    asking: !running && (facts.question ?? false),
    unread: !running && threadUnread(thread),
    moving: facts.moving ?? null,
    lastActivityAt: thread.updatedAt.toISOString(),
    createdAt: thread.createdAt.toISOString(),
  };
}

/** An answer left since the person last looked. */
export function threadUnread(thread: Pick<ThreadRow, "repliedAt" | "readAt">): boolean {
  if (!thread.repliedAt) return false;
  return !thread.readAt || thread.readAt < thread.repliedAt;
}

/** What a move on a waiting card does, in its card's own short words: its button's. */
function waitingWords(row: ActionRow): string {
  if (isAsk(row.tool)) return askWaits(row);
  return filledFace(row)?.action ?? row.summary;
}

/**
 * Each thread's card waiting on the person: the one in front of its dock, the newest still to
 * allow (as the dock stacks them, since it answers the chat's last words), else a held move to
 * check or close (see money/held.ts). Said in one line as its tap is with its money, with the card itself as the
 * thread holds it.
 */
async function waitingCards(threadIds: readonly string[]): Promise<Map<string, Waiting>> {
  if (threadIds.length === 0) return new Map();
  const waiting = await db
    .select()
    .from(actions)
    .where(
      and(
        inArray(actions.threadId, [...threadIds]),
        or(eq(actions.status, "awaiting_permission"), eq(actions.phase, "needs_owner")),
      ),
    )
    .orderBy(asc(actions.seq));
  const asks = new Map<string, { says: string; card: string; leg: string | null }>();
  const toAllow = waiting.filter(({ status }) => status === "awaiting_permission").reverse();
  for (const action of [...toAllow, ...waiting.filter((action) => !toAllow.includes(action))]) {
    if (!action.threadId || asks.has(action.threadId)) continue;
    const held = action.phase === "needs_owner";
    const legs =
      action.proposalId && !held
        ? waiting.filter((leg) => leg.proposalId === action.proposalId)
        : [action];
    const moneys = cardMoneys(legs);
    const line = askLine(
      legs.map((leg, index) => ({ says: waitingWords(leg), money: moneys[index]! })),
    );
    if (!line) continue;
    asks.set(action.threadId, {
      says: held ? `Status unknown: ${line}` : line,
      card: action.proposalId ?? action.id,
      // A move held from a plan is the leg alone, not the plan it was on.
      leg: held && action.proposalId ? action.id : null,
    });
  }
  const cards = await keptCards(
    [...asks.keys()],
    [...asks.values()].map(({ card }) => card),
  );
  return new Map(
    [...asks].map(([threadId, { says, card, leg }]) => {
      const kept = cards.get(card);
      return [threadId, { says, card: (leg ? legCard(kept, leg) : kept) ?? null }];
    }),
  );
}

type WaitingCard = NonNullable<Waiting["card"]>;

/**
 * The cards `ids` names as their threads hold them: kept in a message, or on the answer a turn is
 * still giving. Only core's sealed cards reach either, so a row drawn from one says what its
 * sheet says. One that no longer reads as a card is left out.
 */
async function keptCards(
  threadIds: readonly string[],
  ids: readonly string[],
): Promise<Map<string, WaitingCard>> {
  if (ids.length === 0) return new Map();
  const cardsIn = (parts: SQL) =>
    sql`jsonb_path_query(${parts}, '$[*] ? (@.type == "data-cards").data.cards[*]')`;
  const kept = await db.execute<{ card: unknown }>(sql`
    select card from ${messages}, ${cardsIn(sql`${messages.parts}`)} as card
    where ${inArray(messages.threadId, [...threadIds])} and card->>'id' in ${[...ids]}
    union all
    select card from ${threads}, ${cardsIn(sql`${threads.answerSoFar} -> 'parts'`)} as card
    where ${inArray(threads.id, [...threadIds])} and card->>'id' in ${[...ids]}
  `);
  const cards = new Map<string, WaitingCard>();
  for (const { card } of kept) {
    const read = threadWaitingSchema.shape.card.safeParse(card);
    if (read.success && read.data) cards.set(read.data.id, read.data);
  }
  return cards;
}

/** One leg of a plan's card as a card of its own, from what the plan's card says of it. */
function legCard(plan: WaitingCard | undefined, leg: string): WaitingCard | null {
  if (plan?.kind !== "action_plan") return null;
  const found = plan.legs.find(({ actionReference }) => actionReference === leg);
  if (!found) return null;
  const { actionReference, tool, venue, logoUrl, logoName, summary } = found;
  const { lines, details, card, amount, flow, status } = found;
  return {
    id: actionReference,
    kind: "action",
    title: summary.slice(0, 160),
    updatedAt: plan.updatedAt,
    actionReference,
    tool,
    venue,
    logoUrl,
    logoName,
    summary,
    lines,
    details,
    card,
    amount,
    flow,
    status,
    error: null,
  };
}

/** The parts of a message that say whether it ends on a question, in order. */
type QuestionMark = { readonly type: string; readonly state?: unknown; readonly asks?: boolean };

/**
 * Whether an answer ends on a question still standing: its last suggest_replies asked one,
 * finished, and no card came after it. Options offered with no question are only the next things
 * the person might say, which wait on no one; counted, nearly every chat said "Your turn".
 */
export function endsOnQuestion(marks: readonly QuestionMark[]): boolean {
  const index = marks.findLastIndex(({ type }) => type === "tool-suggest_replies");
  const last = marks[index];
  if (!last?.asks || last.state !== "output-available") return false;
  return !marks.slice(index + 1).some(({ type }) => type === "data-cards");
}

/** The threads whose newest message is Auni asking something; anything the person sends after answers it. */
async function openQuestions(threadIds: readonly string[]): Promise<Set<string>> {
  if (threadIds.length === 0) return new Set();
  // Only the parts that decide it are read, not every answer's whole body.
  const latest = await db
    .selectDistinctOn([messages.threadId], {
      threadId: messages.threadId,
      role: messages.role,
      marks: sql<QuestionMark[]>`(
        select coalesce(jsonb_agg(jsonb_build_object('type', part->>'type', 'state', part->>'state', 'asks', part->'input'->>'question' is not null) order by at), '[]'::jsonb)
        from jsonb_array_elements(${messages.parts}) with ordinality as listed(part, at)
        where part->>'type' in ('tool-suggest_replies', 'data-cards')
      )`,
    })
    .from(messages)
    .where(inArray(messages.threadId, [...threadIds]))
    .orderBy(messages.threadId, desc(messages.createdAt));
  return new Set(
    latest
      .filter(({ role, marks }) => role === "assistant" && endsOnQuestion(marks))
      .map(({ threadId }) => threadId),
  );
}

/**
 * Each thread's money in motion, its cards' legs counted together: every
 * allowed card (a proposal, or a lone action) with a leg still running, and
 * every one that started since the person last read the thread, so how it
 * went stays on the row until they have read Auni's word on it. A leg held
 * for the owner is theirs to read on its own card, and one they closed while
 * it was held (closedByOwner) is counted as neither done nor failed: nothing
 * confirmed it went or didn't. Once nothing of its card runs, the card stays
 * on the row only for a leg of it that didn't go through, so what landed
 * beside a closed leg never reads as all of it.
 */
async function movingMoney(threadIds: readonly string[]): Promise<Map<string, Moving>> {
  if (threadIds.length === 0) return new Map();
  const closed = sql`coalesce(${actions.run} ->> 'settledBy' = 'owner', false)`;
  const running = sql`bool_or(${actions.status} = 'running')`;
  const unread = sql`(${threads.readAt} is null or max(${actions.startedAt}) > ${threads.readAt})`;
  const anyFailed = sql`bool_or(${actions.status} = 'failed' and not ${closed})`;
  const cards = await db
    .select({
      threadId: sql<string>`${actions.threadId}`,
      done: sql<number>`(count(*) filter (where ${actions.status} = 'done' and not ${closed}))::int`,
      failed: sql<number>`(count(*) filter (where ${actions.status} = 'failed' and not ${closed}))::int`,
      total: sql<number>`(count(*) filter (where not ${closed}))::int`,
    })
    .from(actions)
    .innerJoin(threads, eq(threads.id, actions.threadId))
    .where(
      and(
        inArray(actions.threadId, [...threadIds]),
        inArray(actions.status, ["running", "done", "failed"]),
        sql`${actions.phase} is distinct from 'needs_owner'`,
      ),
    )
    .groupBy(actions.threadId, threads.readAt, sql`coalesce(${actions.proposalId}, ${actions.id})`)
    .having(sql`${running} or (${unread} and (not bool_or(${closed}) or ${anyFailed}))`);
  const moving = new Map<string, Moving>();
  for (const { threadId, done, failed, total } of cards) {
    const sum = moving.get(threadId) ?? { done: 0, failed: 0, total: 0 };
    moving.set(threadId, {
      done: sum.done + done,
      failed: sum.failed + failed,
      total: sum.total + total,
    });
  }
  return moving;
}

/** Count of active watches attached to each thread. */
async function activeWatchCounts(threadIds: readonly string[]): Promise<Map<string, number>> {
  if (threadIds.length === 0) return new Map();
  const rows = await db
    .select({
      threadId: automations.threadId,
      count: sql<number>`count(*)::int`,
    })
    .from(automations)
    .where(and(inArray(automations.threadId, [...threadIds]), eq(automations.status, "active")))
    .groupBy(automations.threadId);
  return new Map(rows.map((row) => [row.threadId, row.count]));
}

/** Count of settled or running money cards in each thread (so the inspector knows when there is activity). */
async function moneyMoveCounts(threadIds: readonly string[]): Promise<Map<string, number>> {
  if (threadIds.length === 0) return new Map();
  const rows = await db
    .select({
      threadId: sql<string>`${actions.threadId}`,
      count: sql<number>`count(distinct coalesce(${actions.proposalId}, ${actions.id}))::int`,
    })
    .from(actions)
    .where(
      and(
        inArray(actions.threadId, [...threadIds]),
        inArray(actions.status, ["running", "done"]),
        notInArray(actions.tool, [...ASK_TOOL_NAMES]),
      ),
    )
    .groupBy(actions.threadId);
  return new Map(rows.map((row) => [row.threadId, row.count]));
}

async function rowFacts(threadIds: readonly string[]) {
  const [waiting, questions, moving, watches, moves] = await Promise.all([
    waitingCards(threadIds),
    openQuestions(threadIds),
    movingMoney(threadIds),
    activeWatchCounts(threadIds),
    moneyMoveCounts(threadIds),
  ]);
  return (id: string): RowFacts => ({
    waiting: waiting.get(id) ?? null,
    question: questions.has(id),
    moving: moving.get(id) ?? null,
    watchCount: watches.get(id) ?? 0,
    moveCount: moves.get(id) ?? 0,
  });
}

/**
 * Every conversation, archived ones too: the web lists the rest, and opens an archived one search
 * finds. Threads with no messages yet (the main conversation, made just before Auni speaks in it)
 * stay hidden.
 */
export async function listThreads(): Promise<ThreadWire[]> {
  const rows = await db
    .select()
    .from(threads)
    .where(
      exists(
        db
          .select({ one: sql`1` })
          .from(messages)
          .where(eq(messages.threadId, threads.id)),
      ),
    )
    .orderBy(desc(threads.updatedAt));
  const facts = await rowFacts(rows.map((thread) => thread.id));
  return rows.map((thread) => threadWire(thread, facts(thread.id)));
}

export async function readThreadWire(threadId: string): Promise<ThreadWire | undefined> {
  const [thread] = await db.select().from(threads).where(eq(threads.id, threadId));
  return thread ? rowWire(thread) : undefined;
}

/** A thread already read, as its row in the list says it. */
export async function rowWire(thread: ThreadRow): Promise<ThreadWire> {
  const facts = await rowFacts([thread.id]);
  return threadWire(thread, facts(thread.id));
}

/**
 * Tells the owner's open tabs a thread's row changed (a turn began or ended,
 * an action was allowed, a title arrived, autonomy or model changed). Best effort.
 */
export async function publishThread(threadId: string): Promise<void> {
  try {
    const thread = await readThreadWire(threadId);
    if (thread) publishThreadRow(thread);
  } catch (error) {
    console.error("live thread publish failed", error);
  }
}

export async function threadById(threadId: string): Promise<ThreadRow | undefined> {
  const [row] = await db.select().from(threads).where(eq(threads.id, threadId));
  return row;
}

export async function threadMessages(threadId: string): Promise<MessageRow[]> {
  return db
    .select()
    .from(messages)
    .where(eq(messages.threadId, threadId))
    .orderBy(asc(messages.createdAt));
}

export function messagesWire(rows: readonly MessageRow[]): MessageWire[] {
  const targets = replyTargets(rows);
  return rows.map((row) => {
    // The one it answers as kept with it, else the owner's message before it.
    const replyToId = row.metadata.replyToId ?? targets.get(row.id);
    return {
      id: row.id,
      role: row.role,
      // Stored as the UI message parts the turn streamed.
      parts: row.parts as MessageWire["parts"],
      metadata: {
        ...row.metadata,
        createdAt: row.createdAt.toISOString(),
        origin: row.origin,
        ...(row.supersedesId ? { supersedesId: row.supersedesId } : {}),
        ...(row.role === "assistant" && replyToId ? { replyToId } : {}),
      },
    };
  });
}
