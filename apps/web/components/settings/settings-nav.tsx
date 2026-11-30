// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/settings/
// SettingsSidebarNav.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { VaultArt } from "@/components/brand/vault-art";
import { useMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import { UNNAMED_OWNER } from "@/lib/account-display";
import type { SettingsSection } from "@/lib/app-links";
import { cn } from "@/lib/utils";

import { paneOf, searchSettings, SETTINGS_PANES, type SettingsSearchItem } from "./settings-search";

/**
 * Settings' nav, as T3's: a borderless search row with its "/" hint, the five panes, and who
 * and where at its foot. While something is typed, what it finds stands in the panes' place,
 * and picking one opens its pane at that setting. `/` or Cmd/Ctrl+F puts the cursor in it; the
 * arrows and Enter pick; Escape clears it. Below 768px it is a 56px rail of icons whose search
 * opens the whole nav over the page (`expanded`).
 */
export function SettingsNav({
  current,
  expanded,
  onExpandedChange,
  onPick,
  onJump,
}: {
  readonly current: SettingsSection;
  readonly expanded: boolean;
  readonly onExpandedChange: (expanded: boolean) => void;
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
        if (railed()) onExpandedChange(true);
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onExpandedChange]);

  const pick = (item: SettingsSearchItem) => {
    setQuery("");
    setCursor(0);
    onJump(item);
  };

  return (
    <nav
      aria-label="Settings"
      data-expanded={expanded || undefined}
      className={cn(
        "relative z-10 flex w-14 flex-none flex-col border-e border-border bg-sidebar text-sidebar-foreground md:w-60",
        // On a phone, its search opens the whole nav over the page.
        "max-md:data-expanded:absolute max-md:data-expanded:inset-y-0 max-md:data-expanded:start-0 max-md:data-expanded:w-full max-md:data-expanded:shadow-sheet",
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 [scrollbar-width:none] mask-b-from-[calc(100%-12px)] max-md:items-center max-md:in-data-expanded:items-stretch">
        <label
          className={cn(
            "relative flex h-8 flex-none cursor-text items-center gap-2 rounded-compact px-2 py-1.5 text-ui font-medium text-sidebar-muted-foreground transition-colors duration-150 hover:bg-row-hover hover:text-sidebar-foreground focus-within:bg-row-hover focus-within:text-sidebar-foreground focus-within:ring-1 focus-within:ring-ring/70 focus-within:ring-inset",
            "max-md:size-10 max-md:justify-center max-md:rounded-control max-md:p-0 max-md:in-data-expanded:h-10 max-md:in-data-expanded:w-auto max-md:in-data-expanded:justify-start max-md:in-data-expanded:px-2.5",
          )}
          onClick={() => {
            if (!expanded && railed()) {
              onExpandedChange(true);
              requestAnimationFrame(() => input.current?.focus());
            }
          }}
        >
          <Search aria-hidden className="size-4 flex-none text-sidebar-muted-foreground/80" />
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
              if (event.key === "Escape" && (searching || expanded)) {
                event.preventDefault();
                event.stopPropagation();
                if (searching) setQuery("");
                else onExpandedChange(false);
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
            className="h-full min-w-0 flex-1 bg-transparent text-touch font-medium text-sidebar-foreground outline-none placeholder:text-sidebar-muted-foreground max-md:hidden max-md:in-data-expanded:block sm:text-ui [&::-webkit-search-cancel-button]:hidden"
          />
          {searching ? (
            <Button
              variant="ghost"
              size="icon-micro"
              aria-label="Clear search"
              className="max-md:hidden max-md:in-data-expanded:inline-flex"
              onClick={(event) => {
                event.preventDefault();
                setQuery("");
                input.current?.focus();
              }}
            >
              <X aria-hidden className="size-3" strokeWidth={2.25} />
            </Button>
          ) : (
            <kbd
              aria-hidden
              className="pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded-item bg-foreground/7 px-1 font-sans text-caption leading-none font-medium text-muted-foreground max-md:hidden"
            >
              /
            </kbd>
          )}
        </label>

        {!searching ? (
          <ul className="flex flex-col gap-1 max-md:items-center max-md:in-data-expanded:items-stretch">
            {SETTINGS_PANES.map((pane) => {
              const here = pane.id === current;
              const item = (
                <button
                  type="button"
                  aria-current={here ? "page" : undefined}
                  onClick={() => onPick(pane.id)}
                  className={cn(
                    "flex h-8 w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-ui font-medium transition-colors duration-150 focus-ring-inset active:bg-row-active",
                    "max-md:size-10 max-md:justify-center max-md:p-0 max-md:in-data-expanded:h-10 max-md:in-data-expanded:w-full max-md:in-data-expanded:justify-start max-md:in-data-expanded:px-2.5 max-sm:text-touch",
                    here
                      ? "bg-card text-sidebar-foreground"
                      : "text-sidebar-muted-foreground hover:bg-row-hover hover:text-sidebar-foreground",
                  )}
                >
                  <pane.icon
                    aria-hidden
                    className={cn(
                      "size-4 flex-none max-md:size-[18px]",
                      here ? "text-sidebar-foreground" : "text-icon",
                    )}
                  />
                  <span className="truncate max-md:sr-only max-md:in-data-expanded:not-sr-only">
                    {pane.label}
                  </span>
                </button>
              );
              return (
                <li key={pane.id} className="max-md:in-data-expanded:w-full">
                  {item}
                </li>
              );
            })}
          </ul>
        ) : found.length === 0 ? (
          <p className="px-2 py-6 text-center text-caption text-sidebar-muted-foreground">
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
                      "flex min-h-10 w-full items-start gap-2 rounded-control px-2.5 py-1.5 text-left",
                      index === at && "bg-card",
                    )}
                  >
                    <Icon
                      aria-hidden
                      className={cn(
                        "mt-0.5 size-4 flex-none",
                        index === at ? "text-sidebar-foreground" : "text-icon",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-touch font-medium text-sidebar-foreground sm:text-ui">
                        {item.title}
                      </span>
                      <span className="block text-fine text-sidebar-muted-foreground">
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
      <div className="flex flex-none items-center gap-2 px-3 pt-2 pb-3 text-caption text-sidebar-muted-foreground max-md:hidden">
        <VaultArt className="size-5 flex-none" />
        <span className="min-w-0 truncate">
          <span className="font-medium text-sidebar-foreground">{me.name ?? UNNAMED_OWNER}</span> on{" "}
          {me.reach.machine}
        </span>
      </div>
    </nav>
  );
}

/** Whether the nav is the phone's rail of icons, whose search opens it over the page. */
function railed(): boolean {
  return window.matchMedia("(max-width: 767px)").matches;
}
