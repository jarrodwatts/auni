"use client";

import { ArrowUp, Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { type SearchItem, useSearchGroups } from "./search-items";
import { useSearch } from "./search-palette";

/**
 * Search, on Halo's sheet: a wash field to type in, and under it what answers. Nothing typed,
 * three pills (a new take, money in, money out) and the chats opened last; typed, takes, chats,
 * actions, apps, settings, holdings and words said, grouped; and under them, never scrolled
 * away, a row that asks Auni instead, so a search never dead-ends. Arrows move (and across the
 * pills, left and right), Enter opens, Mod+Enter asks from anywhere, Escape closes.
 */
export function SearchPanel({ onDone }: { readonly onDone: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { withdraw } = useSearch();
  const { start } = useStartConversation();
  const groups = useSearchGroups(query, withdraw);
  const needle = query.trim();
  const items = groups.flatMap((group) => group.items);
  const count = items.length + (needle ? 1 : 0);
  const current = Math.min(active, Math.max(0, count - 1));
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
    onDone();
    void start(needle);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || count === 0) return;
    // Left and right walk the pills, which only show while nothing is typed: no caret to move.
    const steps: Readonly<Record<string, number>> = needle
      ? { ArrowDown: 1, ArrowUp: -1 }
      : { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 };
    const move = steps[event.key];
    if (move) {
      event.preventDefault();
      setActive((current + move + count) % count);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if ((event.metaKey || event.ctrlKey) && needle) return ask();
      // The row does what a click on it would, modifier keys and all.
      listRef.current
        ?.querySelector<HTMLElement>(`[id="${CSS.escape(optionId(current))}"]`)
        ?.click();
    }
  };

  return (
    <div className="flex min-h-0 flex-col p-3">
      <label className="flex h-12 flex-none cursor-text items-center gap-3 rounded-stage bg-wash px-4">
        <Search aria-hidden className="size-[18px] flex-none text-ink-3" />
        <input
          value={query}
          onChange={(event) => type(event.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
          role="combobox"
          aria-label="Search or ask Auni"
          aria-expanded={count > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={count > 0 ? optionId(current) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder="Search or ask Auni"
          className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-2"
        />
      </label>

      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
        className="flex min-h-0 flex-col"
      >
        <div className="auni-list-fade auni-scrollbar-none -mx-3 min-h-0 scroll-py-3 overflow-y-auto overscroll-contain px-3 pt-3 pb-1">
          {needle && items.length === 0 ? (
            <p className="px-3 pt-1 pb-3 text-body text-ink-2 sm:text-ui">
              Nothing here for &ldquo;{needle}&rdquo;
            </p>
          ) : null}
          {groups.map((group, groupAt) => {
            const rows = group.items.map((item, itemAt) => {
              const at = (starts[groupAt] ?? 0) + itemAt;
              return (
                <Option
                  key={item.key}
                  id={optionId(at)}
                  item={item}
                  pill={group.pills ?? false}
                  active={at === current}
                  onPoint={() => setActive(at)}
                  onDone={onDone}
                />
              );
            });
            return group.pills ? (
              <div key="pills" role="group" aria-label="Do" className="grid grid-cols-3 gap-2 pb-4">
                {rows}
              </div>
            ) : (
              <Group key={group.label} label={group.label}>
                {rows}
              </Group>
            );
          })}
        </div>
        {/* Asking Auni stays in sight under whatever the search found, never scrolled away. */}
        {needle ? (
          <button
            id={optionId(items.length)}
            type="button"
            role="option"
            aria-selected={current === items.length}
            tabIndex={-1}
            onPointerMove={current === items.length ? undefined : () => setActive(items.length)}
            onClick={ask}
            className={cn(ROW_CLASS_NAME, "group/ask mt-1 flex-none")}
          >
            <span aria-hidden className={MARK_CLASS_NAME}>
              <Auni state="idle" size={20} />
            </span>
            {/* What it asks is in the field already. */}
            <span className="min-w-0 flex-1 font-medium">Ask Auni</span>
            <span
              aria-hidden
              className="grid size-7 flex-none place-items-center rounded-full bg-ink text-paper opacity-0 transition-opacity duration-150 ease-standard group-aria-selected/ask:opacity-100"
            >
              <ArrowUp className="size-4" strokeWidth={2.25} />
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Group({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="pb-2">
      <p aria-hidden className="px-3 pt-1 pb-1.5 text-caption font-medium text-ink-2">
        {label}
      </p>
      {children}
    </div>
  );
}

/** A palette row: the pointer and the arrow keys light it alike, on the wash; nothing else does. */
const ROW_CLASS_NAME =
  "flex min-h-11 w-full items-center gap-3 rounded-field px-3 py-2 text-left text-body text-ink outline-none transition-colors duration-100 ease-standard aria-selected:bg-wash sm:min-h-10 sm:text-ui";

/** One of the pills that lead an empty search: a glyph and its name, on the wash. */
const PILL_CLASS_NAME =
  "flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-full bg-wash px-2 text-ui font-medium whitespace-nowrap text-ink outline-none transition-colors duration-100 ease-standard aria-selected:bg-ink/8 [&_svg]:size-4";

/** A mark's slot, as wide as a pair of 20px logos, so every title lines up. */
const MARK_CLASS_NAME =
  "flex h-5 w-[34px] flex-none items-center justify-center text-ink-2 [&>svg]:size-[18px]";

function Option({
  id,
  item,
  pill,
  active,
  onPoint,
  onDone,
}: {
  readonly id: string;
  readonly item: SearchItem;
  readonly pill: boolean;
  readonly active: boolean;
  readonly onPoint: () => void;
  readonly onDone: () => void;
}) {
  const body = pill ? (
    <>
      <span aria-hidden className="flex text-ink">
        {item.mark}
      </span>
      {item.title}
    </>
  ) : (
    <>
      <span aria-hidden className={MARK_CLASS_NAME}>
        {item.mark}
      </span>
      <span className="line-clamp-2 min-w-0 flex-1 text-pretty">{item.title}</span>
      {item.end ? (
        <span className="ml-auto flex flex-none items-center pl-3 text-ui whitespace-nowrap text-ink-2 tabular-nums sm:text-caption">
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
    className: pill ? PILL_CLASS_NAME : ROW_CLASS_NAME,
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
