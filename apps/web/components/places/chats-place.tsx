"use client";

import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

import { PlaceHeader } from "./place-header";
import { PlaceList } from "./place-list";
import { useSearch } from "./search-palette";
import { ICON_BUTTON_CLASS_NAME } from "./sidebar-rows";

/**
 * A phone's Chats tab: the sidebar's list as a page, its groups' rows on the paper, and search at
 * its head as the sidebar has it beside the wordmark: the palette, a phone's one way into search
 * (it finds chats, and words said, settings, apps and holdings too). What waits on the owner is
 * the Needs you tab's, and a new take is the ink circle at the tab bar's end. The list runs under
 * the floating bar, and its end pads clear of it. On a wide screen the sidebar holds the same.
 */
export function ChatsPlace() {
  const { openSearch } = useSearch();
  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      <PlaceHeader
        root
        title="Chats"
        actions={
          <button
            type="button"
            aria-label="Search"
            aria-haspopup="dialog"
            onClick={openSearch}
            className={cn(ICON_BUTTON_CLASS_NAME, "size-10 text-ink [&_svg]:size-5")}
          >
            <Search aria-hidden strokeWidth={1.75} />
          </button>
        }
      />
      <nav
        aria-label="Chats"
        data-under-tabs=""
        className="auni-scrollbar-none mx-auto min-h-0 w-full max-w-[680px] flex-1 overflow-y-auto overscroll-contain px-2 pb-4 max-md:pb-[calc(16px+var(--tab-bar-room))]"
      >
        <PlaceList page />
      </nav>
    </section>
  );
}
