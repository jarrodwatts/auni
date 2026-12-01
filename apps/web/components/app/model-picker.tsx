"use client";

import type { BrainModelWire, BrainRowWire, ModelSelectionWire } from "@auni/shared";
import { Check, ChevronDown, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { ComposerControl } from "@/components/app/composer-control";
import {
  BoxAnchor,
  ComposerPopoverContent,
  isComposerShortcut,
  type BoxSheet,
} from "@/components/app/composer-popover";
import { AppMark } from "@/components/apps/app-mark";
import { hasMark } from "@/components/integrations/integration-mark";
import { useMe } from "@/components/personalization/use-me";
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
 * A model's name beside its brain's mark: "Claude Opus 5.5" from Claude Code reads "Opus 5.5",
 * the mark already saying whose it is. A name that doesn't start with the brain's own first word
 * keeps it whole ("GPT-5.5" from Codex).
 */
export function shortModelName(model: string, brain: string): string {
  const family = brain.split(/\s+/u)[0] ?? "";
  const rest = model.slice(family.length).trim();
  return family && model.toLowerCase().startsWith(`${family.toLowerCase()} `) && rest
    ? rest
    : model;
}

/**
 * The models' names as the sheet lists them: each as `shortModelName` says it, less a first word
 * every one of them shares ("Claude Opus", "Claude Sonnet" read "Opus", "Sonnet"), which the
 * chip the sheet opened from already says.
 */
export function listedModelNames(models: readonly string[], brain: string): string[] {
  const names = models.map((model) => shortModelName(model, brain));
  const family = names[0]?.split(" ")[0] ?? "";
  const shared =
    names.length > 1 &&
    names.every((name) => name.startsWith(`${family} `) && name.length > family.length + 1);
  return shared ? names.map((name) => name.slice(family.length + 1)) : names;
}

/**
 * The one name a model goes by everywhere (the composer's chip, its list, a chat's details,
 * Settings' AI), as `listedModelNames` says it: "Opus", never "Claude Opus" in one place and
 * "Opus" in another; the AI's own mark beside it says whose.
 */
export function modelName(
  brain: Pick<UsableBrain, "name" | "models">,
  model: BrainModelWire,
): string {
  const names = listedModelNames(
    brain.models.map(({ name }) => name),
    brain.name,
  );
  return names[brain.models.indexOf(model)] ?? model.name;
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

/** Past this many models in all, the list has a search over it. */
const SEARCH_FROM = 9;

/** The models the list shows: every brain's, or those a search matches by model or brain. */
export function shownModels(brains: readonly UsableBrain[], query: string): Entry[] {
  const all = brains.flatMap((brain) =>
    brain.models.map((model) => ({ brain, model, key: `${brain.id}:${model.id}` })),
  );
  const words = query.trim().toLowerCase();
  if (!words) return all;
  return all.filter(({ brain, model }) =>
    `${model.name} ${brain.name}`.toLowerCase().includes(words),
  );
}

/**
 * The AI a selection comes to, against the brains there are now, and what the owner may change
 * it to: null until one can answer.
 */
function useModelChoice(value: ModelSelectionWire | null | undefined) {
  const me = useMe();
  const brainsQuery = useBrains();
  const usable = useMemo(
    () => (brainsQuery.data?.rows ?? []).map(({ row }) => row).filter(isUsable),
    [brainsQuery.data],
  );
  const canConnect = (brainsQuery.data?.rows.length ?? 0) > usable.length;
  const active = useMemo(
    () => resolveSelection(usable, value, me.defaultModelSelection),
    [me.defaultModelSelection, usable, value],
  );
  return active ? { usable, canConnect, active } : null;
}

/**
 * Which AI answers and how hard it thinks, in a new take's box. The chip, by Send, is the AI's
 * mark and the model's one name (modelName) in quiet ink. Its sheet (where `box` says, hung from
 * the box's end) is the models, the picked one ticked in Auni's cobalt and a search only once
 * there are many, then Effort (EffortScale).
 *
 *   * Opus                      v     <- picked
 *   * Sonnet
 *   Effort  High
 *   .----.----(o)----.----.
 */
export function ModelPicker({
  value,
  onChange,
  disabled = false,
  shortcut = false,
  box = "over",
}: {
  readonly value: ModelSelectionWire | null | undefined;
  readonly onChange: (next: ModelSelectionWire) => void;
  readonly disabled?: boolean;
  /** Opens with Ctrl+Shift+M (Cmd on a Mac). */
  readonly shortcut?: boolean;
  readonly box?: BoxSheet;
}) {
  const choice = useModelChoice(value);
  const [open, setOpen] = useState(false);
  const chip = useRef<HTMLButtonElement>(null);
  const ready = choice !== null;

  useEffect(() => {
    if (!shortcut || disabled || !ready) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!isComposerShortcut(event, "m")) return;
      event.preventDefault();
      setOpen((was) => !was);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, disabled, shortcut]);

  if (!choice) return null;
  const { active } = choice;
  const effort = active.effort && active.model.efforts.length > 1 ? active.effort : undefined;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <BoxAnchor chip={chip} />
      <Tooltip>
        <TooltipTrigger asChild>
          <Popover.Trigger asChild ref={chip}>
            <ComposerControl
              disabled={disabled}
              aria-haspopup="dialog"
              aria-label={`${active.brain.name}, ${active.model.name}${effort ? `, ${effortLabel(effort)} effort` : ""}. Change the AI.`}
              // The AI stands by Send, apart from what the take may spend.
              className="ms-auto max-w-48 sm:max-w-56"
            >
              {hasMark(active.brain.id) ? <AppMark id={active.brain.id} size={16} /> : null}
              <span className="truncate">{modelName(active.brain, active.model)}</span>
              {/* Says the name opens a choice, not a label. */}
              <ChevronDown aria-hidden className="-ms-0.5 size-3.5 text-ink-3" />
            </ComposerControl>
          </Popover.Trigger>
        </TooltipTrigger>
        <TooltipContent side="top">
          {active.brain.name}
          {effort ? `, ${effortLabel(effort)} effort` : ""}
        </TooltipContent>
      </Tooltip>
      <ComposerPopoverContent
        box={box}
        ease
        aria-label="Choose the AI"
        // With a search, it takes the keys at once (not on touch, where the keyboard would cover
        // the list); else the sheet itself, and Tab or ↓ reaches the rows.
        onOpenAutoFocus={(event) => {
          const search = (event.currentTarget as HTMLElement | null)?.querySelector("input");
          if (!search || matchMedia("(pointer: coarse)").matches) return;
          event.preventDefault();
          search.focus();
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" || event.target !== event.currentTarget) return;
          event.preventDefault();
          event.currentTarget.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
        }}
        align="end"
        className="w-(--radix-popover-trigger-width) rounded-stage p-2 sm:w-72"
      >
        <PickerBody
          brains={choice.usable}
          active={active}
          canConnect={choice.canConnect}
          onClose={() => setOpen(false)}
          onChange={onChange}
        />
      </ComposerPopoverContent>
    </Popover.Root>
  );
}

/** The name of the model a selection comes to (modelName), or null until one can answer. */
export function useModelName(value: ModelSelectionWire | null | undefined): string | null {
  const choice = useModelChoice(value);
  return choice ? modelName(choice.active.brain, choice.active.model) : null;
}

/**
 * The same choices as the box's sheet, drawn in place where they are opened (a chat's details
 * fold them under its AI row): the models, then Effort.
 */
export function ModelChoices({
  value,
  onChange,
}: {
  readonly value: ModelSelectionWire | null | undefined;
  readonly onChange: (next: ModelSelectionWire) => void;
}) {
  const choice = useModelChoice(value);
  if (!choice) return null;
  return (
    <PickerBody
      brains={choice.usable}
      active={choice.active}
      canConnect={choice.canConnect}
      onClose={() => undefined}
      onChange={onChange}
    />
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
  const [query, setQuery] = useState("");
  const searchable = brains.reduce((sum, brain) => sum + brain.models.length, 0) >= SEARCH_FROM;
  const rows = shownModels(brains, searchable ? query : "");
  const efforts = active.model.efforts;
  // A heading for each AI only when there are two: one's own mark and models say whose they are.
  const headed = brains.length > 1;

  const pickModel = ({ brain, model }: Entry) => {
    const effort =
      active.effort && model.efforts.includes(active.effort)
        ? active.effort
        : (model.defaultEffort ?? model.efforts[0]);
    onChange({ brain: brain.id, model: model.id, ...(effort ? { effort } : {}) });
    setQuery("");
  };

  // The sheet stays open, as for a model: the meter steps by keys, each step a pick.
  const pickEffort = (effort: string) =>
    onChange({ brain: active.brain.id, model: active.model.id, effort });

  const picked = rows.findIndex(
    ({ brain, model }) => brain.id === active.brain.id && model.id === active.model.id,
  );
  // The row Tab lands on: the picked model, or the first.
  const home = picked >= 0 ? picked : 0;

  return (
    <div className="flex flex-col">
      {searchable ? (
        <input
          value={query}
          placeholder="Search"
          aria-label="Search models"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown") return;
            event.preventDefault();
            event.currentTarget.parentElement
              ?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
              ?.focus();
          }}
          className="mb-1 h-10 w-full rounded-inner bg-wash px-3 text-body text-ink outline-none placeholder:text-ink-2 sm:h-9 sm:text-ui"
        />
      ) : null}
      <div role="radiogroup" aria-label="Models" onKeyDown={moveAlong("ArrowUp", "ArrowDown")}>
        {rows.length === 0 ? (
          <p className="px-2.5 py-2 text-ui text-ink-2">No models match</p>
        ) : (
          rows.map((entry, index) => {
            const on = entry.brain.id === active.brain.id && entry.model.id === active.model.id;
            const resting = entry.brain.state === "resting";
            const first = index === 0 || rows[index - 1]!.brain.id !== entry.brain.id;
            return (
              <Fragment key={entry.key}>
                {headed && first ? (
                  <p className="px-2.5 pt-2 pb-1 text-caption font-medium text-ink-2">
                    {entry.brain.name}
                  </p>
                ) : null}
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={index === home ? 0 : -1}
                  onClick={() => pickModel(entry)}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-inner px-2.5 text-left text-body text-ink transition-colors duration-150 ease-standard hover:bg-hover focus-ring-inset sm:min-h-9 sm:text-ui"
                >
                  {hasMark(entry.brain.id) ? <AppMark id={entry.brain.id} size={16} /> : null}
                  <span className={cn("min-w-0 truncate", resting && "text-ink-2")}>
                    {modelName(entry.brain, entry.model)}
                    {headed ? null : <span className="sr-only">, {entry.brain.name}</span>}
                  </span>
                  {resting ? (
                    <span className="ms-auto flex-none text-caption text-ink-2">Limit reached</span>
                  ) : null}
                  {on ? (
                    <Check
                      aria-hidden
                      className={cn("size-4 flex-none text-auni", !resting && "ms-auto")}
                    />
                  ) : null}
                </button>
              </Fragment>
            );
          })
        )}
      </div>

      {efforts.length > 1 ? (
        <EffortScale efforts={efforts} value={active.effort} onPick={pickEffort} />
      ) : null}

      {canConnect ? (
        <>
          <div aria-hidden className="mx-2.5 my-1.5 h-px bg-hairline" />
          <button
            type="button"
            onClick={() => {
              onClose();
              openSettings("brains");
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-inner px-2.5 text-body text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink focus-ring-inset sm:min-h-9 sm:text-ui [&_svg]:size-4"
          >
            <Plus aria-hidden />
            Connect an AI
          </button>
        </>
      ) : null}
    </div>
  );
}

/**
 * How hard the model thinks, as Auni's own five-stop control: a hairline track with a tick at
 * each level and an ink knob on the level it is on, whose name stands beside "Effort". Nothing
 * fills the track: it is a place on a scale, not a meter of progress. A tap on a stop, or a drag
 * along the track, picks a level (pointing at one names it first); the arrow keys step it, each
 * step a pick. The sheet stays open, as it does for a model.
 *
 *   Effort  High
 *   .-----.----(o)----.-----.
 */
export function EffortScale({
  efforts,
  value,
  onPick,
}: {
  readonly efforts: readonly string[];
  readonly value: string | undefined;
  readonly onPick: (effort: string) => void;
}) {
  const at = Math.max(0, value ? efforts.indexOf(value) : 0);
  // The stop a mouse points at, named before it is picked.
  const [pointed, setPointed] = useState<number | null>(null);
  // The stop a drag last picked, so a drag picks each stop it crosses once.
  const dragged = useRef<number | null>(null);
  const named = useId();
  const stops = efforts.length;
  const pick = (index: number) => {
    if (index !== at) onPick(efforts[index]!);
  };
  // The stop nearest the pointer along the track.
  const under = (event: ReactPointerEvent<HTMLElement>) => {
    const track = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - track.left) / track.width;
    return Math.max(0, Math.min(stops - 1, Math.round(share * (stops - 1))));
  };
  const onKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const last = stops - 1;
    const to = {
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const index = Math.max(0, Math.min(last, to));
    pick(index);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[index]?.focus();
  };
  // Where a stop's tick (and the knob on it) stands along the track: the first and last on its
  // ends, which lie half a knob in from the column's edges, so the knob at either end lines up
  // with the words over it.
  const along = (index: number) => `${(index / (stops - 1)) * 100}%`;
  return (
    // Last in the sheet, its stops' own room stands in for part of the sheet's padding under
    // them, so the space under the track is the space over the first model's words (whose rows
    // are taller on a phone).
    <div className="flex flex-col px-2.5 pt-3 last:-mb-0.5 sm:last:-mb-1">
      <p className="flex items-baseline gap-1.5 text-caption font-medium">
        <span id={named} className="text-ink-2">
          Effort
        </span>
        <span aria-hidden className="text-ink">
          {effortLabel(efforts[pointed ?? at]!)}
        </span>
      </p>
      <div
        role="radiogroup"
        aria-labelledby={named}
        onKeyDown={onKey}
        // A press picks the stop under it and holds the pointer, so a drag picks along the
        // track; the click it ends in comes to the track, not a stop (only keys click a stop).
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragged.current = under(event);
          pick(dragged.current);
        }}
        onPointerMove={(event) => {
          const index = under(event);
          if (dragged.current === null) {
            if (event.pointerType === "mouse") setPointed(index);
          } else if (index !== dragged.current) {
            dragged.current = index;
            pick(index);
          }
        }}
        onPointerUp={() => (dragged.current = null)}
        onPointerCancel={() => (dragged.current = null)}
        onPointerLeave={() => setPointed(null)}
        className="relative mx-2 h-10 touch-none"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink/10"
        />
        {efforts.map((effort, index) => (
          <button
            key={effort}
            type="button"
            role="radio"
            aria-checked={index === at}
            aria-label={effortLabel(effort)}
            tabIndex={index === at ? 0 : -1}
            // A key's click (Enter, Space) has no pointer under it; a press is the track's.
            onClick={(event) => {
              if (event.detail === 0) pick(index);
            }}
            className="auni-touch-target absolute top-0 grid size-10 -translate-x-1/2 cursor-pointer place-items-center rounded-full focus-ring-inset"
            style={{ left: along(index) }}
          >
            <span
              className={cn(
                "size-1.5 rounded-full transition-[background-color,scale] duration-150 ease-standard",
                index === pointed && index !== at ? "scale-150 bg-ink-2" : "bg-ink/25",
              )}
            />
          </button>
        ))}
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink transition-[left] duration-200 ease-standard motion-reduce:transition-none"
          style={{ left: along(at) }}
        />
      </div>
    </div>
  );
}

/** Arrow keys step the focus along a group's radios, without picking (Enter or Space picks). */
function moveAlong(back: string, on: string) {
  return (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== back && event.key !== on) return;
    const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const now = radios.indexOf(document.activeElement as HTMLElement);
    if (now < 0) return;
    event.preventDefault();
    radios[Math.max(0, Math.min(radios.length - 1, now + (event.key === on ? 1 : -1)))]?.focus();
  };
}
