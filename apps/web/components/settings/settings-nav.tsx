"use client";

import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { Auni } from "@/components/brand/auni";
import { OwnerInitial } from "@/components/brand/owner-initial";
import { depositAddresses } from "@/components/money/portal/deposit-addresses";
import { hasMark } from "@/components/integrations/integration-mark";
import { Group } from "@/components/page/page";
import { useMe } from "@/components/personalization/use-me";
import { shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { UNNAMED_OWNER } from "@/lib/account-display";
import type { SettingsSection } from "@/lib/app-links";
import { useBrains } from "@/lib/data/brains";
import { depositNetworks } from "@/lib/data/portfolio";
import { useDiagnostics } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { healthOf } from "./health";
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
 * The owner, as the sheet's header (their initial and name, a little taller than a row and close
 * over the rest), then the panes, each a row with how its part stands at its end, all in one ink
 * at 60%: the AI Auni thinks with (its logo leads the row), the wallet's address in its short
 * form, the computer Auni runs on, and how many things Health has for the owner to review (Auni
 * asking leads that row, where a heart rests otherwise: its face says it's urgent, so the words
 * stay quiet).
 */
function Panes({ onPick }: { readonly onPick: (pane: SettingsSection) => void }) {
  const me = useMe();
  const brains = useBrains();
  const diagnostics = useDiagnostics(true);
  const ready = (brains.data?.rows ?? []).filter(
    ({ row, task }) => !task && (row.state === "ready" || row.state === "resting"),
  );
  const [address] = depositAddresses(depositNetworks(me.wallets));
  const { needs } = healthOf(diagnostics.data?.findings ?? []);
  // For developers opens from Health, not from here.
  const [you, ...rest] = SETTINGS_PANES.filter(({ parent }) => !parent);
  const [thinker] = ready;

  const leads: Partial<Record<SettingsSection, ReactNode>> = {
    ai: thinker && hasMark(thinker.row.id) ? <AppMark id={thinker.row.id} size={24} /> : undefined,
    health: needs.length > 0 ? <Auni state="needs-you" size={20} /> : undefined,
  };
  const ends: Partial<Record<SettingsSection, ReactNode>> = {
    ai:
      ready.length > 0 ? (
        <span className="text-ink-2">{ready.map(({ row }) => row.name).join(", ")}</span>
      ) : brains.data ? (
        <span className="text-ink-2">Not set up</span>
      ) : null,
    wallet: address ? (
      <span className="font-mono text-ink-2">{shortAddress(address.address)}</span>
    ) : null,
    devices: <span className="text-ink-2">{me.reach.machine}</span>,
    health: needs.length > 0 ? <span className="text-ink-2">{needs.length} to review</span> : null,
  };

  return (
    <div className="flex flex-col gap-3">
      <Group>
        <PaneRow
          onClick={() => onPick(you!.id)}
          lead={<OwnerInitial name={me.name} size="lg" />}
          label={me.name ?? UNNAMED_OWNER}
          described={you!.label}
          tall
        />
      </Group>
      <Group>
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
    </div>
  );
}

function PaneRow({
  lead,
  label,
  described,
  end,
  tall = false,
  onClick,
}: {
  readonly lead: ReactNode;
  readonly label: string;
  /** What a screen reader hears it is, where the words shown don't say. */
  readonly described?: string;
  readonly end?: ReactNode;
  /** The owner's own row: a little taller, its initial larger, the sheet's header. */
  readonly tall?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3.5 px-4 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover",
        tall ? "h-18 gap-2.5 ps-3" : "h-14",
      )}
    >
      <span className={cn("grid flex-none place-items-center", tall ? "w-10" : "w-8")}>{lead}</span>
      <span className="min-w-0 flex-1 truncate text-body font-medium sm:text-ui">
        {described ? <span className="sr-only">{described}: </span> : null}
        {label}
      </span>
      {end ? <span className="flex flex-none items-center text-body sm:text-ui">{end}</span> : null}
      <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
    </button>
  );
}
