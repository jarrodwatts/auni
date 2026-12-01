"use client";

import { Search, X } from "lucide-react";
import { useState } from "react";

import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { PlaceHeader } from "./place-header";
import { PlaceList } from "./place-list";

/**
 * A phone's Chats tab: the sidebar's list as a page, its groups' rows on the paper, under a
 * search field that finds chats in place. What waits on the owner is the Needs you tab's, and a
 * new take is the ink circle at the tab bar's end. The list runs under the floating bar, and its
 * end pads clear of it. On a wide screen the sidebar holds the same.
 */
export function ChatsPlace() {
  const [query, setQuery] = useState("");
  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      <PlaceHeader root title="Chats" />
      <div className="mx-auto flex min-h-0 w-full max-w-[680px] flex-1 flex-col">
        <div className="flex-none px-4 pt-1 pb-3">
          <label className={cn(inputClass, "flex cursor-text items-center gap-2.5 px-3.5")}>
            <Search aria-hidden className="size-[18px] flex-none text-ink-3" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                setQuery("");
                event.currentTarget.blur();
              }}
              aria-label="Search chats"
              placeholder="Search"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent p-0 text-ink outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="auni-touch-target grid size-6 flex-none place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : null}
          </label>
        </div>
        <nav
          aria-label="Chats"
          data-under-tabs=""
          className="auni-scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4 max-md:pb-[calc(16px+var(--tab-bar-room))]"
        >
          <PlaceList page query={query} />
        </nav>
      </div>
    </section>
  );
}
