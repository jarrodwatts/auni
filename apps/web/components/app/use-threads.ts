"use client";

import type { ThreadId, UpdateThreadRequest } from "@auni/shared";
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";

import { useRefreshMoney } from "@/components/portfolio/use-portfolio";
import {
  deleteThread,
  listThreads,
  markThreadRead,
  updateThread,
  watchThreadRows,
} from "@/lib/data/threads";
import { threadSession } from "@/lib/data/thread-session";
import type { Thread } from "@/lib/data/views";

const THREADS_KEY = ["threads"] as const;
const THREAD_CHANGE_KEY = ["thread-change"] as const;
const NO_THREADS: readonly Thread[] = [];

/**
 * Every thread, read once, then kept current by the rows core streams (useLiveThreadRows);
 * a failed read tries again when the window regains focus.
 */
export function useThreads() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: THREADS_KEY,
    queryFn: async () => {
      const next = await listThreads();
      // A thread read on its own (still empty, so unlisted) stays known.
      const known = queryClient.getQueryData<readonly Thread[]>(THREADS_KEY) ?? [];
      return next.reduce(upsertThread, known.filter(isUnlisted(next)));
    },
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: (query) => query.state.status === "error",
    refetchOnReconnect: (query) => query.state.status === "error",
  });

  /** Adds or refreshes a thread read outside the list (routing, a first visit). */
  const rememberThread = useCallback(
    (thread: Thread) => rememberRow(queryClient, thread),
    [queryClient],
  );
  const refreshThreads = useCallback(
    () => queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
    [queryClient],
  );
  /** Clears a thread's unread answer at once; if core misses it, the next read of the list brings it back. */
  const readThread = useCallback(
    (threadId: ThreadId) => {
      patchThread(queryClient, threadId, { unread: false });
      void markThreadRead(threadId).catch(() => undefined);
    },
    [queryClient],
  );

  return {
    loading: list.isFetching,
    /** The list has been read at least once: an empty one is truly empty. */
    loaded: list.data !== undefined,
    /** Its first read failed, and nothing is reading it now: only asking again brings it. */
    failed: list.data === undefined && list.isError && !list.isFetching,
    threads: list.data ?? NO_THREADS,
    rememberThread,
    refreshThreads,
    readThread,
  };
}

/**
 * One chat's row: the list's, once the list is read; until then, the row the chat's own history
 * read brought (lib/data/thread-session.ts). So a chat opened first draws whole, its name and its
 * box's choices, as its messages land, whichever read comes back first.
 */
export function useThread(threadId: ThreadId): Thread | undefined {
  const { loaded, threads } = useThreads();
  const session = useMemo(() => threadSession(threadId), [threadId]);
  // Heard only until the list is read: from then on the list is the row.
  const listen = useCallback(
    (changed: () => void) => (loaded ? () => {} : session.subscribe(changed)),
    [loaded, session],
  );
  const own = useSyncExternalStore(
    listen,
    () => session.read().thread,
    () => session.read().thread,
  );
  if (loaded) return threads.find(({ id }) => id === threadId);
  return own ?? undefined;
}

/**
 * Updates a thread's title, pin, archive, autonomy budget, or model selection.
 * Applies optimistically and reconciles with core's returned row; rolls back if core refuses,
 * then reads the list from core again before the change settles. Changes go to core one at a
 * time, so an undo never lands before what it undoes, but each is shown as it's asked: a rollback
 * puts back what showed then, which can be an earlier change that failed too (Ask first, then
 * Auto, both failing, showed Ask first while core kept Auto). Core's own row ends it.
 */
export function useChangeThread(): (
  threadId: ThreadId,
  change: UpdateThreadRequest,
) => Promise<void> {
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationKey: THREAD_CHANGE_KEY,
    scope: { id: "thread-change" },
    // Offline fails at once and rolls back, as with core down, rather than waiting to reconnect.
    networkMode: "always",
    mutationFn: ({ threadId, change }: { threadId: ThreadId; change: UpdateThreadRequest }) =>
      updateThread(threadId, change),
    onMutate: ({ threadId, change }) => {
      const before = queryClient
        .getQueryData<readonly Thread[]>(THREADS_KEY)
        ?.find(({ id }) => id === threadId);
      const optimistic: Partial<Thread> = {
        ...(change.title !== undefined ? { title: change.title } : {}),
        ...(change.archived !== undefined ? { archived: change.archived } : {}),
        ...(change.pinned !== undefined
          ? { pinned: change.pinned, pinnedAt: change.pinned ? new Date().toISOString() : null }
          : {}),
        ...(change.actMode !== undefined ? { actMode: change.actMode } : {}),
        ...(change.budgetUsd !== undefined ? { budgetUsd: String(change.budgetUsd) } : {}),
        ...(change.modelSelection !== undefined ? { modelSelection: change.modelSelection } : {}),
      };
      patchThread(queryClient, threadId, optimistic);
      return before;
    },
    onSuccess: (updated) => {
      rememberRow(queryClient, updated);
      void queryClient.invalidateQueries({ queryKey: ["thread-state", updated.id] });
    },
    onError: async (_error, _variables, before) => {
      if (before) rememberRow(queryClient, before);
      await queryClient.invalidateQueries({ queryKey: THREADS_KEY });
    },
  });
  return useCallback(
    async (threadId, change) => {
      await mutateAsync({ threadId, change });
    },
    [mutateAsync],
  );
}

/**
 * Whether a change to what a chat may spend (Ask first, Auto, its budget) is still on its way to
 * core, waiting its turn among the chat changes or being saved. The chip already shows it, but
 * core goes by what it has saved.
 */
export function useSpendingUnsaved(threadId: ThreadId): boolean {
  const saving = useIsMutating({
    mutationKey: THREAD_CHANGE_KEY,
    predicate: ({ state }) => {
      const asked = state.variables as
        { readonly threadId: ThreadId; readonly change: UpdateThreadRequest } | undefined;
      return (
        asked?.threadId === threadId &&
        (asked.change.actMode !== undefined || asked.change.budgetUsd !== undefined)
      );
    },
  });
  return saving > 0;
}

/**
 * Keeps the list live, mounted once: core says when a turn begins or ends or an action waits on
 * the person. Every row that finishes working also refreshes money reads and thread state.
 */
export function useLiveThreadRows(): void {
  const queryClient = useQueryClient();
  const refreshMoney = useRefreshMoney();
  const refreshMoneyRef = useRef(refreshMoney);
  useEffect(() => {
    refreshMoneyRef.current = refreshMoney;
  });
  useEffect(
    () =>
      watchThreadRows(
        (thread) => {
          rememberRow(queryClient, thread);
          if (thread.state !== "running") refreshMoneyRef.current();
        },
        (threadId) => forgetRow(queryClient, threadId),
        // Whatever changed while the socket was down is read in whole.
        () => {
          refreshMoneyRef.current();
          void queryClient.invalidateQueries({ queryKey: THREADS_KEY });
        },
      ),
    [queryClient],
  );
}

/**
 * Deletes a thread for good once core agrees; core can refuse, saying why, and then nothing
 * changes here. Every tab drops the row as core says it is gone.
 */
export function useDeleteThread(): (threadId: ThreadId) => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(
    async (threadId) => {
      await deleteThread(threadId);
      forgetRow(queryClient, threadId);
    },
    [queryClient],
  );
}

function forgetRow(queryClient: QueryClient, threadId: ThreadId): void {
  queryClient.setQueryData<readonly Thread[]>(THREADS_KEY, (threads) =>
    threads?.filter(({ id }) => id !== threadId),
  );
}

function rememberRow(queryClient: QueryClient, row: Thread): void {
  if (queryClient.getQueryData(THREADS_KEY))
    queryClient.setQueryData<readonly Thread[]>(THREADS_KEY, (threads) =>
      threads ? upsertThread(threads, row) : threads,
    );
  // Not read yet, or the read failed: a read now has this row and everything before it.
  else void queryClient.invalidateQueries({ queryKey: THREADS_KEY });
}

function patchThread(queryClient: QueryClient, threadId: ThreadId, fields: Partial<Thread>): void {
  queryClient.setQueryData<readonly Thread[]>(THREADS_KEY, (threads) =>
    threads?.map((thread) => (thread.id === threadId ? { ...thread, ...fields } : thread)),
  );
}

function isUnlisted(listed: readonly Thread[]) {
  const ids = new Set(listed.map(({ id }) => id));
  return (thread: Thread) => !ids.has(thread.id);
}

function upsertThread(threads: readonly Thread[], row: Thread): readonly Thread[] {
  return [row, ...threads.filter(({ id }) => id !== row.id)].toSorted((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
}
