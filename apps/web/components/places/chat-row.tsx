// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/sidebar/
// SidebarThreadRow.tsx, commit 50a1a636): its row's classes and behaviour, rebuilt on Auni's
// chats. MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import {
  Archive,
  CircleAlert,
  CircleCheck,
  Eye,
  Hand,
  LoaderCircle,
  MessageCircleQuestion,
  Pin,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { formatWorking } from "@/components/conversation/turn-time";
import { chatHref } from "@/lib/app-links";
import { useSecondClock } from "@/lib/tick-text";
import { cn } from "@/lib/utils";

import { rowStatus, type RowStatus, type RowStatusKind } from "./attention";
import { ChatMenu, heldBy, MAX_TITLE_CHARS, useTidyChat } from "./chat-menu";
import { useLongPress } from "./long-press";
import { PlaceLink } from "./open-place";
import { BrainMark, MoneyWords, RowMarks, TakeFigures } from "./place-marks";
import { chatAge, Hint } from "./sidebar-rows";
import type { ChatPlace } from "./use-places";

const STATUS_ICON: Record<RowStatusKind, ReactNode> = {
  waiting: <Hand aria-hidden />,
  working: <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />,
  landed: <CircleCheck aria-hidden />,
  failed: <CircleAlert aria-hidden />,
  done: <CircleCheck aria-hidden />,
};

const STATUS_TONE: Record<RowStatusKind, string> = {
  waiting: "text-waiting",
  working: "text-working",
  landed: "text-positive",
  failed: "text-negative",
  done: "text-sidebar-foreground",
};

/**
 * One chat in T3's two-line row. First line: what it holds (its logos), its title, and when it
 * last moved, or in that place its status as an icon whose words are its tooltip. Second line:
 * one figure, the money a card waits on, the take's value and its day, or what it watches, then
 * its pin, Auto and the AI it thinks with. A chat with nothing new recedes. Pointed at, the time
 * gives way to Archive; a right click or a long press opens its menu.
 */
export function ChatRow({
  place,
  active,
  now,
  brainLogo,
  inNeeds = false,
}: {
  readonly place: ChatPlace;
  readonly active: boolean;
  readonly now: number;
  readonly brainLogo: string | null;
  /** A row under Needs you: its heading says it waits, so its slot keeps the time. */
  readonly inNeeds?: boolean;
}) {
  const { thread, take } = place;
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const refocus = useRef(false);
  const tidy = useTidyChat(thread);
  const press = useLongPress(() => setMenu(true));
  const status = rowStatus(thread, { inNeeds });
  const recede = !active && !status && !place.waiting;
  const canArchive = !thread.archived && !heldBy(thread)?.archive;
  const auto = thread.actMode === "within_limits";
  const second = hasLine(place) || thread.pinned || auto || brainLogo !== null;

  useEffect(() => {
    if (editing || !refocus.current) return;
    refocus.current = false;
    linkRef.current?.focus();
  }, [editing]);

  // The open chat's row comes into view, as T3 reveals the thread a route lands on.
  useEffect(() => {
    if (active) linkRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const finishEditing = (next: string | null, byKey: boolean) => {
    const trimmed = next?.trim();
    if (trimmed && trimmed !== thread.title) void tidy.rename(trimmed);
    refocus.current = byKey;
    setEditing(false);
  };

  return (
    <li data-menu={menu || undefined} className="group/item relative list-none py-0.5">
      {editing ? (
        <div className="px-2.5 py-2">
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
            "group/row grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 rounded-compact px-2.5 py-2 text-left text-sidebar-foreground select-none [-webkit-touch-callout:none]",
            "hover:bg-row-hover hover:ring-1 hover:ring-row-ring hover:ring-inset group-data-menu/item:bg-row-hover",
            "aria-[current=page]:bg-row-active aria-[current=page]:ring-1 aria-[current=page]:ring-row-ring aria-[current=page]:ring-inset",
            "focus-ring-inset",
          )}
        >
          <RowMarks holds={take?.holds ?? []} className="col-start-1 row-start-1" />
          <span
            className={cn(
              "col-start-2 row-start-1 truncate text-touch md:text-ui",
              recede
                ? "font-normal text-sidebar-foreground/75 group-hover/row:text-sidebar-foreground"
                : "font-medium",
            )}
          >
            {thread.title}
          </span>
          <span
            className={cn(
              "col-start-3 row-start-1 flex h-5 min-w-6 items-center justify-end text-caption transition-opacity duration-150 ease-standard",
              canArchive &&
                "[@media(any-hover:hover)]:group-hover/item:opacity-0 [@media(any-hover:hover)]:group-data-menu/item:opacity-0",
            )}
          >
            {status ? (
              <StatusIcon status={status} />
            ) : (
              <span className="text-secondary-label tabular-nums">
                {chatAge(thread.updatedAt, now)}
              </span>
            )}
          </span>
          {second ? (
            <span className="col-start-2 col-end-4 row-start-2 flex min-h-5 min-w-0 items-start gap-1.5 text-ui text-secondary-label md:min-h-4 md:text-caption">
              <RowLine place={place} />
              <span className="ml-auto flex h-5 flex-none items-center gap-1.5 md:h-4">
                {thread.pinned ? (
                  <RowIcon label="Pinned">
                    <Pin />
                  </RowIcon>
                ) : null}
                {auto ? (
                  <RowIcon label="Auto">
                    <Zap />
                  </RowIcon>
                ) : null}
                {brainLogo ? <BrainMark logo={brainLogo} /> : null}
              </span>
            </span>
          ) : null}
        </PlaceLink>
      )}
      {editing ? null : (
        <>
          {canArchive ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Archive ${thread.title}`}
              onClick={() => tidy.archive((why) => toast.error(why))}
              className="pointer-events-none absolute top-2.5 right-1.5 flex h-5 items-center gap-1 rounded-item px-1 text-caption text-muted-foreground opacity-0 transition-opacity duration-150 ease-standard hover:bg-accent hover:text-foreground [@media(any-hover:hover)]:group-hover/item:pointer-events-auto [@media(any-hover:hover)]:group-hover/item:opacity-100"
            >
              <Archive aria-hidden className="size-3.5" />
            </button>
          ) : null}
          <ChatMenu
            thread={thread}
            open={menu}
            onOpenChange={setMenu}
            onRename={() => setEditing(true)}
            trigger={
              <span aria-hidden className="pointer-events-none absolute top-2.5 right-2 size-4" />
            }
          />
        </>
      )}
    </li>
  );
}

/**
 * The slot's status: one 14px icon in its colour, its words its tooltip and its spoken name.
 * While Auni works, the seconds since its turn began follow the ring, as T3's rows count them.
 */
function StatusIcon({ status }: { readonly status: RowStatus }) {
  return (
    <Hint label={status.label}>
      <span className={cn("flex items-center gap-1 [&_svg]:size-3.5", STATUS_TONE[status.kind])}>
        {STATUS_ICON[status.kind]}
        {status.since ? <WorkingFor since={status.since} /> : null}
        <span className="sr-only">{status.label}</span>
      </span>
    </Hint>
  );
}

/** "37s": how long Auni has worked, read again each second; nothing until this browser counts. */
function WorkingFor({ since }: { readonly since: string }) {
  const now = useSecondClock(true);
  const start = Date.parse(since);
  if (now === 0 || Number.isNaN(start)) return null;
  return (
    <span aria-hidden className="font-medium tabular-nums">
      {formatWorking(now - start)}
    </span>
  );
}

function RowIcon({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <Hint label={label}>
      <span className="flex flex-none text-icon [&_svg]:size-3.5">
        {children}
        <span className="sr-only">{label}</span>
      </span>
    </Hint>
  );
}

/** Whether the row has a figure to say on its second line. */
function hasLine({ thread, take }: ChatPlace): boolean {
  return Boolean(thread.moneyLine || thread.asking || take || thread.watchCount > 0);
}

/** The row's one figure: what a card waits on, a take's worth, a question, or a watch. */
function RowLine({ place }: { readonly place: ChatPlace }) {
  const { thread, take } = place;
  if (thread.moneyLine)
    return (
      <span data-money-line className="min-w-0 text-pretty">
        <MoneyWords line={thread.moneyLine} />
      </span>
    );
  if (thread.asking)
    return (
      <span className="flex min-w-0 items-center gap-1">
        <MessageCircleQuestion aria-hidden className="size-3.5 flex-none text-icon" />
        <span className="truncate">Asks you</span>
      </span>
    );
  if (take) return <TakeFigures take={take} className="min-w-0" />;
  if (thread.watchCount > 0)
    return (
      <span className="flex min-w-0 items-center gap-1">
        <Eye aria-hidden className="size-3.5 flex-none text-icon" />
        <span className="truncate">Watching</span>
      </span>
    );
  return null;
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
      className="-mx-1 h-6 w-[calc(100%+0.5rem)] rounded-item bg-card px-1 text-touch font-medium text-foreground ring-1 ring-field-edge outline-none ring-inset focus:ring-ring md:text-ui"
    />
  );
}
