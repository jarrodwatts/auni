"use client";

import type { ThreadId } from "@auni/shared";
import { Archive, ChevronDown, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useThreads } from "@/components/app/use-threads";
import { NotFoundView } from "@/components/feedback/not-found-view";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Button } from "@/components/ui/button";
import { TitleLoading } from "@/components/ui/skeleton";
import type { Thread, ThreadState } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";

import { ChatMenu, useTidyChat } from "./chat-menu";
import { DETAILS_ROOM, DetailsCard, useDetailsMode } from "./details-card";
import { PlaceConversation } from "./place-conversation";
import { HeaderFigure, PlaceHeader } from "./place-header";
import { RowMarks, TakeFigures } from "./place-marks";
import { useStoredFlag } from "./stored-state";
import { ThreadInspectorPane, BudgetLeft } from "./thread-inspector-pane";
import { takeValue } from "./use-takes";

export const CHAT_PLACEHOLDER = "Ask Auni anything";

/**
 * Auto in words: what it has left, once the chat's state says. Until then, or if that read
 * fails, just "Auto": the whole budget in its place would say nothing of it was spent.
 */
export function autoLabel(state: ThreadState | undefined): string {
  return state
    ? `Auto: ${formatUsd(state.freeBudgetUsd)} of ${formatUsd(state.budgetUsd)} left`
    : "Auto";
}

/**
 * A chat: its header (what it holds, its name opening its menu, its take's worth and what Auto
 * has left), the conversation, and T3's details card beside it, open by default on a screen
 * with room for it, kept open or shut on this device; a popover or a phone's sheet otherwise.
 * Mod+Shift+B shows or hides it.
 */
export function ChatPlace({ threadId }: { readonly threadId: ThreadId }) {
  const { loading, threads } = useThreads();
  const thread = threads.find(({ id }) => id === threadId);
  const state = useThreadState(thread ? threadId : undefined);
  const canvas = useRef<HTMLElement>(null);
  const mode = useDetailsMode(canvas);
  const [kept, setKept] = useStoredFlag("auni:details-open", true);
  const [asked, setAsked] = useState(false);
  const open = mode === "inline" ? kept : asked;
  const setOpen = mode === "inline" ? setKept : setAsked;
  const inline = mode === "inline" && kept && thread !== undefined;
  const openedArchived = useOpenedArchived(thread);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey) return;
      if (event.key.toLocaleLowerCase() !== "b") return;
      event.preventDefault();
      setOpen(!open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!thread && !loading) return <MissingPlace />;

  const take = takeValue(state.data?.holdings ?? []);
  const showDetails = () => setOpen(true);

  return (
    <section ref={canvas} className="relative flex h-full min-h-0 min-w-0 flex-col">
      {thread ? <title>{`${thread.title} | auni`}</title> : null}
      <PlaceHeader
        icon={take ? <RowMarks holds={take.holds} size={16} /> : null}
        title={thread ? <TitleMenu thread={thread} /> : <TitleLoading label="Loading this chat" />}
        money={
          thread ? <HeaderFigures thread={thread} state={state.data} onShow={showDetails} /> : null
        }
        details={thread ? { open, onToggle: () => setOpen(!open) } : undefined}
      />
      {/* The card floats beside the chat, so the chat and anything over it keep clear of it. */}
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={inline ? { paddingRight: DETAILS_ROOM } : undefined}
      >
        {openedArchived && thread ? <ArchivedNote thread={thread} /> : null}
        <PlaceConversation threadId={threadId} placeholder={CHAT_PLACEHOLDER} />
      </div>
      {thread && mode ? (
        <DetailsCard mode={mode} open={open} onOpenChange={setOpen} title="Take details">
          <ThreadInspectorPane threadId={thread.id} />
        </DetailsCard>
      ) : null}
    </section>
  );
}

/** The chat's name in the header: pointed at it shows a chevron, and it opens the chat's menu. */
function TitleMenu({ thread }: { readonly thread: Thread }) {
  return (
    <ChatMenu
      thread={thread}
      trigger={
        <button
          type="button"
          className="group/title relative isolate flex min-w-0 items-center gap-1.5 font-medium before:absolute before:-inset-x-1.5 before:-inset-y-1 before:-z-10 before:rounded-inner hover:before:bg-hover focus-ring"
        >
          <span className="truncate">{thread.title}</span>
          <ChevronDown
            aria-hidden
            className="size-3.5 flex-none text-ink-2 opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 group-focus-visible/title:opacity-100 group-data-[state=open]/title:opacity-100"
          />
        </button>
      }
    />
  );
}

/**
 * What the header says of a chat: what its take is worth and how that moved today, then what
 * Auto has left, drawn as a bar. Each opens the details card, which says them in full. A phone
 * keeps only the take's worth.
 */
function HeaderFigures({
  thread,
  state,
  onShow,
}: {
  readonly thread: Thread;
  readonly state: ThreadState | undefined;
  readonly onShow: () => void;
}) {
  const take = takeValue(state?.holdings ?? []);
  const auto = thread.actMode === "within_limits";
  return (
    <>
      {take ? (
        <HeaderFigure label="Take details" onClick={onShow}>
          <TakeFigures take={take} />
        </HeaderFigure>
      ) : null}
      {auto ? (
        <HeaderFigure
          label={autoLabel(state)}
          name={autoLabel(state)}
          onClick={onShow}
          className="max-md:hidden"
        >
          <Zap aria-hidden />
          {state ? (
            <BudgetLeft left={Number(state.freeBudgetUsd)} budget={Number(state.budgetUsd)} />
          ) : (
            "Auto"
          )}
        </HeaderFigure>
      ) : null}
    </>
  );
}

/**
 * Whether this chat was archived when the owner opened it (from search), and still is. One they
 * archive here and now has its toast and Undo instead, so the two never say it twice.
 */
function useOpenedArchived(thread: Thread | undefined): boolean {
  const [opened, setOpened] = useState<{ id: ThreadId; archived: boolean } | null>(null);
  if (thread && (opened?.id !== thread.id || (opened.archived && !thread.archived)))
    setOpened({ id: thread.id, archived: thread.archived });
  return Boolean(thread?.archived && opened?.id === thread.id && opened.archived);
}

/**
 * An archived thread, opened from search: it says so, what brings it back, and offers to now.
 * Writing in it brings it back too, as does Auni's next answer here.
 */
function ArchivedNote({ thread }: { readonly thread: Thread }) {
  const { restore } = useTidyChat(thread);
  return (
    <div className="flex flex-none items-center justify-center gap-3 border-y border-hairline bg-wash px-4 py-2 text-ui text-ink-2">
      <Archive aria-hidden className="size-4 flex-none text-ink-3" />
      <span className="min-w-0">Archived. It comes back when you or Auni write here.</span>
      <Button variant="secondary" size="sm" onClick={restore} className="flex-none">
        Restore
      </Button>
    </div>
  );
}

/** A link to a chat that is gone, or was never this owner's: not found, with a new take. */
/**
 * A chat that isn't here. Its header keeps the way back to the chats, which on a phone is the only
 * one: a chat hides the tab bar.
 */
export function MissingPlace() {
  return (
    <section className="flex h-full min-h-0 flex-col">
      <PlaceHeader title={null} />
      <NotFoundView title="This chat isn't here" back={{ href: "/app/new", label: "New take" }} />
    </section>
  );
}
