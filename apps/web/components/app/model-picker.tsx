// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ProviderModelPicker.tsx, ModelPickerSidebar.tsx, ModelPickerContent.tsx, ModelListRow.tsx and
// ComposerModelEffort.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import type { BrainModelWire, BrainRowWire, ModelSelectionWire } from "@auni/shared";
import { Check, Plus, Search, Star } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { ComposerControl } from "@/components/app/composer-control";
import { ComposerPopoverContent, isComposerShortcut } from "@/components/app/composer-popover";
import { AppMark } from "@/components/apps/app-mark";
import { useMe } from "@/components/personalization/use-me";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useBrains } from "@/lib/data/brains";
import { cn } from "@/lib/utils";

const EFFORT_LABELS: Readonly<Record<string, string>> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra High",
  max: "Max",
};

export function effortLabel(effort: string): string {
  return EFFORT_LABELS[effort] ?? effort.charAt(0).toUpperCase() + effort.slice(1);
}

type UsableBrain = Extract<BrainRowWire, { readonly state: "ready" | "resting" }>;

function isUsable(row: BrainRowWire): row is UsableBrain {
  return row.state === "ready" || row.state === "resting";
}

/**
 * A model's name beside its brain's mark, as T3 shortens it: "Claude Opus 5.5" from Claude Code
 * reads "Opus 5.5", the mark already saying whose it is. A name that doesn't start with the
 * brain's own first word keeps it whole ("GPT-5.5" from Codex).
 */
export function shortModelName(model: string, brain: string): string {
  const family = brain.split(/\s+/u)[0] ?? "";
  const rest = model.slice(family.length).trim();
  return family && model.toLowerCase().startsWith(`${family.toLowerCase()} `) && rest
    ? rest
    : model;
}

function defaultModelFor(brain: UsableBrain): BrainModelWire | undefined {
  return brain.models.find((model) => model.isDefault) ?? brain.models[0];
}

/** The brain, model and effort a selection comes to, against the brains there are now. */
export function resolveSelection(
  brains: readonly UsableBrain[],
  picked: ModelSelectionWire | null | undefined,
  fallback: ModelSelectionWire | null | undefined,
): {
  readonly brain: UsableBrain;
  readonly model: BrainModelWire;
  readonly effort: string | undefined;
} | null {
  if (brains.length === 0) return null;
  const preferred = picked ?? fallback ?? null;
  const brain =
    (preferred ? brains.find((entry) => entry.id === preferred.brain) : undefined) ??
    brains.find((entry) => entry.state === "ready") ??
    brains[0]!;
  const model =
    (preferred?.brain === brain.id && preferred.model
      ? brain.models.find((entry) => entry.id === preferred.model)
      : undefined) ?? defaultModelFor(brain);
  if (!model) return null;
  const effort =
    preferred?.brain === brain.id && preferred.effort && model.efforts.includes(preferred.effort)
      ? preferred.effort
      : (model.defaultEffort ?? model.efforts[0]);
  return { brain, model, effort };
}

/** A model the list shows, with the brain it runs on. */
interface Entry {
  readonly brain: UsableBrain;
  readonly model: BrainModelWire;
  readonly key: string;
}

const entryKey = (brain: string, model: string) => `${brain}:${model}`;

/**
 * The models the list shows: those matching a search, across every brain; the starred ones; or
 * one brain's.
 */
export function shownModels(
  brains: readonly UsableBrain[],
  view: string,
  query: string,
  favourites: readonly string[],
): Entry[] {
  const all = brains.flatMap((brain) =>
    brain.models.map((model) => ({ brain, model, key: entryKey(brain.id, model.id) })),
  );
  const words = query.trim().toLowerCase();
  if (words)
    return all.filter(({ brain, model }) =>
      `${model.name} ${brain.name}`.toLowerCase().includes(words),
    );
  if (view === FAVOURITES) return all.filter(({ key }) => favourites.includes(key));
  return all.filter(({ brain }) => brain.id === view);
}

const FAVOURITES = "favourites";
const FAVOURITES_STORE = "auni:model-favourites";

/** The starred models on this device: a convenience of this browser's, read safely. */
function readFavourites(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(FAVOURITES_STORE) ?? "[]");
    return Array.isArray(stored) ? stored.filter((key) => typeof key === "string") : [];
  } catch {
    return [];
  }
}

function writeFavourites(keys: readonly string[]): void {
  try {
    window.localStorage.setItem(FAVOURITES_STORE, JSON.stringify(keys));
  } catch {
    // Storage blocked: the stars last as long as the page.
  }
}

/**
 * Which AI answers and how hard it thinks, as T3's model picker: the chip shows the AI's mark,
 * the model and the effort; it opens over the box onto a rail of the owner's AIs (their starred
 * models first), a searchable list of models, and an Effort column. Switching saves to this chat,
 * or on a new take to the owner's default.
 */
export function ModelPicker({
  value,
  onChange,
  disabled = false,
  shortcut = false,
}: {
  readonly value: ModelSelectionWire | null | undefined;
  readonly onChange: (next: ModelSelectionWire) => void;
  readonly disabled?: boolean;
  /** Opens with Ctrl+Shift+M (Cmd on a Mac). */
  readonly shortcut?: boolean;
}) {
  const me = useMe();
  const brainsQuery = useBrains();
  const [open, setOpen] = useState(false);

  const usable = useMemo(
    () => (brainsQuery.data?.rows ?? []).map(({ row }) => row).filter(isUsable),
    [brainsQuery.data],
  );
  const canConnect = (brainsQuery.data?.rows.length ?? 0) > usable.length;
  const active = useMemo(
    () => resolveSelection(usable, value, me.defaultModelSelection),
    [me.defaultModelSelection, usable, value],
  );

  useEffect(() => {
    if (!shortcut || disabled || !active) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!isComposerShortcut(event, "m")) return;
      event.preventDefault();
      setOpen((was) => !was);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, disabled, shortcut]);

  if (!active) return null;

  const name = shortModelName(active.model.name, active.brain.name);
  const effort = active.effort && active.model.efforts.length > 1 ? active.effort : undefined;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Popover.Trigger asChild>
            <ComposerControl
              disabled={disabled}
              aria-haspopup="dialog"
              aria-label={`${active.brain.name}, ${active.model.name}${effort ? `, ${effortLabel(effort)} effort` : ""}. Change the AI.`}
              className="group max-w-48 sm:max-w-56"
            >
              <AppMark id={active.brain.id} name={active.brain.name} size={16} />
              <span className="truncate">{name}</span>
              {effort ? (
                <span className="-ms-0.5 flex-none text-muted-foreground transition-colors duration-150 group-hover:text-foreground group-data-[state=open]:text-foreground">
                  {effortLabel(effort)}
                </span>
              ) : null}
            </ComposerControl>
          </Popover.Trigger>
        </TooltipTrigger>
        <TooltipContent side="top">
          {active.brain.name}, {name}
        </TooltipContent>
      </Tooltip>
      <ComposerPopoverContent
        ease
        aria-label="Choose the AI"
        className="w-[calc(100vw-1.5rem)] bg-popover/90 sm:w-[552px]"
      >
        <PickerBody
          brains={usable}
          active={active}
          canConnect={canConnect}
          onClose={() => setOpen(false)}
          onChange={onChange}
        />
      </ComposerPopoverContent>
    </Popover.Root>
  );
}

function PickerBody({
  brains,
  active,
  canConnect,
  onClose,
  onChange,
}: {
  readonly brains: readonly UsableBrain[];
  readonly active: NonNullable<ReturnType<typeof resolveSelection>>;
  readonly canConnect: boolean;
  readonly onClose: () => void;
  readonly onChange: (next: ModelSelectionWire) => void;
}) {
  const { openSettings } = useAppDialogs();
  const [view, setView] = useState(active.brain.id);
  const [query, setQuery] = useState("");
  const [favourites, setFavourites] = useState(readFavourites);
  // The row the keys are on: none until an arrow or a search lights one.
  const [highlight, setHighlight] = useState<number | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const effortColumn = useRef<HTMLDivElement>(null);
  const rows = shownModels(brains, view, query, favourites);
  const lit = highlight === null ? null : Math.min(highlight, Math.max(rows.length - 1, 0));
  const picked = rows.findIndex(
    ({ brain, model }) => brain.id === active.brain.id && model.id === active.model.id,
  );
  const efforts = active.model.efforts;

  // The search takes the keys at once, except on touch, where the keyboard would cover the list.
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) search.current?.focus();
  }, []);

  const pickModel = ({ brain, model }: Entry) => {
    const effort =
      active.effort && model.efforts.includes(active.effort)
        ? active.effort
        : (model.defaultEffort ?? model.efforts[0]);
    onChange({ brain: brain.id, model: model.id, ...(effort ? { effort } : {}) });
    setQuery("");
    setView(brain.id);
  };

  const pickEffort = (effort: string) => {
    onChange({ brain: active.brain.id, model: active.model.id, effort });
    onClose();
  };

  const star = (key: string) => {
    const next = favourites.includes(key)
      ? favourites.filter((one) => one !== key)
      : [...favourites, key];
    setFavourites(next);
    writeFavourites(next);
  };

  // In the search: ↑/↓ light a model, Enter takes it, → goes over to Effort.
  const onSearchKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      // The first press lights the picked model, or the first.
      const from = lit ?? (picked >= 0 ? picked - step : -step);
      setHighlight(Math.max(0, Math.min(rows.length - 1, from + step)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const entry = lit === null ? undefined : rows[lit];
      if (entry) pickModel(entry);
    } else if (event.key === "ArrowRight" && event.currentTarget.selectionStart === query.length) {
      const target =
        effortColumn.current?.querySelector<HTMLElement>('[aria-checked="true"]') ??
        effortColumn.current?.querySelector<HTMLElement>('[role="menuitemradio"]');
      if (!target) return;
      event.preventDefault();
      target.focus();
    }
  };

  // In Effort: ↑/↓ move, ← goes back to the search.
  const onEffortKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      search.current?.focus();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && at >= 0) {
      event.preventDefault();
      items[
        Math.max(0, Math.min(items.length - 1, at + (event.key === "ArrowDown" ? 1 : -1)))
      ]?.focus();
    }
  };

  const viewing = query.trim() ? null : view;

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] grid-rows-[218px_auto] sm:flex sm:h-[300px]">
        {/* The rail: the starred models, then each AI. */}
        <div
          role="tablist"
          aria-label="Your AI"
          aria-orientation="vertical"
          className="flex w-11 flex-none flex-col items-center gap-1 bg-muted/30 p-1"
        >
          <RailButton
            label="Starred"
            current={viewing === FAVOURITES}
            onPick={() => {
              setQuery("");
              setView(FAVOURITES);
            }}
          >
            <Star aria-hidden className="size-5 fill-current text-foreground" />
          </RailButton>
          <span aria-hidden className="my-0.5 h-px w-7 bg-border/70" />
          {brains.map((brain) => (
            <RailButton
              key={brain.id}
              label={brain.state === "resting" ? `${brain.name}, limit reached` : brain.name}
              current={viewing === brain.id}
              dim={brain.state === "resting"}
              onPick={() => {
                setQuery("");
                setView(brain.id);
              }}
            >
              <AppMark id={brain.id} name={brain.name} size={20} />
            </RailButton>
          ))}
        </div>

        {/* The models, with T3's search over them. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-border/70 bg-muted/40 sm:max-w-[360px]">
          <label className="mx-3 mt-2.5 flex h-[33px] flex-none cursor-text items-center gap-2 border-b border-border/70 px-0.5 pb-1.5 text-icon-muted focus-within:border-ring">
            <Search aria-hidden className="size-4 flex-none" />
            <input
              ref={search}
              value={query}
              placeholder="Search"
              aria-label="Search models"
              aria-controls="auni-model-list"
              aria-activedescendant={lit !== null && rows[lit] ? `auni-model-${lit}` : undefined}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setQuery(event.target.value);
                // A search lights its first match, for Enter to take.
                setHighlight(event.target.value.trim() ? 0 : null);
              }}
              onKeyDown={onSearchKey}
              className="min-w-0 flex-1 bg-transparent text-touch text-foreground outline-none placeholder:text-muted-foreground sm:text-ui"
            />
          </label>
          <div
            id="auni-model-list"
            role="listbox"
            aria-label="Models"
            className="min-h-0 flex-1 overflow-y-auto px-2 pt-2.5 pb-2"
          >
            {rows.length === 0 ? (
              <p className="px-2 py-4 text-caption text-muted-foreground">
                {query.trim() ? "No models match." : "Star a model to keep it here."}
              </p>
            ) : (
              rows.map((entry, index) => {
                const on = entry.brain.id === active.brain.id && entry.model.id === active.model.id;
                const starred = favourites.includes(entry.key);
                return (
                  <div
                    key={entry.key}
                    id={`auni-model-${index}`}
                    role="option"
                    aria-selected={on}
                    data-highlighted={index === lit ? "" : undefined}
                    onClick={() => pickModel(entry)}
                    onPointerMove={() => setHighlight(index)}
                    className={cn(
                      "group/model flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-item px-2 py-1 text-touch text-foreground hover:bg-foreground/[0.09] data-[highlighted]:bg-foreground/[0.09] sm:min-h-7 sm:text-ui",
                      on && "bg-foreground/[0.07]",
                    )}
                  >
                    <AppMark id={entry.brain.id} name={entry.brain.name} size={16} />
                    <span className="min-w-0 truncate leading-snug">
                      {entry.model.name}
                      <span className="sr-only">, {entry.brain.name}</span>
                    </span>
                    {on ? (
                      <Check aria-hidden className="size-3.5 flex-none text-muted-foreground" />
                    ) : null}
                    {entry.brain.state === "resting" ? (
                      <Badge tone="neutral" size="sm" className="flex-none">
                        Limit reached
                      </Badge>
                    ) : null}
                    <button
                      type="button"
                      aria-pressed={starred}
                      aria-label={starred ? "Unstar" : "Star"}
                      onClick={(event) => {
                        event.stopPropagation();
                        star(entry.key);
                      }}
                      className={cn(
                        "ms-auto -me-1 grid size-6 flex-none place-items-center rounded-compact text-muted-foreground opacity-0 transition-opacity duration-150 focus-ring-inset group-hover/model:opacity-100 group-data-[highlighted]/model:opacity-100 hover:bg-foreground/[0.08] hover:text-foreground focus-visible:opacity-100 pointer-coarse:opacity-100",
                        (starred || on) && "opacity-100",
                      )}
                    >
                      <Star
                        aria-hidden
                        className={cn("size-3.5", starred && "fill-current text-foreground")}
                      />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* How hard the picked model thinks. */}
        {efforts.length > 1 ? (
          <div
            ref={effortColumn}
            role="menu"
            aria-label="Effort"
            onKeyDown={onEffortKey}
            className="col-span-2 flex min-h-0 flex-none flex-col border-t border-border/70 bg-muted/40 sm:w-48 sm:border-t-0 sm:border-l"
          >
            <p className="mx-3 mt-2.5 flex h-[33px] flex-none items-center border-b border-border/70 pb-1.5 text-touch text-muted-foreground sm:text-ui">
              Effort
            </p>
            <div className="flex flex-col px-2 pt-1.5 pb-2 sm:pt-2.5">
              {efforts.map((effort) => {
                const on = effort === active.effort;
                return (
                  <button
                    key={effort}
                    type="button"
                    role="menuitemradio"
                    aria-checked={on}
                    onClick={() => pickEffort(effort)}
                    className="flex h-[34px] w-full items-center gap-2 rounded-item px-2 text-left text-touch text-foreground hover:bg-foreground/[0.09] focus-ring-inset sm:h-8 sm:text-ui"
                  >
                    {effortLabel(effort)}
                    {on ? (
                      <Check aria-hidden className="ms-auto size-3.5 text-muted-foreground" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* T3's footer, while there's another AI to connect: what a chat may spend is its own
          chip, beside this one. */}
      {canConnect ? (
        <div className="flex items-center border-t border-border/70 bg-muted/40 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              openSettings("brains");
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-control bg-input/40 px-2.5 text-caption font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-ring-control"
          >
            <Plus aria-hidden className="size-3.5" />
            Connect AI
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** One square on the rail; the one being shown carries T3's blue bar at its edge. */
function RailButton({
  label,
  current,
  dim = false,
  onPick,
  children,
}: {
  readonly label: string;
  readonly current: boolean;
  readonly dim?: boolean;
  readonly onPick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          role="tab"
          aria-selected={current}
          aria-label={label}
          onClick={onPick}
          className={cn(
            "relative grid size-9 flex-none place-items-center rounded-compact hover:bg-foreground/10 focus-ring-inset",
            dim && "opacity-50",
            current &&
              "after:absolute after:top-2 after:-right-0.5 after:h-5 after:w-[3px] after:rounded-full after:bg-primary",
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}
