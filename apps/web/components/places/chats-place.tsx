"use client";

import { Search, X } from "lucide-react";
import { useState } from "react";

import { PlaceHeader } from "./place-header";
import { PlaceList } from "./place-list";

/**
 * A phone's Chats tab: the sidebar's list as a page, on the sidebar's own grey, with its search
 * finding chats in place. What waits on the owner is one row leading to Needs you, and a new
 * take is the round button beside the tab bar. On a wide screen the sidebar holds the same.
 */
export function ChatsPlace() {
  const [query, setQuery] = useState("");
  return (
    <section data-under-tabs className="flex h-full min-h-0 min-w-0 flex-col bg-sidebar">
      <PlaceHeader root title="Chats" className="bg-sidebar" />
      <div className="mx-auto flex min-h-0 w-full max-w-[680px] flex-1 flex-col">
        <div className="flex-none px-2 pt-1 pb-1">
          <label className="flex h-11 cursor-text items-center gap-2.5 rounded-compact px-2.5 text-touch font-medium text-sidebar-muted-foreground focus-within:bg-row-hover focus-within:ring-1 focus-within:ring-ring/70 focus-within:ring-inset hover:bg-row-hover">
            <Search aria-hidden className="size-[18px] flex-none text-icon" />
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
              className="min-w-0 flex-1 bg-transparent p-0 font-medium text-sidebar-foreground outline-none placeholder:text-sidebar-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="auni-touch-target flex size-6 flex-none items-center justify-center rounded-item text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : null}
          </label>
        </div>
        <nav
          aria-label="Chats"
          className="auni-scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-(--tab-bar-room)"
        >
          <PlaceList page query={query} />
        </nav>
      </div>
    </section>
  );
}
