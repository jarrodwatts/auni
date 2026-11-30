"use client";

import "./dock.css";

import {
  NETWORKS,
  type ActionCardWire,
  type ActionPlanCardWire,
  type ActionRecordId,
  type ActionWire,
  type AskCardWire,
} from "@auni/shared";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { mustPairAgain } from "@/components/auth/pair-again";
import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import { CoreApiError } from "@/lib/core";
import {
  actionKey,
  decideAction,
  readAction,
  retryAction,
  RUNNING_POLL_MS,
} from "@/lib/data/actions";
import { useRefreshApps } from "@/lib/data/apps";
import {
  decideProposal,
  getProposal,
  retryProposal,
  type LiveProposal,
} from "@/lib/data/proposals";
import { readWithdrawal } from "@/lib/data/withdrawals";
import { formatUsd } from "@/lib/money";

import { listenLive } from "@/lib/data/live";

import { useDockBoard } from "./dock-board";
import { allowCameTo, dockCardsKept } from "./dock-cards";
import { DockStage, type DockThread } from "./dock-stage";
import { prepareAudio } from "./feedback";
import { MoveSheet, type AllowResult, type Instead, type SheetEnd } from "./move-sheet";
import { SecretSheet } from "./secret-sheet";
import { docked, planStanding, standingOf, type SessionStep, type Standing } from "./settle";
import { isSecret, sheetOf, targetOf, type SheetModel } from "./sheet-model";
import { bringForward, restack } from "./stack";

/**
 * The dock: where a card that waits on the owner lives, directly above the composer, at the
 * bottom of its chat (direction.md 3). It never sits in the scrolling thread, and the thread
 * shows no stand-in while it waits. One sheet, oldest in front; the rest whole behind it, a 6px
 * edge each. Allowed, it plays its moment and folds into its receipt row at the thread's end;
 * declined, it sinks back behind the composer and leaves a quiet row. The thread rides every
 * change of the dock's height on the same spring, so nothing jumps (dock-stage.ts).
 */

export type DockCard = ActionCardWire | ActionPlanCardWire | AskCardWire;
export type { DockThread };

/**
 * How often a move the owner just allowed here is read while it runs, so its check draws within
 * a moment of core's done (direction.md 7.5), rather than at the next of the slower reads.
 */
const WATCHED_POLL_MS = 250;

/** How often a plan waiting for money to land checks whether enough has. */
const FUNDING_POLL_MS = 3_000;

/** The phone's width, under which a sheet folds to one line when the owner reads far back. */
const PHONE = "(max-width: 639px)";

/** Now, on the document's timeline. */
const clock = () => performance.now();

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => b[index] === id);

export function MoneyDock({
  cards: given,
  threadId,
  pane,
  thread,
  linked,
  onDocked,
}: {
  /** Every card the chat has that a dock could hold, in the order core made them. */
  readonly cards: readonly DockCard[];
  /** Its chat: when core says the chat's row changed, the cards waiting here are read again. */
  readonly threadId: string;
  /** Where the dock says how much room it takes (`--money-dock`), for the thread's foot. */
  readonly pane: HTMLElement | null;
  readonly thread: () => DockThread;
  /** A card a link opened the chat for: brought to the front. */
  readonly linked: string | null;
  /** Whether a sheet is docked, so the composer can say "Ask about this move". */
  readonly onDocked: (docked: boolean) => void;
}) {
  const board = useDockBoard();
  const [stage] = useState(() => new DockStage(board));
  const queryClient = useQueryClient();
  const refreshMoney = useRefreshMoney();
  const refreshApps = useRefreshApps();
  const { openAddMoney } = useAppDialogs();
  // Plans the owner opened Add money for: read again until enough has landed.
  const [watching, setWatching] = useState<ReadonlySet<string>>(new Set());
  // How far the owner's own moment with each card has got on this device.
  const [session, setSession] = useState<ReadonlyMap<string, SessionStep>>(new Map());
  /** How often a card is read again: fast while the owner watches it go, else as it runs. */
  const pace = (id: string, running: boolean) =>
    running ? (session.get(id) === "committed" ? WATCHED_POLL_MS : RUNNING_POLL_MS) : false;
  // Cards that left without the owner's hand here (allowed elsewhere, taken back, replaced)
  // sink back quietly, and their rows come in.
  const [leaving, setLeaving] = useState<ReadonlyMap<string, "fold" | "sink">>(new Map());
  // The docked cards, front first.
  const [order, setOrder] = useState<readonly string[]>([]);

  // Every card the dock was handed, in the order it first saw them (dockCardsKept).
  const [known, setKnown] = useState<ReadonlyMap<string, DockCard>>(new Map());
  if (given.some((card) => known.get(card.id) !== card))
    setKnown((was) => new Map([...was, ...given.map((card) => [card.id, card] as const)]));
  const cards = dockCardsKept(
    known,
    given,
    (id) => order.includes(id) || session.has(id) || leaving.has(id),
  );

  // ---------------------------------------------------------------- where each card stands

  const singles = cards.filter(
    (card): card is ActionCardWire | AskCardWire => card.kind !== "action_plan",
  );
  const plans = cards.filter((card): card is ActionPlanCardWire => card.kind === "action_plan");
  const actions = useQueries({
    queries: singles.map((card) => ({
      queryKey: actionKey(card.actionReference),
      queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
        readAction(card.actionReference, signal),
      refetchInterval: ({ state }: { readonly state: { readonly data?: ActionWire } }) =>
        pace(card.id, state.data?.status === "running" && state.data.phase !== "needs_owner"),
    })),
  });
  const proposals = useQueries({
    queries: plans.map((card) => ({
      queryKey: ["proposal", card.proposalId],
      queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
        getProposal(card.proposalId, signal),
      refetchInterval: ({ state }: { readonly state: { readonly data?: LiveProposal } }) =>
        state.data?.legs.some((leg) => leg.status === "running" && !leg.held)
          ? pace(card.id, true)
          : state.data?.funding && watching.has(card.id)
            ? FUNDING_POLL_MS
            : false,
    })),
  });
  const live = new Map(singles.map((card, index) => [card.id, actions[index]?.data]));
  const proposal = new Map<string, LiveProposal | undefined>(
    plans.map((card, index) => [card.id, proposals[index]?.data]),
  );
  // A withdrawal's sheet waits for its review: the whole address, and whether it's new.
  // Read for every withdrawal that may still wait, so one whose own read failed (and stands as its
  // card said) still docks only once its review is read: never a hold with no review.
  const withdraws = singles.filter(
    (card): card is ActionCardWire =>
      card.kind === "action" &&
      card.tool === "withdraw_usdc" &&
      (live.get(card.id)?.status ?? card.status) === "awaiting_permission",
  );
  const reviews = useQueries({
    queries: withdraws.map((card) => ({
      queryKey: ["withdrawal", card.actionReference],
      queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
        readWithdrawal(card.actionReference, signal),
    })),
  });
  const reviewed = new Map(withdraws.map((card, index) => [card.id, reviews[index]?.data?.review]));
  // It docks once its review is read. One that couldn't be read can't be held: the review is
  // what warns of a new or lookalike address, so the way on is to check it again.
  const reviewing = new Set(
    withdraws.flatMap((card, index) => (reviews[index]?.isPending ? [card.id] : [])),
  );
  const unreviewed = new Map<string, () => void>(
    withdraws.flatMap((card, index) => {
      const review = reviews[index];
      return review?.isError && !review.data ? [[card.id, () => void review.refetch()]] : [];
    }),
  );
  const reviewKey = withdraws.map((card) => `${card.id}:${reviewed.get(card.id) ? 1 : 0}`).join();
  // A card is sealed, so its sheet changes only when a withdrawal's review reads in.
  const cardsKey = cards.map((card) => card.id).join(" ");
  const models = useMemo(
    () =>
      new Map<string, SheetModel>(
        cards.map((card) => [card.id, sheetOf(card, reviewed.get(card.id))]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the keys stand for cards and reviews
    [cardsKey, reviewKey],
  );

  const standings = new Map(
    cards.map((card): [string, Standing | null] => {
      const model = models.get(card.id);
      if (card.kind === "action_plan") {
        // A plan core can't be asked about now reads as its card said, so it isn't lost.
        const data =
          proposal.get(card.id) ??
          (proposals[plans.indexOf(card)]?.isError ? { legs: [], funding: null, runs: 0 } : null);
        if (!data || !model) return [card.id, null];
        return [
          card.id,
          planStanding(
            card.legs.map((leg, index) => {
              const read = data.legs.find(({ id }) => id === leg.actionReference);
              return {
                status: read?.status ?? leg.status,
                phase: read?.held ? "needs_owner" : null,
                error: read?.error ?? null,
                failureKind: read?.failureKind ?? null,
                retryable: read?.retryable ?? false,
                name: model.legs[index]?.name ?? leg.summary,
                key: leg.actionReference,
              };
            }),
            model,
          ),
        ];
      }
      // A move core can't be asked about now reads as its card said, so it isn't lost.
      const data =
        live.get(card.id) ?? (actions[singles.indexOf(card)]?.isError ? asCarded(card) : null);
      // A withdrawal docks once its review is read: its sheet shows the whole address.
      return [card.id, data && !reviewing.has(card.id) ? standingOf(data) : null];
    }),
  );

  // ---------------------------------------------------------------- what the dock holds

  const step = (id: string, next: SessionStep | null) =>
    setSession((was) => {
      const map = new Map(was);
      if (next) map.set(id, next);
      else map.delete(id);
      return map;
    });
  const presentIds = cards
    .filter((card) => {
      const standing = standings.get(card.id);
      return standing ? docked(standing, session.get(card.id)) : false;
    })
    .map((card): string => card.id);

  // Front first: what it was for the cards still here, then new ones in core's order.
  const nextOrder = restack(order, presentIds);
  if (!same(nextOrder, order)) setOrder(nextOrder);

  const [present, setPresent] = useState<readonly string[]>([]);
  if (!same(present, presentIds)) {
    const gone = present.filter((id) => !presentIds.includes(id) && !leaving.has(id));
    setPresent(presentIds);
    if (gone.length > 0)
      setLeaving((map) => new Map([...map, ...gone.map((id) => [id, "sink"] as const)]));
  }

  // What was waiting as the chat opened is simply there; anything later arrives.
  const read = cards.every((card) => standings.get(card.id) !== null);
  const [opened, setOpened] = useState(false);
  if (read && !opened) setOpened(true);

  const [compact, setCompact] = useState(false);
  const [said, setSaid] = useState("");
  const say = (words: string) => {
    setSaid("");
    requestAnimationFrame(() => setSaid(words));
  };

  // ---------------------------------------------------------------- moving it there

  const layer = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const fly = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    stage.attach({ layer: layer.current, stack: stack.current, fly: fly.current, pane, thread });
  }, [pane, stage, thread]);

  useLayoutEffect(() => {
    board?.hold(nextOrder);
    onDocked(nextOrder.length > 0);
  });

  const orderKey = nextOrder.join(" ");
  const shown = [
    ...nextOrder.slice(0, 3),
    ...[...leaving.keys()].filter((id) => !nextOrder.includes(id)),
  ];
  const shownKey = shown.join(" ");
  const instant = useRef(true);
  useLayoutEffect(() => {
    stage.settle(orderKey ? orderKey.split(" ") : [], { compact, instant: instant.current });
    if (opened) instant.current = false;
    // `compact` moves the front on its own (below); only the order and who's shown move it here.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [orderKey, shownKey, opened, stage]);

  // Core tells every tab when a chat's row changes, as a card in it is decided anywhere (another
  // device, a channel), taken back or replaced: the cards waiting here are read again then, so a
  // press on one that is gone ends unsent (direction.md 7.8), and its sheet sinks.
  const waitingKeys = useRef<readonly (readonly unknown[])[]>([]);
  useLayoutEffect(() => {
    waitingKeys.current = cards.flatMap((card) => {
      const standing = standings.get(card.id);
      if (standing?.kind !== "waiting") return [];
      return [
        card.kind === "action_plan"
          ? ["proposal", card.proposalId]
          : actionKey(card.actionReference),
      ];
    });
  });
  useEffect(() => {
    const again = () => {
      for (const queryKey of waitingKeys.current) void queryClient.invalidateQueries({ queryKey });
    };
    const live = listenLive((message) => {
      if (message.topic !== "row") return;
      const row = message.thread as { readonly id?: unknown } | null;
      if (row?.id === threadId) again();
    }, again);
    return live.close;
  }, [queryClient, threadId]);

  // The sound a move may earn is made ready while a sheet waits, never inside its hold.
  const docking = nextOrder.length > 0;
  useEffect(() => {
    if (docking) prepareAudio();
  }, [docking]);

  // A link that named a waiting card (by its move, its plan or itself) brings it to the front.
  const [linkedDone, setLinkedDone] = useState(false);
  const linkedId = cards.find((card) => card.id === linked || targetOf(card) === linked)?.id;
  if (linkedId && !linkedDone && nextOrder.includes(linkedId)) {
    setLinkedDone(true);
    if (nextOrder[0] !== linkedId) setOrder(bringForward(nextOrder, linkedId));
  }

  // A phone reading far back folds the sheet to one line; back near the end, it opens again.
  useEffect(() => {
    const { viewport } = thread();
    if (!viewport || !matchMedia(PHONE).matches) return undefined;
    const look = () => {
      const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
      if (distance > viewport.clientHeight) setCompact(true);
      else if (distance < 24) setCompact(false);
    };
    viewport.addEventListener("scroll", look, { passive: true });
    return () => viewport.removeEventListener("scroll", look);
  }, [thread]);
  const shrunk = compact && nextOrder.length > 0;
  const [wasShrunk, setWasShrunk] = useState(shrunk);
  if (wasShrunk !== shrunk) setWasShrunk(shrunk);
  useLayoutEffect(() => {
    stage.compact(orderKey ? orderKey.split(" ") : [], wasShrunk);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of form moves it
  }, [wasShrunk, stage]);

  const started = useRef(new Set<string>());
  /**
   * A card leaves the dock: its motion starts at once, from `at` (the owner's tap, or the moment
   * its fold was due), before React draws anything for it, so a render can't hold it back
   * (direction.md 7.5, looks done in 310ms).
   */
  const begin = (id: string, mode: "fold" | "sink", next: readonly string[], at: number) => {
    if (started.current.has(id)) return;
    started.current.add(id);
    void stage
      .leave(id, mode, next, { compact: shrunk, flush: (change) => flushSync(change), at })
      .then(() => {
        started.current.delete(id);
        setLeaving((map) => {
          const after = new Map(map);
          after.delete(id);
          return after;
        });
        step(id, null);
      });
  };
  const leave = (id: string, mode: "fold" | "sink") => {
    begin(
      id,
      mode,
      nextOrder.filter((each) => each !== id),
      clock(),
    );
    setLeaving((map) => new Map(map).set(id, mode));
  };

  // A card that left without the owner's hand here starts its leave once this commit is done,
  // still before the frame is drawn: the row it leaves for is drawn into the thread there and
  // then, which React can't do from inside a commit.
  useLayoutEffect(() => {
    const at = clock();
    for (const [id, mode] of leaving) {
      if (started.current.has(id)) continue;
      const next = orderKey ? orderKey.split(" ") : [];
      void Promise.resolve().then(() => begin(id, mode, next, at));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a card's leaving starts once
  }, [leaving, stage]);

  // ---------------------------------------------------------------- the owner's answers

  const allow = async (card: DockCard): Promise<AllowResult> => {
    step(card.id, "committed");
    try {
      if (card.kind === "action_plan") {
        queryClient.setQueryData(
          ["proposal", card.proposalId],
          await decideProposal(card.proposalId, "allow"),
        );
      } else {
        const after = await decideAction(card.actionReference, "allow");
        queryClient.setQueryData(actionKey(card.actionReference), after);
        if (card.kind === "ask") {
          refreshMoney();
          void queryClient.invalidateQueries({ queryKey: ["threads"] });
          void queryClient.invalidateQueries({ queryKey: ["thread-state"] });
          if (card.ask === "connect_app") void refreshApps().catch(() => undefined);
        }
      }
      return { kind: "sent" };
    } catch (caught) {
      return refused(card, caught);
    }
  };

  /** Core said no to the allow itself, or never answered: what the sheet's reason line says. */
  const refused = async (card: DockCard, caught: unknown): Promise<AllowResult> => {
    if (mustPairAgain(caught)) {
      step(card.id, null);
      return { kind: "refused", reason: "Pair this device again to allow this.", pairAgain: true };
    }
    if (caught instanceof CoreApiError && caught.code === "out_of_date") {
      step(card.id, null);
      return { kind: "refused", reason: "This page is out of date. Reload it." };
    }
    // The answer was lost: it may have gone through all the same. Read it to see.
    const target = targetOf(card);
    const key =
      card.kind === "action_plan" ? ["proposal", target] : actionKey(target as ActionRecordId);
    const after =
      card.kind === "action_plan"
        ? await getProposal(target).catch(() => null)
        : await readAction(target as ActionRecordId).catch(() => null);
    if (after) {
      queryClient.setQueryData(key, after);
      const came = allowCameTo(
        "legs" in after ? after.legs.map((leg) => leg.status) : [after.status],
      );
      if (came) return { kind: came };
    }
    step(card.id, null);
    return { kind: "refused", reason: "Couldn't reach Auni. It won't send twice." };
  };

  const retry = async (card: DockCard): Promise<AllowResult> => {
    step(card.id, "committed");
    const key =
      card.kind === "action_plan" ? ["proposal", card.proposalId] : actionKey(card.actionReference);
    try {
      queryClient.setQueryData(
        key,
        card.kind === "action_plan"
          ? await retryProposal(card.proposalId, proposal.get(card.id)?.runs ?? 0)
          : await retryAction(card.actionReference, live.get(card.id)?.attempts ?? 1),
      );
      return { kind: "sent" };
    } catch (caught) {
      void queryClient.invalidateQueries({ queryKey: key });
      const code = caught instanceof CoreApiError ? caught.code : undefined;
      return {
        kind: "refused",
        reason:
          code === "short_of_money"
            ? "There isn't enough money there now."
            : code === "not_retryable" || code === "needs_proof"
              ? "It can't be tried again as it is."
              : "Couldn't reach Auni. It won't send twice.",
      };
    }
  };

  /** Declined: it sinks at once, its row says so, and core is told. One tap, as easy as allowing. */
  const decline = (card: DockCard) => {
    step(card.id, "leaving");
    leave(card.id, "sink");
    const key =
      card.kind === "action_plan" ? ["proposal", card.proposalId] : actionKey(card.actionReference);
    // The row reads "Declined" as the sheet sinks; core's answer replaces this.
    queryClient.setQueryData(key, declined);
    const sent =
      card.kind === "action_plan"
        ? decideProposal(card.proposalId, "decline")
        : decideAction(card.actionReference, "decline");
    void sent
      .then((after) => queryClient.setQueryData(key, after))
      .catch(() => {
        // It still waits on the owner: it comes back to the dock.
        void queryClient.invalidateQueries({ queryKey: key });
        toast.error("Couldn't reach Auni, so that card still waits.");
      });
  };

  /** A secret saved in its field: core settled its ask, which a read brings in. */
  const saved = (card: DockCard) => {
    if (card.kind === "action_plan") return;
    void queryClient.invalidateQueries({ queryKey: actionKey(card.actionReference) });
    void refreshApps().catch(() => undefined);
  };

  const close = (card: DockCard) => {
    step(card.id, "leaving");
    leave(card.id, "sink");
  };

  const end = (card: DockCard, how: SheetEnd) => {
    step(card.id, "leaving");
    leave(card.id, how === "gone" ? "sink" : "fold");
    if (how === "landed" || how === "later") refreshMoney();
  };

  const forward = (id: string) => {
    const front = nextOrder[0];
    if (!front || front === id) return;
    stage.motionOf(front)?.setReview(false);
    setOrder(bringForward(nextOrder, id));
    const model = models.get(id);
    if (model) say(model.aria);
  };

  return (
    // Tall, so the sheets can rise up through it, and clipped at its foot, 18px under the
    // composer's top edge: a sheet sinking below that is gone, and adds nothing anything around
    // it could be scrolled by.
    <div
      ref={layer}
      data-money-dock=""
      className="pointer-events-none absolute inset-x-2 bottom-0 z-[1] h-[200vh] [overflow-y:clip] sm:inset-x-3"
    >
      <div ref={stack} className="absolute inset-x-0 bottom-0">
        {shown.map((id) => {
          const card = cards.find((each) => each.id === id);
          const model = models.get(id);
          const standing = standings.get(id);
          if (!card || !model || !standing) return null;
          const index = nextOrder.indexOf(id);
          const out = leaving.has(id) || index < 0;
          const front = index === 0 && !out;
          if (isSecret(card))
            return (
              <DockSlot key={id} id={id} stage={stage}>
                <SecretSheet
                  card={card}
                  model={model}
                  front={front}
                  edge={index > 0 && !out}
                  compact={front && shrunk}
                  linked={linkedId === id}
                  onMotion={(motion) => stage.motion(id, motion)}
                  onDecline={() => decline(card)}
                  onSaved={() => saved(card)}
                  onResize={() => stage.settle(nextOrder, { compact: shrunk, instant: false })}
                  onBringForward={() => forward(id)}
                  onExpand={() => setCompact(false)}
                />
              </DockSlot>
            );
          return (
            <DockSlot key={id} id={id} stage={stage}>
              <MoveSheet
                model={model}
                standing={standing}
                front={front}
                edge={index > 0 && !out}
                compact={front && shrunk}
                instead={
                  unreviewed.has(id)
                    ? {
                        label: "Check again",
                        reason: "Couldn't check this address",
                        act: unreviewed.get(id)!,
                      }
                    : shortOf(proposal.get(id), () => {
                        const funding = proposal.get(id)?.funding;
                        if (!funding) return;
                        setWatching((was) => new Set(was).add(id));
                        openAddMoney({
                          usd: String(wholeDollars(funding.needUsd)),
                          chain: funding.chain,
                        });
                      })
                }
                legsDone={legsDone(proposal.get(id))}
                onMotion={(motion) => stage.motion(id, motion)}
                onAllow={() => allow(card)}
                onRetry={() => retry(card)}
                onDecline={() => decline(card)}
                onClose={() => close(card)}
                onEnd={(how) => end(card, how)}
                onResize={() => stage.settle(nextOrder, { compact: shrunk, instant: false })}
                onBringForward={() => forward(id)}
                onExpand={() => setCompact(false)}
                say={say}
              />
            </DockSlot>
          );
        })}
      </div>
      <div ref={fly} aria-hidden className="pointer-events-none absolute inset-0 z-[6]" />
      <div aria-live="polite" aria-atomic className="sr-only">
        {said}
      </div>
    </div>
  );
}

/** One card's place in the stack, which the stage moves. */
function DockSlot({
  children,
  id,
  stage,
}: {
  readonly children: ReactNode;
  readonly id: string;
  readonly stage: DockStage;
}) {
  const slot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    stage.slot(id, slot.current);
    return () => stage.slot(id, null);
  }, [id, stage]);
  return (
    <div ref={slot} className="pointer-events-auto absolute inset-x-0 bottom-0">
      {children}
    </div>
  );
}

/** A move as its card recorded it, for when core can't be read: core still judges any tap. */
function asCarded(card: ActionCardWire | AskCardWire) {
  return {
    status: card.status,
    phase: null,
    error: card.kind === "action" ? card.error : null,
    failureKind: null,
    retryable: false,
  };
}

/** A waiting plan short of cash where its buys run: Add what's missing, and how much. */
function shortOf(live: LiveProposal | undefined, add: () => void): Instead | null {
  const funding = live?.funding;
  if (!funding) return null;
  const usd = formatUsd(String(wholeDollars(funding.needUsd)));
  return {
    label: `Add ${usd}`,
    reason: `${usd} short on ${NETWORKS[funding.chain].name}`,
    act: add,
  };
}

/** A plan's legs that have finished, by their moves. */
function legsDone(
  live: LiveProposal | undefined,
): ReadonlyMap<string, "done" | "failed"> | undefined {
  if (!live) return undefined;
  return new Map(
    live.legs.flatMap((leg) =>
      leg.status === "done" || leg.status === "failed" ? [[leg.id, leg.status] as const] : [],
    ),
  );
}

/** Whole dollars to add for what's missing: at least one, rounded up. */
function wholeDollars(needUsd: string): number {
  const value = Math.ceil(Number(needUsd));
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** A move or a plan as it reads once declined, ahead of core's own answer. */
function declined(was: unknown): unknown {
  if (!was || typeof was !== "object") return was;
  if ("legs" in was) {
    const proposal = was as LiveProposal;
    return {
      ...proposal,
      legs: proposal.legs.map((leg) =>
        leg.status === "awaiting_permission" ? { ...leg, status: "cancelled" } : leg,
      ),
    };
  }
  const action = was as ActionWire;
  return action.status === "awaiting_permission" ? { ...action, status: "cancelled" } : action;
}

export type { SheetModel };
