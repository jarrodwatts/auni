"use client";

import type { BrainRowWire } from "@auni/shared";
import { Check, ChevronDown, LoaderCircle, Sparkle } from "lucide-react";

import { useOwner } from "@/components/auth/owner-provider";
import { modelName } from "@/components/app/model-picker";
import { BrainMark } from "@/components/brains/brain-mark";
import { BrainRow } from "@/components/brains/brain-row";
import { hasMark } from "@/components/integrations/integration-mark";
import { Group, LANDING, SettingsSection } from "@/components/page/page";
import { useMe, useUpdateMe } from "@/components/personalization/use-me";
import { ChoicePills } from "@/components/ui/choice-pills";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CoreApiError } from "@/lib/core";
import { useBrains, useSetPreferredBrain } from "@/lib/data/brains";
import { cn } from "@/lib/utils";

import { Refusal, Setting, SettingsGroup, useJumpTarget } from "./settings-layout";

/**
 * Your AI: the AI Auni thinks with on the owner's own login, a row each, its logo and its name
 * (its login one hover away), and under one AI the one thing the owner sets here: the model new
 * takes start on, a row that says so, its menu at its end. Then any other AI the owner can make
 * ready from here as first run does, and, with more than one, which Auni asks first.
 *
 *   [ (logo) Claude Code                ]
 *   [ Model for new takes        Opus v ]   the model by the one name the composer says
 */
export function AiPane() {
  const me = useMe();
  const brains = useBrains();
  const preferred = useSetPreferredBrain();
  const rows = brains.data?.rows ?? [];
  const machine = brains.data?.machine ?? me.reach.machine;
  // Ready now, with nothing under way: a row each. The rest each want a step.
  const ready = rows.flatMap((item) =>
    !item.task && item.row.state === "ready" ? [{ ...item, row: item.row }] : [],
  );
  const rest = rows.filter((item) => item.task || item.row.state !== "ready");
  // The model is set where one AI thinks and offers a choice of them.
  const [only] = ready.length === 1 ? ready : [];
  const picks = only !== undefined && only.row.models.length > 1;
  const { ref } = useJumpTarget<HTMLElement>("setting-brains");

  return (
    <>
      {brains.data?.blocked ? <Refusal>{brains.data.blocked}</Refusal> : null}
      {brains.isPending && rows.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-10 text-caption text-ink-2">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          Looking for Claude and Codex on {machine}
        </div>
      ) : (
        <SettingsSection
          ref={ref}
          id="setting-brains"
          tabIndex={-1}
          aria-label="Your AI"
          className="gap-3 outline-none"
        >
          {ready.length > 0 ? (
            <Group>
              {ready.map(({ row }) => (
                <Setting
                  key={row.id}
                  inline
                  lead={<AiLead id={row.id} />}
                  label={row.name}
                  tip={login(row)}
                />
              ))}
              {only && picks ? <ModelRow brain={only.row} /> : null}
            </Group>
          ) : null}
          {rest.length > 0 ? (
            // Each other AI, as the row that makes it ready.
            <ul className="overflow-hidden rounded-stage wash-surface [&>li]:px-4 [&>li]:py-2 [&>li]:not-first:border-t [&>li]:not-first:border-hairline">
              {rest.map((item) => (
                <BrainRow key={item.row.id} item={item} machine={machine} />
              ))}
            </ul>
          ) : null}
        </SettingsSection>
      )}
      {rows.length > 1 ? (
        <SettingsGroup>
          <Setting
            id="setting-first-brain"
            label="Goes first"
            tip="If it reaches its usage limit, Auni carries on with the other"
          >
            <ChoicePills
              label="Which AI goes first"
              value={me.preferredBrain ?? ""}
              disabled={preferred.isPending}
              options={[
                { value: "", name: "Either" },
                ...rows.map(({ row }) => ({ value: row.id, name: row.name })),
              ]}
              onChange={(picked) => preferred.mutate(picked || null)}
            />
            {preferred.isError ? (
              <div className="w-full">
                <Refusal>
                  {preferred.error instanceof CoreApiError && preferred.error.detail
                    ? preferred.error.detail
                    : "Couldn't save that. Try again."}
                </Refusal>
              </div>
            ) : null}
          </Setting>
        </SettingsGroup>
      ) : null}
    </>
  );
}

/**
 * An AI's mark at a row's start: its provider's logo, or, for one with none (the demo's), the
 * AI's line glyph as Settings' list draws it, at a row glyph's size and stroke.
 */
function AiLead({ id }: { readonly id: string }) {
  if (hasMark(id)) return <BrainMark id={id} size={24} />;
  return (
    <span className="grid size-6 place-items-center text-ink-2">
      <Sparkle aria-hidden className="size-5" strokeWidth={1.75} />
    </span>
  );
}

/** Whose login an AI thinks on. */
function login(row: { readonly signedInAs?: string | undefined; readonly login: string }) {
  return `On ${row.signedInAs ?? row.login}. Auni never reads or keeps your login.`;
}

/**
 * The model new takes start on, where the AI offers more than one: a row that names what it
 * sets, its value at its end as every row's is, the whole row opening the menu. A search for the
 * model lands here.
 */
function ModelRow({ brain }: { readonly brain: Extract<BrainRowWire, { state: "ready" }> }) {
  const { ref, lit } = useJumpTarget<HTMLDivElement>("setting-model");
  return (
    <div
      ref={ref}
      id="setting-model"
      tabIndex={-1}
      data-landing={lit || undefined}
      className={cn("scroll-my-24 outline-none", LANDING)}
    >
      <Model brain={brain} />
    </div>
  );
}

/**
 * The model a new take starts on, from the ones the AI offers: the owner's default, which a
 * chat's own picker can change for that chat. Unset, the AI's own default.
 */
function Model({ brain: row }: { readonly brain: Extract<BrainRowWire, { state: "ready" }> }) {
  const brain = row.id;
  const models = row.models;
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const chosen = me.defaultModelSelection?.brain === brain ? me.defaultModelSelection.model : null;
  const current =
    models.find(({ id }) => id === chosen) ??
    models.find(({ isDefault }) => isDefault) ??
    models[0]!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={update.isPending}
        className="flex min-h-13 w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover disabled:opacity-40"
      >
        <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
          Model for new takes
          <span className="sr-only">. A chat&apos;s own picker changes it for that chat</span>
        </span>
        <span className="flex flex-none items-center gap-2 text-body text-ink-2 sm:text-ui">
          {modelName(row, current)}
          <ChevronDown aria-hidden className="size-4 text-ink-3" />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {models.map((model) => (
          <DropdownMenuItem
            key={model.id}
            onSelect={() =>
              update.mutate(
                { default_model_selection: { brain, model: model.id } },
                { onSuccess: setOwner },
              )
            }
          >
            <span className="flex-1">{modelName(row, model)}</span>
            {model.id === current.id ? <Check aria-hidden className="size-4" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
