"use client";

import type { ThreadId } from "@auni/shared";
import { ArchiveRestore, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useThread, useThreads } from "@/components/app/use-threads";
import { NotFoundView } from "@/components/feedback/not-found-view";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Thread } from "@/lib/data/views";

import { ChatMenu, useTidyChat } from "./chat-menu";
import { DETAILS_ROOM, DetailsCard, useDetailsMode } from "./details-card";
import { PlaceConversation } from "./place-conversation";
import { HoldsMarks } from "./pane-holdings";
import { PlaceHeader } from "./place-header";
import { WordLine } from "./sidebar-rows";
import { useStoredFlag } from "./stored-state";
import { ThreadInspectorPane, useHasDetails } from "./thread-inspector-pane";
import { takeValue } from "./use-takes";

export const CHAT_PLACEHOLDER = "Ask Auni";

/**
 * A chat: its bar (what it holds, and its name, which opens its menu), the conversation, and its
 * details, a tap away. The bar says no figures: the details say what the take is worth. They
 * open beside the chat on a screen with room for them, kept open or shut on this device; a
 * popover or a phone's sheet otherwise. Mod+Shift+B shows or hides them.
 *
 * The bar holds its place from the first frame, so only the conversation loads: the chat's name
 * as soon as either read knows it (the chats' list, which the sidebar has read already, or the
 * chat's own messages, useThread), a quiet wash bar of a name's length until then. The details'
 * toggle comes with the name, once there are details to open (their room, if kept open, stays
 * where they will stand, so the chat doesn't move as they come). Auni thinks in the middle
 * meanwhile (TimelineSkeleton). It's missing only once the chats are read, and not being read
 * again, without it.
 *
 *   (<)  Solana                (=)      known
 *   (<)  ▭▭▭▭▭▭▭                        not yet: 120px of wash
 */
export function ChatPlace({ threadId }: { readonly threadId: ThreadId }) {
  const { loaded, loading } = useThreads();
  const thread = useThread(threadId);
  const state = useThreadState(thread ? threadId : undefined);
  const canvas = useRef<HTMLElement>(null);
  const mode = useDetailsMode(canvas);
  const [kept, setKept] = useStoredFlag("auni:details-open", false);
  const [asked, setAsked] = useState(false);
  // Details only for a take with something in them; how the chat runs is its box's.
  const details = useHasDetails(threadId, thread);
  const open = details && (mode === "inline" ? kept : asked);
  const setOpen = mode === "inline" ? setKept : setAsked;
  const inline = mode === "inline" && open;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey) return;
      if (event.key.toLocaleLowerCase() !== "b") return;
      // A chat with nothing in its details has no card to open, so the keys leave the saved
      // choice (every chat's, on a computer) alone (codex on #34).
      if (!details) return;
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
        // Every chat's bar names it, the same on every chat: which one this is is never left to
        // its first words, which scroll away.
        icon={take ? <HoldsMarks holds={take.holds} /> : null}
        title={thread ? <TitleMenu thread={thread} /> : <TitleToCome />}
        actions={thread?.archived ? <Restore thread={thread} /> : null}
        // Only a chat with something in its details shows the toggle: one that can't open isn't.
        details={thread && details ? { open, onToggle: () => setOpen(!open) } : undefined}
      />
      {/* The card floats beside the chat, so the chat and anything over it keep clear of it. */}
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={inline ? { paddingRight: DETAILS_ROOM } : undefined}
      >
        <PlaceConversation threadId={threadId} placeholder={CHAT_PLACEHOLDER} />
      </div>
      {mode && thread ? (
        <DetailsCard mode={mode} open={open} onOpenChange={setOpen} title="Details">
          <ThreadInspectorPane threadId={threadId} />
        </DetailsCard>
      ) : null}
    </section>
  );
}

/**
 * The chat's name in the header, a title in Halo's 16/600: pointed at it shows a chevron, and it
 * opens the chat's menu. One line at every width, as every bar's title is (2026-12-03 council: a
 * phone's long question took the bar to two lines, "What's the story with / SOL this week?"); a
 * name longer than its line ends on its last whole word and an ellipsis (WordLine), as the
 * sidebar's rows do, and the whole of it is the chat's menu and its row a tap away.
 */
function TitleMenu({ thread }: { readonly thread: Thread }) {
  return (
    <ChatMenu
      thread={thread}
      trigger={
        <button
          type="button"
          className="group/title relative isolate flex min-w-0 animate-in items-center gap-1.5 duration-200 fade-in-0 motion-reduce:animate-none before:absolute before:-inset-x-1.5 before:-inset-y-1 before:-z-10 before:rounded-inner hover:before:bg-hover focus-ring"
        >
          <span className="min-w-0 text-start">
            <WordLine text={thread.title} />
          </span>
          <ChevronDown
            aria-hidden
            className="size-3.5 flex-none text-ink-2 opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 group-focus-visible/title:opacity-100 group-data-[state=open]/title:opacity-100 max-md:hidden"
          />
        </button>
      }
    />
  );
}

/** Where the chat's name will stand, while neither read has brought it: a name's length of wash. */
function TitleToCome() {
  return <Skeleton aria-hidden className="h-2.5 w-30" />;
}

/**
 * An archived chat, opened from search, says so by the one thing to do about it: Restore, in its
 * bar, its glyph and its word at every width (the glyph alone read as any box with an arrow).
 * Writing in it brings it back too, as does Auni's next answer here.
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
      <NotFoundView title="This chat isn't here" />
    </section>
  );
}
