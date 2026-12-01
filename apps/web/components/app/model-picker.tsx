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
 * Which AI answers and how hard it thinks. The chip, by Send, is the AI's mark and the model in
 * quiet ink. Its sheet (where `box` says, tucked to the chip's end) is the models, the picked one
 * ticked in Auni's cobalt and a search only once there are many, then Effort as a slider, filled
 * in ink to the level picked, the level named over its end.
 *
 *   * Opus                      v     <- picked
 *   * Sonnet
 *   Effort                   High
 *   ====.====(o)--.---.--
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
  const me = useMe();
  const brainsQuery = useBrains();
  const [open, setOpen] = useState(false);
  const chip = useRef<HTMLButtonElement>(null);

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
              <span className="truncate">{name}</span>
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
        className="rounded-stage p-2 sm:w-72"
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

  const pickEffort = (effort: string) => {
    onChange({ brain: active.brain.id, model: active.model.id, effort });
    onClose();
  };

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
                    {shortModelName(entry.model.name, entry.brain.name)}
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
 * How hard the model thinks, as a slider rather than a list of words: a small stop for each
 * level along one track, filled in ink to the level picked, where a white knob sits. Each level
 * is an equal stretch of the track to tap; the level's one word stands over the track's end, and
 * names each as it is pointed at.
 */
function EffortScale({
  efforts,
  value,
  onPick,
}: {
  readonly efforts: readonly string[];
  readonly value: string | undefined;
  readonly onPick: (effort: string) => void;
}) {
  const [pointed, setPointed] = useState<number | null>(null);
  const named = useId();
  const at = Math.max(0, value ? efforts.indexOf(value) : 0);
  const stops = efforts.length;
  // The track runs between the first level's centre and the last's.
  const inset = `${50 / stops}%`;
  const filled = `${(at / (stops - 1)) * (100 - 100 / stops)}%`;
  return (
    <div className="flex flex-col gap-1 px-2.5 pt-3 pb-1">
      <p className="flex items-baseline justify-between text-caption font-medium">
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
        onKeyDown={moveAlong("ArrowLeft", "ArrowRight")}
        onPointerLeave={() => setPointed(null)}
        className="relative -mx-2.5 flex"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-hairline"
          style={{ left: inset, right: inset }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink transition-[width] duration-200 ease-standard"
          style={{ left: inset, width: filled }}
        />
        {efforts.map((effort, index) => (
          <button
            key={effort}
            type="button"
            role="radio"
            aria-checked={index === at}
            aria-label={effortLabel(effort)}
            tabIndex={index === at ? 0 : -1}
            onPointerEnter={() => setPointed(index)}
            onClick={() => onPick(effort)}
            className="group/stop auni-touch-target relative flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full focus-ring-inset"
          >
            {index === at ? (
              <span aria-hidden className="size-5 rounded-full bg-raised shadow-knob" />
            ) : (
              // Each level a small stop on the track: paper on the ink it has passed.
              <span
                aria-hidden
                className={cn(
                  "size-1 rounded-full transition-transform duration-150 ease-standard group-hover/stop:scale-150",
                  index < at ? "bg-paper" : "bg-ink-3",
                )}
              />
            )}
          </button>
        ))}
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
