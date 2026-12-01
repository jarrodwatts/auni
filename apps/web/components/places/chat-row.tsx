"use client";

import { Archive, Pin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Auni } from "@/components/brand/auni";
import { chatHref } from "@/lib/app-links";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { rowStatus, type RowStatus } from "./attention";
import { ChatMenu, heldBy, MAX_TITLE_CHARS, useTidyChat } from "./chat-menu";
import { useLongPress } from "./long-press";
import { PlaceLink } from "./open-place";
import { ListMoney, PlaceMarks, WaitingFigure } from "./place-marks";
import { Hint, SIDE_ROW_CLASS_NAME } from "./sidebar-rows";
import type { ChatPlace } from "./use-places";

/**
 * One chat, as a line. In the sidebar (`side`): its marks (what waits in it, else what it holds)
 * in a pair's slot when the list wears marks, its title (a second line rather than an ellipsis
 * when it must; a small pin when pinned), and at its end only Auni at work.
 * On a phone's Chats (`page`): a row of a wash stage, and a take's worth at its end. A chat Auni
 * answered since the owner looked reads in ink, the rest in ink-2. Pointed at, a sidebar row
 * offers Archive; a right click or a long press opens its menu.
 */
export function ChatRow({
  place,
  active,
  variant = "side",
  slot = false,
}: {
  readonly place: ChatPlace;
  readonly active: boolean;
  readonly variant?: "side" | "page";
  /** Its group wears marks: keep a pair's width before the title, marked or not. */
  readonly slot?: boolean;
}) {
  const { thread, take } = place;
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const refocus = useRef(false);
  const tidy = useTidyChat(thread);
  const press = useLongPress(() => setMenu(true));
  const status = rowStatus(thread);
  const canArchive = variant === "side" && !thread.archived && !heldBy(thread)?.archive;
  const page = variant === "page";
  const lit = active || thread.unread || place.waiting;

  useEffect(() => {
    if (editing || !refocus.current) return;
    refocus.current = false;
    linkRef.current?.focus();
  }, [editing]);

  // The open chat's row comes into view.
  useEffect(() => {
    if (active) linkRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const finishEditing = (next: string | null, byKey: boolean) => {
    const trimmed = next?.trim();
    if (trimmed && trimmed !== thread.title) void tidy.rename(trimmed);
    refocus.current = byKey;
    setEditing(false);
  };

  const end = shownStatus(status) ? (
    <StatusEnd status={status} />
  ) : page && place.waiting ? (
    <WaitingFigure thread={thread} className="font-medium text-ink tabular-nums" />
  ) : page && take ? (
    <ListMoney value={formatUsdcBalance(take.value)} className="font-medium text-ink" />
  ) : null;

  return (
    <li
      data-menu={menu || undefined}
      className={cn("group/item relative list-none", page && "[--mark-ring:var(--wash)]")}
    >
      {editing ? (
        <div className={cn("flex items-center", page ? "min-h-14 px-4" : "h-9 px-3")}>
          <TitleField title={thread.title} onDone={finishEditing} />
        </div>
      ) : (
        <PlaceLink
          ref={linkRef}
          href={chatHref(thread.id)}
          thread={thread.id}
          aria-current={active ? "page" : undefined}
          {...press}
          className={cn(
            "select-none [-webkit-touch-callout:none]",
            page
              ? "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left text-body transition-colors duration-150 ease-standard hover:bg-hover focus-ring-inset group-data-menu/item:bg-hover"
              : cn(
                  SIDE_ROW_CLASS_NAME,
                  "group-data-menu/item:bg-hover aria-[current=page]:[--mark-ring:var(--raised)]",
                ),
            lit && "text-ink",
          )}
        >
          <PlaceMarks place={place} size={page ? 28 : 20} slot={slot} />
          <span className="line-clamp-2 min-w-0 flex-1 text-pretty">
            {thread.title}
            {thread.pinned ? (
              <Pin
                aria-label="Pinned"
                className="ml-1.5 inline size-3 -translate-y-px text-ink-3"
                strokeWidth={2}
              />
            ) : null}
          </span>
          {end ? (
            <span
              className={cn(
                "flex flex-none items-center",
                canArchive &&
                  "transition-opacity duration-150 ease-standard [@media(any-hover:hover)]:group-hover/item:opacity-0",
              )}
            >
              {end}
            </span>
          ) : null}
        </PlaceLink>
      )}
      {editing ? null : (
        <>
          {canArchive ? (
            <Hint label="Archive" side="right">
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Archive ${thread.title}`}
                onClick={() => tidy.archive((why) => toast.error(why))}
                className="pointer-events-none absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ink-3 opacity-0 transition-opacity duration-150 ease-standard hover:bg-hover hover:text-ink [@media(any-hover:hover)]:group-hover/item:pointer-events-auto [@media(any-hover:hover)]:group-hover/item:opacity-100"
              >
                <Archive aria-hidden className="size-3.5" />
              </button>
            </Hint>
          ) : null}
          <ChatMenu
            thread={thread}
            open={menu}
            onOpenChange={setMenu}
            onRename={() => setEditing(true)}
            trigger={
              <span
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2"
              />
            }
          />
        </>
      )}
    </li>
  );
}

/** Whether a row draws its status at its end (see StatusEnd): its narrowing to one. */
function shownStatus(status: RowStatus | null): status is RowStatus {
  return status !== null && SHOWN.has(status.kind);
}

const SHOWN: ReadonlySet<RowStatus["kind"]> = new Set(["working", "waiting"]);

/**
 * What is happening in a chat now, in the place a row ends: Auni at work (its 16px working
 * mark), or a card waiting outside Needs you (Auni asking). Anything else is said by the title's
 * ink, and inside the chat. Its words are its tooltip and what a
 * screen reader hears.
 */
function StatusEnd({ status }: { readonly status: RowStatus }) {
  const shown =
    status.kind === "working" ? (
      <Auni state="working" size={16} />
    ) : (
      <Auni state="needs-you" size={16} />
    );
  return (
    <Hint label={status.label}>
      <span className="flex items-center">
        <span aria-hidden className="flex">
          {shown}
        </span>
        <span className="sr-only">{status.label}</span>
      </span>
    </Hint>
  );
}

function TitleField({
  title,
  onDone,
}: {
  readonly title: string;
  readonly onDone: (title: string | null, byKey: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const finish = (next: string | null, byKey: boolean) => {
    if (done.current) return;
    done.current = true;
    onDone(next, byKey);
  };

  return (
    <input
      ref={inputRef}
      aria-label="Chat title"
      defaultValue={title}
      maxLength={MAX_TITLE_CHARS}
      spellCheck={false}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") finish(event.currentTarget.value, true);
        if (event.key === "Escape") {
          event.stopPropagation();
          finish(null, true);
        }
      }}
      onBlur={(event) => finish(event.currentTarget.value, false)}
      className="h-7 w-full rounded-inner bg-raised px-2 text-body text-ink shadow-knob outline-none focus-field md:text-ui"
    />
  );
}
