"use client";

import { Archive } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Auni } from "@/components/brand/auni";
import { rowMood } from "@/components/brand/direction";
import { ListMoney } from "@/components/ui/money";
import { chatHref } from "@/lib/app-links";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { rowStatus } from "./attention";
import { ChatMenu, heldBy, MAX_TITLE_CHARS, useTidyChat } from "./chat-menu";
import { useLongPress } from "./long-press";
import { PlaceLink } from "./open-place";
import { PlaceMarks } from "./place-marks";
import { Hint, SIDE_ROW_CLASS_NAME } from "./sidebar-rows";
import { type ChatPlace, usePlaceRoute } from "./use-places";
import { placeTitle } from "./waiting-face";

/**
 * One chat, as a row, the same in the sidebar (`side`) and on a phone's Chats (`page`), only
 * sized for each: its marks (what waits in it, else what it holds) in one mark's square when
 * its group wears marks, its name (`placeTitle`: a take's short one, as Money's, so one take
 * reads alike in both; a long one wrapping to a second line, never cut short: 2026-12-02 shell
 * council), and at its end Auni at work or asking, else a take's worth, both on the name's first
 * line; the worth steps aside while Money, which says it, is open: one number once. A chat that
 * holds nothing wears no glyph: its group's titles start on one edge. A pinned chat says so by
 * leading its group. A chat Auni answered since the owner looked reads in ink, the rest in ink-2;
 * a take always in ink, its money live. Pointed at, a sidebar row offers Archive; a right click
 * or a long press opens its menu.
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
  /** Whether its list keeps a mark's square before every title, marked or not. */
  readonly slot?: boolean;
}) {
  const { thread, take } = place;
  const name = placeTitle(place);
  const onMoney = usePlaceRoute().kind === "portfolio";
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const refocus = useRef(false);
  const tidy = useTidyChat(thread);
  const press = useLongPress(() => setMenu(true));
  const status = rowStatus(thread);
  // Auni at the row's end while it works there or a card waits on the owner (the director's).
  const mood = rowMood(status);
  const canArchive = variant === "side" && !thread.archived && !heldBy(thread)?.archive;
  const page = variant === "page";
  // A phone's row: 56px beside a mark's square, else 44px (the touch floor), so a group of plain
  // chats reads as one group under its label.
  const pageRow = slot ? "min-h-14" : "min-h-11";
  const lit = active || thread.unread || place.waiting || !!take;

  useEffect(() => {
    if (editing || !refocus.current) return;
    refocus.current = false;
    linkRef.current?.focus();
  }, [editing]);

  // The open chat's row comes into view.
  useEffect(() => {
    if (active) linkRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  // Renaming starts from the name the row shows, and changes the chat only when it's changed.
  const finishEditing = (next: string | null, byKey: boolean) => {
    const trimmed = next?.trim();
    if (trimmed && trimmed !== name) void tidy.rename(trimmed);
    refocus.current = byKey;
    setEditing(false);
  };

  const end =
    mood && status ? (
      <StatusEnd mood={mood} label={status.label} />
    ) : take && !onMoney ? (
      <ListMoney value={formatUsdcBalance(take.value)} />
    ) : null;

  return (
    <li
      data-menu={menu || undefined}
      className={cn("group/item relative list-none", page && "[--mark-ring:var(--paper)]")}
    >
      {editing ? (
        <div className={cn("flex items-center", page ? cn(pageRow, "px-2") : "h-9 px-3")}>
          <TitleField title={name} onDone={finishEditing} />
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
              ? cn(
                  "flex w-full items-center gap-3 rounded-field px-2 py-2.5 text-left text-body transition-colors duration-150 ease-standard hover:bg-hover focus-ring-inset group-data-menu/item:bg-hover",
                  pageRow,
                )
              : cn(
                  SIDE_ROW_CLASS_NAME,
                  // A name on two lines keeps its mark and its figure on its first.
                  "items-start group-data-menu/item:bg-hover aria-[current=page]:[--mark-ring:var(--raised)]",
                ),
            lit && "text-ink",
          )}
        >
          <PlaceMarks place={place} size={page ? 32 : 20} slot={slot} />
          <span className="line-clamp-2 min-w-0 flex-1 text-pretty">
            {name}
            {thread.pinned ? <span className="sr-only">, pinned</span> : null}
          </span>
          {end ? (
            <span
              className={cn(
                "flex flex-none items-center",
                !page && "h-5",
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
                aria-label={`Archive ${name}`}
                onClick={() => tidy.archive((why) => toast.error(why))}
                className="pointer-events-none absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full text-ink-3 opacity-0 transition-opacity duration-150 ease-standard hover:bg-hover hover:text-ink [@media(any-hover:hover)]:group-hover/item:pointer-events-auto [@media(any-hover:hover)]:group-hover/item:opacity-100"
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

/**
 * What is happening in a chat now, in the place a row ends: Auni at 16px, working while its
 * turn runs (or money there still moves), waiting while a card there waits outside Needs you,
 * one Auni that goes from the one to the other. Anything else is said by the title's ink, and
 * inside the chat. Its words are its tooltip and what a screen reader hears.
 */
function StatusEnd({
  mood,
  label,
}: {
  readonly mood: "working" | "waiting";
  readonly label: string;
}) {
  return (
    <Hint label={label}>
      <span className="flex items-center">
        <span aria-hidden className="flex">
          <Auni mood={mood} size={16} />
        </span>
        <span className="sr-only">{label}</span>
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
