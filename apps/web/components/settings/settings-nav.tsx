// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/settings/
// SettingsSidebarNav.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { OwnerInitial } from "@/components/brand/owner-initial";
import { useMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import { UNNAMED_OWNER } from "@/lib/account-display";
import type { SettingsSection } from "@/lib/app-links";
import { cn } from "@/lib/utils";

import { paneOf, searchSettings, SETTINGS_PANES, type SettingsSearchItem } from "./settings-search";

/**
 * Settings' nav: a search row, the five panes, and who and where at its foot. While something is
 * typed, what it finds stands in the panes' place, and picking one opens its pane at that
 * setting. `/` or Cmd/Ctrl+F puts the cursor in it; the arrows and Enter pick; Escape clears it.
 * Beside the pane it is a wash stage inside the sheet, its corners the sheet's own, less the
 * sheet's inset; under 768px it is the page itself (`page`), the list a pane is opened from.
 */
export function SettingsNav({
  current,
  page = false,
  onPick,
  onJump,
}: {
  /** The pane open, marked as here; null where none is (a phone's list). */
  readonly current: SettingsSection | null;
  readonly page?: boolean;
  readonly onPick: (pane: SettingsSection) => void;
  readonly onJump: (item: SettingsSearchItem) => void;
}) {
  const me = useMe();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const found = useMemo(() => searchSettings(query), [query]);
  const searching = query.trim() !== "";
  const at = Math.min(cursor, Math.max(found.length - 1, 0));

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      const find = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f";
      if (find || (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey)) {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const pick = (item: SettingsSearchItem) => {
    setQuery("");
    setCursor(0);
    onJump(item);
  };

  return (
    <nav
      aria-label="Settings"
      className={cn(
        "relative flex flex-none flex-col text-ink",
        page ? "min-h-0 flex-1" : "m-3 me-0 w-60 rounded-stage bg-wash",
      )}
    >
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-width:none]",
          page ? "gap-4 px-3.5 pt-2 pb-4" : "gap-2 p-2 mask-b-from-[calc(100%-12px)]",
        )}
      >
        <label
          className={cn(
            "relative flex flex-none cursor-text items-center gap-2 text-ink-2 transition-colors duration-150 hover:text-ink focus-within:text-ink",
            page
              ? "h-12 rounded-field bg-wash px-4 focus-field"
              : "h-8 rounded-inner px-2 py-1.5 text-ui font-medium hover:bg-hover focus-within:bg-hover focus-field",
          )}
        >
          <Search aria-hidden className="size-4 flex-none text-ink-2/80" />
          <input
            ref={input}
            type="search"
            value={query}
            aria-label="Search settings"
            placeholder="Search"
            enterKeyHint="go"
            role="combobox"
            aria-expanded={searching}
            aria-controls="settings-found"
            aria-activedescendant={searching && found[at] ? `settings-found-${at}` : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && searching) {
                event.preventDefault();
                event.stopPropagation();
                setQuery("");
              } else if (searching && found.length > 0 && event.key === "ArrowDown") {
                event.preventDefault();
                setCursor((at + 1) % found.length);
              } else if (searching && found.length > 0 && event.key === "ArrowUp") {
                event.preventDefault();
                setCursor((at - 1 + found.length) % found.length);
              } else if (event.key === "Enter" && found[at]) {
                event.preventDefault();
                pick(found[at]);
              }
            }}
            className="h-full min-w-0 flex-1 bg-transparent text-body font-medium text-ink outline-none placeholder:text-ink-2 sm:text-ui [&::-webkit-search-cancel-button]:hidden"
          />
          {searching ? (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Clear search"
              onClick={(event) => {
                event.preventDefault();
                setQuery("");
                input.current?.focus();
              }}
            >
              <X aria-hidden className="size-3" strokeWidth={2.25} />
            </Button>
          ) : null}
        </label>

        {!searching ? (
          // A phone's list is a wash stage of rows, each opening its pane; beside a pane, the
          // stage is the nav's own, and the open pane is raised out of it.
          <ul
            className={cn(
              "flex flex-col",
              page ? "overflow-hidden rounded-stage bg-wash" : "gap-1",
            )}
          >
            {SETTINGS_PANES.map((pane) => {
              const here = pane.id === current;
              return (
                <li key={pane.id} className={cn(page && "not-first:border-t border-hairline")}>
                  <button
                    type="button"
                    aria-current={here ? "page" : undefined}
                    onClick={() => onPick(pane.id)}
                    className={cn(
                      "flex w-full items-center text-left font-medium transition-colors duration-150 focus-ring-inset",
                      page
                        ? "h-13 gap-3 px-4 text-body text-ink hover:bg-hover"
                        : "h-8 gap-2 rounded-inner px-2.5 py-1.5 text-ui",
                      !page &&
                        (here ? "bg-raised text-ink" : "text-ink-2 hover:bg-hover hover:text-ink"),
                    )}
                  >
                    <pane.icon
                      aria-hidden
                      className={cn(
                        "flex-none",
                        page ? "size-[18px] text-ink-2" : "size-4",
                        !page && (here ? "text-ink" : "text-ink-3"),
                      )}
                    />
                    <span className="truncate">{pane.label}</span>
                    {page ? (
                      <ChevronRight aria-hidden className="ms-auto size-4 flex-none text-ink-3" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : found.length === 0 ? (
          <p className="px-2 py-6 text-center text-caption text-ink-2">
            Nothing in Settings matches &ldquo;{query.trim()}&rdquo;.
          </p>
        ) : (
          <ul
            id="settings-found"
            role="listbox"
            aria-label="Settings found"
            className="flex flex-col gap-0.5"
          >
            {found.map((item, index) => {
              const Icon = paneOf(item.section).icon;
              return (
                <li
                  key={item.target}
                  id={`settings-found-${index}`}
                  role="option"
                  aria-selected={index === at}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => pick(item)}
                    onPointerMove={() => setCursor(index)}
                    className={cn(
                      "flex min-h-10 w-full items-start gap-2 rounded-inner px-2.5 py-1.5 text-left",
                      index === at && "bg-wash",
                    )}
                  >
                    <Icon
                      aria-hidden
                      className={cn(
                        "mt-0.5 size-4 flex-none",
                        index === at ? "text-ink" : "text-ink-3",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-ink sm:text-ui">
                        {item.title}
                      </span>
                      <span className="block text-caption text-ink-2">
                        {paneOf(item.section).label}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div
        className={cn(
          "flex flex-none items-center gap-2 text-caption text-ink-2",
          page ? "px-5 pt-2 pb-5" : "px-3 pt-2 pb-3",
        )}
      >
        <OwnerInitial name={me.name} size="sm" />
        <span className="min-w-0 truncate">
          <span className="font-medium text-ink">{me.name ?? UNNAMED_OWNER}</span> on{" "}
          {me.reach.machine}
        </span>
      </div>
    </nav>
  );
}
