"use client";

import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { Auni } from "@/components/brand/auni";
import { healthMood } from "@/components/brand/direction";
import { OwnerInitial } from "@/components/brand/owner-initial";
import { hasMark } from "@/components/integrations/integration-mark";
import { Group, ROW_MARKED } from "@/components/page/page";
import { useMe } from "@/components/personalization/use-me";
import { Button } from "@/components/ui/button";
import type { SettingsSection } from "@/lib/app-links";
import { useBrains } from "@/lib/data/brains";
import { useDiagnostics } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { healthOf, needsSaid } from "./health";
import { paneOf, searchSettings, SETTINGS_PANES, type SettingsSearchItem } from "./settings-search";

/**
 * Settings' list, the one place a pane opens from: the owner as their initial and name, then
 * each other pane with how that part stands at its end, so the list is an overview as well as a
 * way in. Its search opens from the keyboard (`/`, Cmd/Ctrl+F) over them; while something is
 * typed, what it finds stands in their place, and picking one opens its pane at that setting.
 * The arrows and Enter pick; Escape closes it.
 */
export function SettingsNav({
  finding,
  onFinding,
  onPick,
  onJump,
}: {
  /** The search is open: its field shows over the panes (`/` or Cmd/Ctrl+F). */
  readonly finding: boolean;
  readonly onFinding: (open: boolean) => void;
  readonly onPick: (pane: SettingsSection) => void;
  readonly onJump: (item: SettingsSearchItem) => void;
}) {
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
        onFinding(true);
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onFinding]);

  // The field takes the cursor as it opens.
  useEffect(() => {
    if (finding) input.current?.focus();
  }, [finding]);

  const close = () => {
    setQuery("");
    setCursor(0);
    onFinding(false);
  };
  const pick = (item: SettingsSearchItem) => {
    close();
    onJump(item);
  };

  return (
    <nav aria-label="Settings" className="flex flex-col gap-5 text-ink">
      <label
        hidden={!finding}
        className="relative flex h-12 flex-none cursor-text items-center gap-2.5 rounded-full bg-wash px-4 text-ink-2 transition-colors duration-150 focus-field hover:text-ink focus-within:text-ink sm:h-11"
      >
        <Search aria-hidden className="size-4 flex-none" />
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
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close();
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
          className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-2 sm:text-ui [&::-webkit-search-cancel-button]:hidden"
        />
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Close search"
          className="-me-2"
          onClick={(event) => {
            event.preventDefault();
            close();
          }}
        >
          <X aria-hidden />
        </Button>
      </label>

      {!searching ? (
        <Panes onPick={onPick} />
      ) : found.length === 0 ? (
        <p className="py-8 text-center text-body text-ink-2 sm:text-ui">
          Nothing matches &ldquo;{query.trim()}&rdquo;
        </p>
      ) : (
        <ul
          id="settings-found"
          role="listbox"
          aria-label="Settings found"
          className="overflow-hidden rounded-stage wash-surface"
        >
          {found.map((item, index) => {
            const Icon = paneOf(item.section).icon;
            return (
              <li
                key={item.target}
                id={`settings-found-${index}`}
                role="option"
                aria-selected={index === at}
                className="not-first:border-t not-first:border-hairline"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => pick(item)}
                  onPointerMove={() => setCursor(index)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 px-4 text-left transition-colors duration-150",
                    index === at && "bg-hover",
                  )}
                >
                  <Icon aria-hidden className="size-[18px] flex-none text-ink-2" />
                  <span className="min-w-0 flex-1 truncate text-body font-medium sm:text-ui">
                    {item.title}
                  </span>
                  <span className="flex-none text-caption text-ink-2">
                    {paneOf(item.section).label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

/**
 * The panes as one wash group: You first (the owner's initial its mark, a row like the rest), then
 * AI, Wallet, Devices and Health, each led by its line glyph (the AI's own logo where it has one).
 * A row says how its part stands only where that asks something of the owner: the AI not set up
 * yet, or what Health has for them, shown rather than said: Auni waiting on them in Health's mark's
 * place, by the director's rule for Health, and how many things at its end (its words are a screen
 * reader's). The rest is one tap away, in its pane.
 *
 *   [ (S)     You                    > ]
 *   [ [o]     AI                     > ]
 *   [ [=]     Wallet                 > ]
 *   [ [.]     Devices                > ]
 *   [ (Auni)  Health               1 > ]
 */
function Panes({ onPick }: { readonly onPick: (pane: SettingsSection) => void }) {
  const me = useMe();
  const brains = useBrains();
  const diagnostics = useDiagnostics(true);
  const ready = (brains.data?.rows ?? []).filter(
    ({ row, task }) => !task && (row.state === "ready" || row.state === "resting"),
  );
  const { needs } = healthOf(diagnostics.data?.findings ?? []);
  const mood = healthMood({
    read: diagnostics.data !== undefined,
    failed: diagnostics.isError,
    needs: needs.length,
  });
  // For developers and Report a problem open from Health, not from here.
  const [you, ...rest] = SETTINGS_PANES.filter(({ parent }) => !parent);
  const [thinker] = ready;
  // Only while something waits on the owner: Auni waiting, and how many.
  const waiting = mood === "waiting";

  const leads: Partial<Record<SettingsSection, ReactNode>> = {
    ai: thinker && hasMark(thinker.row.id) ? <AppMark id={thinker.row.id} size={24} /> : undefined,
    health: waiting ? <Auni mood={mood} size={24} /> : undefined,
  };
  const ends: Partial<Record<SettingsSection, ReactNode>> = {
    ai: brains.data && ready.length === 0 ? "Not set up" : null,
    health: waiting ? (
      <span className="font-medium text-ink tabular-nums">
        <span aria-hidden>{needs.length}</span>
        <span className="sr-only">{needsSaid(needs)}</span>
      </span>
    ) : null,
  };

  return (
    <Group inset>
      <PaneRow
        onClick={() => onPick(you!.id)}
        lead={<OwnerInitial name={me.name} size="sm" quiet />}
        label={you!.label}
      />
      {rest.map((pane) => (
        <PaneRow
          key={pane.id}
          onClick={() => onPick(pane.id)}
          lead={
            leads[pane.id] ?? (
              <pane.icon aria-hidden className="size-5 text-ink-2" strokeWidth={1.75} />
            )
          }
          label={pane.label}
          end={ends[pane.id]}
        />
      ))}
    </Group>
  );
}

function PaneRow({
  lead,
  label,
  end,
  onClick,
}: {
  readonly lead: ReactNode;
  readonly label: string;
  readonly end?: ReactNode;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-14 w-full items-center gap-3 px-4 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover",
        ROW_MARKED,
      )}
    >
      <span className="grid w-6 flex-none place-items-center">{lead}</span>
      <span className="min-w-0 flex-1 truncate text-body font-medium sm:text-ui">{label}</span>
      {end ? <span className="flex-none text-body text-ink-2 sm:text-ui">{end}</span> : null}
      <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
    </button>
  );
}
