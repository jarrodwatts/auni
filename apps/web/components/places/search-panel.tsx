"use client";

import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { useStartConversation } from "@/components/app/use-start-conversation";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { type SearchItem, useSearchGroups } from "./search-items";
import { useSearch } from "./search-palette";

/**
 * Search, as Auni's own bar: its field first on a wide screen and at the foot on a phone (at the
 * thumb), its words straight on the sheet, and what answers beside it. Nothing typed, what needs
 * the owner and the chats opened last, under their names when both answer, the first picked;
 * typed, what needs the owner, takes, chats, actions, apps, settings and holdings under quiet
 * labels, best first, each one line (and words said, when nothing else answers), the best picked.
 * Once there are words, the field ends in "Ask Auni", an ink pill of its own, so a search never
 * dead-ends. Arrows move, Enter opens what's picked (or asks, when nothing answers), Mod+Enter
 * asks from anywhere, Escape closes.
 */
export function SearchPanel({ onDone }: { readonly onDone: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  // The first row is picked, typed or not: what Enter opens is always in sight.
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { withdraw } = useSearch();
  const { start } = useStartConversation();
  const groups = useSearchGroups(query, withdraw);
  const needle = query.trim();
  const items = groups.flatMap((group) => group.items);
  const count = items.length;
  const current = Math.min(active, count - 1);
  const optionId = (index: number) => `${id}-option-${index}`;
  // Where each group's rows start in the one list the arrows walk.
  const starts = groups.map((_, at) =>
    groups.slice(0, at).reduce((sum, group) => sum + group.items.length, 0),
  );

  // Each new query starts on its best match.
  const type = (next: string) => {
    setQuery(next);
    setActive(0);
  };

  useEffect(() => {
    listRef.current
      ?.querySelector(`[id="${CSS.escape(optionId(current))}"]`)
      ?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the id is stable
  }, [current]);

  const ask = () => {
    if (!needle) return;
    onDone();
    void start(needle);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const move = ({ ArrowDown: 1, ArrowUp: -1 } as Readonly<Record<string, number>>)[event.key];
    if (move && count > 0) {
      event.preventDefault();
      setActive(current < 0 ? (move > 0 ? 0 : count - 1) : (current + move + count) % count);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // Asked for, or nothing answers: Auni is asked instead.
      if (event.metaKey || event.ctrlKey || count === 0) return ask();
      if (current < 0) return;
      // The row does what a click on it would, modifier keys and all.
      listRef.current
        ?.querySelector<HTMLElement>(`[id="${CSS.escape(optionId(current))}"]`)
        ?.click();
    }
  };

  const open = count > 0 || needle.length > 0;
  return (
    <div className="flex min-h-0 flex-col max-md:flex-col-reverse">
      {/* The field: words straight on the sheet, at the title's size; once there are words it
          ends in Ask Auni. Only the picked row wears the wash. */}
      <div className="flex-none px-2 pt-2 max-md:pt-1 max-md:pb-2">
        <label className="flex h-14 cursor-text items-center gap-3 pr-1.5 pl-3">
          <span aria-hidden className={MARK_CLASS_NAME}>
            <Search className="text-ink-3" />
          </span>
          <input
            value={query}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
            autoFocus
            role="combobox"
            aria-label="Search or ask Auni"
            aria-expanded={count > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={current >= 0 ? optionId(current) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Search or ask Auni"
            className="h-full min-w-0 flex-1 bg-transparent text-title font-normal text-ink outline-none placeholder:text-ink-2"
          />
          {needle ? (
            <button
              type="button"
              aria-keyshortcuts="Meta+Enter Control+Enter"
              onClick={ask}
              className="flex h-9 flex-none items-center rounded-full bg-ink px-4 text-ui font-medium whitespace-nowrap text-paper transition-[scale] duration-150 ease-standard focus-ring active:scale-[0.97] motion-reduce:active:scale-100"
            >
              Ask Auni
            </button>
          ) : null}
        </label>
      </div>

      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
        className={cn(
          "auni-list-fade auni-scrollbar-none min-h-0 scroll-py-2 overflow-y-auto overscroll-contain px-2 pt-2 pb-0 md:pt-1 md:pb-2",
          // A phone picks nothing it can see before the owner types or taps: Enter still opens
          // the first row.
          !needle && "max-md:[&_[aria-selected=true]]:bg-transparent",
          !open && "hidden",
        )}
      >
        {needle && count === 0 ? (
          <p className="px-3 py-3 text-body text-ink-2 sm:text-ui">Nothing here. Ask Auni.</p>
        ) : null}
        {groups.map((group, groupAt) => (
          <div
            key={group.label}
            role="group"
            aria-label={group.label}
            className="flex flex-col [&+&]:mt-2"
          >
            {/* A group says what it is when there is more than one, or words were typed. */}
            {needle || groups.length > 1 ? (
              <p aria-hidden className="px-3 pt-1 pb-1 text-caption font-medium text-ink-2">
                {group.label}
              </p>
            ) : null}
            {group.items.map((item, itemAt) => {
              const at = (starts[groupAt] ?? 0) + itemAt;
              return (
                <Option
                  key={item.key}
                  id={optionId(at)}
                  item={item}
                  active={at === current}
                  onPoint={() => setActive(at)}
                  onDone={onDone}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A result: the pointer and the arrow keys light it alike, on the wash; nothing else does. */
const ROW_CLASS_NAME =
  "flex min-h-11 w-full items-center gap-3 rounded-field px-3 py-2 text-left text-body text-ink outline-none transition-colors duration-100 ease-standard aria-selected:bg-wash sm:min-h-10 sm:text-ui";

/**
 * A mark's square, 20px, a pair sharing it as in every list, so every mark starts on one edge
 * and every title on another; the field's glyph stands in it too, over them.
 */
const MARK_CLASS_NAME =
  "flex size-5 flex-none items-center justify-center text-ink-2 [&>svg]:size-5";

function Option({
  id,
  item,
  active,
  onPoint,
  onDone,
}: {
  readonly id: string;
  readonly item: SearchItem;
  readonly active: boolean;
  readonly onPoint: () => void;
  readonly onDone: () => void;
}) {
  const body = (
    <>
      <span aria-hidden className={MARK_CLASS_NAME}>
        {item.mark}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-pretty">{item.title}</span>
        {item.sub ? (
          <span className="auni-fade-end overflow-hidden text-caption whitespace-nowrap text-ink-2">
            {item.sub}
          </span>
        ) : null}
      </span>
      {item.end ? (
        <span className="ml-auto flex flex-none items-center pl-3 text-ui whitespace-nowrap text-ink tabular-nums">
          {item.end}
        </span>
      ) : null}
    </>
  );
  const shared = {
    id,
    role: "option",
    "aria-selected": active,
    tabIndex: -1,
    onPointerMove: active ? undefined : onPoint,
    className: ROW_CLASS_NAME,
  } as const;
  return "href" in item ? (
    <PlaceLink
      {...shared}
      href={item.href}
      thread={item.thread}
      onClick={(event) => {
        item.onClick?.(event);
        onDone();
      }}
    >
      {body}
    </PlaceLink>
  ) : (
    <button
      {...shared}
      type="button"
      onClick={() => {
        onDone();
        item.run();
      }}
    >
      {body}
    </button>
  );
}
