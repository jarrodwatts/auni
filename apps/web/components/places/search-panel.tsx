"use client";

import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";

import { useStartConversation } from "@/components/app/use-start-conversation";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";
import { type SearchItem, useSearchGroups } from "./search-items";
import { useSearch } from "./search-palette";

/**
 * Search, as Auni's own ask bar: the composer's wash pill, first on a wide screen and at the foot
 * on a phone (at the thumb), and what answers beside it. Nothing typed, what needs the owner and
 * the chats opened last, under their names when both answer; typed, what needs the owner, takes,
 * chats, actions, apps, settings and holdings under quiet labels, best first, each one line (and
 * words said, when nothing else answers). Once there are words, the pill ends in "Ask Auni", its
 * ink action as the composer's Send is, so a search never dead-ends.
 *
 *   ( (magnifier) ai                     (Ask Auni) )
 *     Needs you
 *     (logos)  Double down on AI
 *
 * Nothing is lit until the owner moves into the list: the arrows or the pointer light a row on
 * the wash, and Enter opens it, Ask Auni stepping back to plain words; a press lights it on a
 * phone. Until then Enter asks Auni once there are words, the one ink thing, and does nothing
 * without (a row lit before any move read as a launcher's, 2026-12-02 shell council). Mod+Enter
 * asks from anywhere, Escape closes.
 */
export function SearchPanel({ onDone }: { readonly onDone: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  // What the owner picked, by the arrows or the pointer; until then nothing is lit (above).
  const [picked, setPicked] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { withdraw } = useSearch();
  const { start } = useStartConversation();
  const groups = useSearchGroups(query, withdraw);
  const needle = query.trim();
  const items = groups.flatMap((group) => group.items);
  const count = items.length;
  const current = Math.min(picked ?? -1, count - 1);
  const optionId = (index: number) => `${id}-option-${index}`;
  // Where each group's rows start in the one list the arrows walk.
  const starts = groups.map((_, at) =>
    groups.slice(0, at).reduce((sum, group) => sum + group.items.length, 0),
  );

  // Each new query starts back with nothing lit.
  const type = (next: string) => {
    setQuery(next);
    setPicked(null);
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
      setPicked(current < 0 ? (move > 0 ? 0 : count - 1) : (current + move + count) % count);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // Asked for, or nothing picked: Auni is asked.
      if (event.metaKey || event.ctrlKey || current < 0) return ask();
      // The row does what a click on it would, modifier keys and all.
      listRef.current
        ?.querySelector<HTMLElement>(`[id="${CSS.escape(optionId(current))}"]`)
        ?.click();
    }
  };

  const open = count > 0 || needle.length > 0;
  return (
    <div className="flex min-h-0 flex-col max-md:flex-col-reverse">
      {/* The field: the composer's wash pill, its words 16/24 as the box's are, 8px in from the
          sheet's edge so its curve runs with the sheet's corner; once there are words it ends in
          Ask Auni, 6px in from its own end. Its glyph and words stand on the rows' marks' and
          titles' edges. */}
      <div className="flex-none p-2">
        <label className="flex h-12 cursor-text items-center gap-3 rounded-full bg-wash ps-4 pe-1.5">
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
            className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-2"
          />
          {needle ? (
            // Ink while Enter asks, as Send is in the box; plain words while a lit row has Enter
            // instead, so one thing at a time says what Enter does.
            <button
              type="button"
              aria-keyshortcuts={
                current < 0 ? "Enter Meta+Enter Control+Enter" : "Meta+Enter Control+Enter"
              }
              onClick={ask}
              className={cn(
                "auni-touch-target flex h-9 flex-none items-center rounded-full px-4 text-ui font-medium whitespace-nowrap transition-[scale,background-color,color] duration-150 ease-standard focus-ring active:scale-[0.97] motion-reduce:active:scale-100",
                current < 0 ? "bg-ink text-paper" : "text-ink-2 hover:bg-hover hover:text-ink",
              )}
            >
              Ask Auni
            </button>
          ) : null}
        </label>
      </div>

      {/* On a phone the sheet is as tall as what answers, its foot (the field) staying put: a
          sheet kept at the empty state's height stood a band of nothing over fewer answers
          (2026-12-02 shell council). There the pill's own 8px stand between it and the last
          answer. */}
      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
        onPointerLeave={() => setPicked(null)}
        className={cn(
          "auni-list-fade auni-scrollbar-none flex min-h-0 scroll-py-2 flex-col overflow-y-auto overscroll-contain px-2 pt-2 pb-0 md:pt-0 md:pb-2",
          !open && "hidden",
        )}
      >
        {needle && count === 0 ? (
          <p className="px-4 py-3 text-body text-ink-2 sm:text-ui">Nothing here. Ask Auni.</p>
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
              <p aria-hidden className="px-4 pt-1 pb-1 text-caption font-medium text-ink-2">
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
                  onPoint={() => setPicked(at)}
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

/**
 * A result: the pointer and the arrow keys light it alike, on the wash, and a press on a phone;
 * nothing else does. Its mark stands 16px in, under the field's glyph.
 */
const ROW_CLASS_NAME =
  "flex min-h-11 w-full flex-none items-center gap-3 rounded-field px-4 py-2 text-left text-body text-ink outline-none transition-colors duration-100 ease-standard active:bg-wash aria-selected:bg-wash sm:min-h-10 sm:text-ui";

/**
 * A mark's square, 20px, a pair sharing it as in every list, so every mark starts on one edge
 * and every title on another; the field's glyph stands in it too, over them, and its words on
 * the titles' edge.
 */
const MARK_CLASS_NAME =
  "flex size-5 flex-none items-center justify-center text-ink-2 [&>svg]:size-5";

const preventFocus = (event: MouseEvent) => event.preventDefault();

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
        <span className="ml-auto flex flex-none items-center pl-3 text-ui whitespace-nowrap text-ink-2">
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
  // A fold opens under the pointer with the field keeping its focus, so the arrows go on.
  const keepFocus = "unfolds" in item && item.unfolds ? preventFocus : undefined;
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
      onMouseDown={keepFocus}
      onClick={() => {
        // A fold opens where it is; anything else is somewhere to go.
        if (!item.unfolds) onDone();
        item.run();
      }}
    >
      {body}
    </button>
  );
}
