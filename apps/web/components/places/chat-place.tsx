"use client";

import type { ThreadId } from "@auni/shared";
import { ArchiveRestore, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useThread, useThreads } from "@/components/app/use-threads";
import { NotFoundView } from "@/components/feedback/not-found-view";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Button } from "@/components/ui/button";
import type { Thread } from "@/lib/data/views";

import { ChatMenu, useTidyChat } from "./chat-menu";
import { DETAILS_ROOM, DetailsCard, useDetailsMode } from "./details-card";
import { PlaceConversation } from "./place-conversation";
import { PlaceHeader } from "./place-header";
import { RowMarks } from "./place-marks";
import { useStoredFlag } from "./stored-state";
import { hasDetails, ThreadInspectorPane } from "./thread-inspector-pane";
import { takeValue } from "./use-takes";

export const CHAT_PLACEHOLDER = "Ask Auni anything";

/**
 * A chat: its bar (what it holds, and its name, which opens its menu), the conversation, and its
 * details card, a tap away. The bar says no figures: the chat's row in the sidebar says what the
 * take is worth, and the card says the rest. The card opens beside the chat on a screen with room
 * for it, kept open or shut on this device; a popover or a phone's sheet otherwise. A chat with
 * nothing for the card has none. Mod+Shift+B shows or hides it.
 *
 * The chat's row comes with its messages (useThread), so the bar has its name as soon as the
 * conversation shows; before that the bar holds nothing, while Auni thinks in the middle
 * (TimelineSkeleton). It's missing only once the chats are read, and not being read again,
 * without it.
 */
export function ChatPlace({ threadId }: { readonly threadId: ThreadId }) {
  const { loaded, loading } = useThreads();
  const thread = useThread(threadId);
  const state = useThreadState(thread ? threadId : undefined);
  const canvas = useRef<HTMLElement>(null);
  const mode = useDetailsMode(canvas);
  const [kept, setKept] = useStoredFlag("auni:details-open", false);
  const [asked, setAsked] = useState(false);
  const details = thread !== undefined && hasDetails(thread, state.data);
  const open = details && (mode === "inline" ? kept : asked);
  const setOpen = mode === "inline" ? setKept : setAsked;
  const inline = mode === "inline" && open;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!details) return;
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey) return;
      if (event.key.toLocaleLowerCase() !== "b") return;
      event.preventDefault();
      setOpen(!open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [details, open, setOpen]);

  if (!thread && loaded && !loading) return <MissingPlace />;

  const take = takeValue(state.data?.holdings ?? []);

  return (
    <section ref={canvas} className="relative flex h-full min-h-0 min-w-0 flex-col">
      {thread ? <title>{`${thread.title} | auni`}</title> : null}
      <PlaceHeader
        icon={take ? <RowMarks holds={take.holds} size={16} /> : null}
        title={thread ? <TitleMenu thread={thread} /> : null}
        actions={thread?.archived ? <Restore thread={thread} /> : null}
        details={details ? { open, onToggle: () => setOpen(!open) } : undefined}
      />
      {/* The card floats beside the chat, so the chat and anything over it keep clear of it. */}
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={inline ? { paddingRight: DETAILS_ROOM } : undefined}
      >
        <PlaceConversation threadId={threadId} placeholder={CHAT_PLACEHOLDER} />
      </div>
      {thread && mode && details ? (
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
 * An archived chat, opened from search, says so by the one thing to do about it: Restore, in its
 * bar. Writing in it brings it back too, as does Auni's next answer here.
 */
function Restore({ thread }: { readonly thread: Thread }) {
  const { restore } = useTidyChat(thread);
  return (
    <Button variant="secondary" size="sm" onClick={restore} className="ms-1">
      <ArchiveRestore aria-hidden />
      Restore
    </Button>
  );
}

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
