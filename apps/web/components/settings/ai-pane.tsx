"use client";

import type { BrainModelWire, BrainRowWire } from "@auni/shared";
import { Check, ChevronDown, LoaderCircle, Sparkles } from "lucide-react";

import { useOwner } from "@/components/auth/owner-provider";
import { AppMark } from "@/components/apps/app-mark";
import { BrainRow } from "@/components/brains/brain-row";
import { hasMark } from "@/components/integrations/integration-mark";
import { Group, LANDING, SettingsSection, Tip } from "@/components/page/page";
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

import { Refusal, Setting, SettingsGroup, SETTINGS_BUTTON, useJumpTarget } from "./settings-layout";

/**
 * Your AI: the AI Auni thinks with on the owner's own login. One ready is the pane's hero, its
 * logo over its name, with the one thing the owner sets here under them: the model new takes
 * start on, as a pill that opens a menu (so the AI and its model read as one thing, top to
 * bottom); its login is one hover away on its name. Several ready are a row each. Then any other
 * AI the owner can make ready from here as first run does, and, with more than one, which Auni
 * asks first.
 *
 *            (logo)
 *         Claude Code
 *       ( Claude Opus v )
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
          {only ? (
            <BrainHero row={only.row} picks={picks} />          ) : ready.length > 0 ? (
            <Group>
              {ready.map(({ row }) => (
                <Setting
                  key={row.id}
                  inline
                  lead={<BrainMark id={row.id} size={24} />}
                  label={row.name}
                  tip={login(row, false)}
                />
              ))}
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
 * The one AI Auni thinks with, as the pane's hero: its mark, its name (its login one hover
 * away), and the model new takes start on, where it offers more than one. A search for the model
 * lands here.
 */
function BrainHero({
  row,
  picks,
}: {
  readonly row: Extract<BrainRowWire, { state: "ready" }>;
  readonly picks: boolean;
}) {
  const { ref, lit } = useJumpTarget<HTMLDivElement>("setting-model");
  return (
    <div
      ref={ref}
      id="setting-model"
      tabIndex={-1}
      data-landing={lit || undefined}
      className={cn(
        "flex scroll-my-24 flex-col items-center gap-3 rounded-stage pt-2 pb-1 text-center outline-none",
        LANDING,
      )}
    >
      <BrainMark id={row.id} size={48} />
      <Tip tip={login(row, picks)}>
        <h3 className="max-w-full text-title text-balance text-ink">
          {row.name}
          <span className="sr-only">. {login(row, picks)}</span>
        </h3>
      </Tip>
      {picks ? <Model brain={row.id} models={row.models} /> : null}
    </div>
  );
}

/** Whose login an AI thinks on, and, where it offers models, what the pill under it sets. */
function login(
  row: { readonly signedInAs?: string | undefined; readonly login: string },
  picks: boolean,
) {
  return `On ${row.signedInAs ?? row.login}. Auni never reads or keeps your login.${picks ? " New takes start on the model you pick here; a chat's own picker changes it there." : ""}`;
}

/**
 * An AI's mark: its own logo, or, for one with none (the demo's), the AI glyph on a quiet tile of
 * the logo's shape.
 */
function BrainMark({ id, size }: { readonly id: string; readonly size: 24 | 48 }) {
  if (hasMark(id)) return <AppMark id={id} size={size} />;
  return size === 24 ? (
    <span aria-hidden className="grid size-6 place-items-center text-ink-2 [&>svg]:size-5">
      <Sparkles strokeWidth={1.75} />
    </span>
  ) : (
    <span
      aria-hidden
      className="grid size-12 place-items-center rounded-field bg-wash text-ink ring-1 ring-mark-line ring-inset"
    >
      <Sparkles className="size-6" strokeWidth={1.5} />
    </span>
  );
}

/**
 * The model a new take starts on, from the ones the AI offers: the owner's default, which a
 * chat's own picker can change for that chat. Unset, the AI's own default.
 */
function Model({
  brain,
  models,
}: {
  readonly brain: string;
  readonly models: readonly BrainModelWire[];
}) {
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
        aria-label={`Model for new takes: ${current.name}`}
        className={SETTINGS_BUTTON}
      >
        {current.name}
        <ChevronDown aria-hidden className="text-ink-2" />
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
            <span className="flex-1">{model.name}</span>
            {model.id === current.id ? <Check aria-hidden className="size-4" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
