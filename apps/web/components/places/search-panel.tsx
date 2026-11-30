// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// command.tsx, ui/kbd.tsx, CommandPaletteContent.tsx and CommandPaletteResults.tsx, commit
// 50a1a636): the palette's classes, onto Auni's own list. MIT License, Copyright (c) 2026 T3
// Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { useStartConversation } from "@/components/app/use-start-conversation";
import { Mascot } from "@/components/brand/mascot";

import { PlaceLink } from "./open-place";
import { type SearchItem, useSearchGroups } from "./search-items";
import { useSearch } from "./search-palette";
import { shortcut } from "./sidebar-rows";

/**
 * T3's command palette over Auni: what's typed finds actions, takes, chats, apps, settings,
 * holdings and words said, grouped, each a row; and the last row always asks Auni instead, so a
 * search never dead-ends. Arrows move, Enter opens, Mod+Enter asks from anywhere, Escape closes.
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
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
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
    <div className="flex min-h-0 flex-col">
      <div className="relative flex-none px-2 py-1.5">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-icon-muted"
        />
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
          placeholder="Search or ask Auni..."
          className="h-9.5 w-full bg-transparent pr-3 pl-9 text-touch text-foreground outline-none placeholder:text-muted-foreground sm:h-8.5 sm:text-ui"
        />
      </div>

      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
        className="auni-scrollbar-none max-h-[min(28rem,70vh)] min-h-0 scroll-py-2 overflow-y-auto overscroll-contain p-2"
      >
        {needle && items.length === 0 ? (
          <p className="py-6 text-center text-ui text-muted-foreground">
            No match for &ldquo;{needle}&rdquo;
          </p>
        ) : null}
        {groups.map((group, groupAt) => (
          <Group key={group.label} label={group.label}>
            {group.items.map((item, itemAt) => {
              const at = (starts[groupAt] ?? 0) + itemAt;
              return (
                <Row
                  key={item.key}
                  id={optionId(at)}
                  item={item}
                  active={at === current}
                  onPoint={() => setActive(at)}
                  onDone={onDone}
                />
              );
            })}
          </Group>
        ))}
        {needle ? (
          <Group label="Ask Auni">
            <button
              id={optionId(items.length)}
              type="button"
              role="option"
              aria-selected={current === items.length}
              tabIndex={-1}
              onPointerMove={current === items.length ? undefined : () => setActive(items.length)}
              onClick={ask}
              className={ROW_CLASS_NAME}
            >
              <span aria-hidden className={PIC_CLASS_NAME}>
                <Mascot alt="" state="listening" size={16} className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="sr-only">Ask Auni </span>
                <span className="font-medium">&ldquo;{needle}&rdquo;</span>
              </span>
              <End>{shortcut({ mod: true, key: "Enter" })}</End>
            </button>
          </Group>
        ) : null}
      </div>

      <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 rounded-b-[inherit] border-t border-foreground/7 bg-foreground/2.5 px-4 py-2.5 text-ui font-medium text-muted-foreground max-sm:hidden">
        <span className="flex items-center gap-1.5">
          <Kbd>
            <ArrowUp aria-hidden className="size-3" />
          </Kbd>
          <Kbd>
            <ArrowDown aria-hidden className="size-3" />
          </Kbd>
          Navigate
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>Enter</Kbd>
          Open
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>{shortcut({ mod: true, key: "" }).replace(/\+$/u, "")}</Kbd>
          <Kbd>Enter</Kbd>
          Ask Auni
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>Esc</Kbd>
          Close
        </span>
      </div>
    </div>
  );
}

function Group({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="[&+&]:mt-1.5">
      <p aria-hidden className="px-2 py-1.5 text-caption font-medium text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}

function Kbd({ children }: { readonly children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-item bg-foreground/8 px-1 font-sans text-caption font-medium text-foreground">
      {children}
    </kbd>
  );
}

function End({ children }: { readonly children: ReactNode }) {
  return (
    <span className="ml-auto flex flex-none items-center gap-1 self-center pl-3 text-caption whitespace-nowrap text-muted-foreground tabular-nums">
      {children}
    </span>
  );
}

/** T3's palette item: the pointer and the arrow keys light it alike; nothing else does. */
const ROW_CLASS_NAME =
  "flex min-h-8 w-full items-start gap-2 rounded-item px-2 py-1.5 text-left text-touch text-foreground outline-none aria-selected:bg-foreground/9 sm:min-h-7 sm:text-ui";

/** One or two marks, or a glyph, in a box as wide as two marks, so every title lines up. */
const PIC_CLASS_NAME =
  "flex h-5 min-w-[27px] flex-none items-center text-muted-foreground [&_svg]:size-4";

function Row({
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
      <span aria-hidden className={PIC_CLASS_NAME}>
        {item.mark}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="truncate">{item.title}</span>
          {item.aside ? (
            <span className="max-w-[45%] min-w-0 truncate text-caption text-muted-foreground">
              {item.aside}
            </span>
          ) : null}
        </span>
        {item.sub ? (
          <span className="flex min-w-0 items-center text-caption text-muted-foreground">
            {item.sub}
          </span>
        ) : null}
      </span>
      {item.end ? <End>{item.end}</End> : null}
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
