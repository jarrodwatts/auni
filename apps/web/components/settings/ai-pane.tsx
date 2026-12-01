"use client";

import type { BrainModelWire } from "@auni/shared";
import { Check, ChevronsUpDown, LoaderCircle, Sparkles } from "lucide-react";

import { useOwner } from "@/components/auth/owner-provider";
import { AppMark } from "@/components/apps/app-mark";
import { BrainRow } from "@/components/brains/brain-row";
import { hasMark } from "@/components/integrations/integration-mark";
import { SettingsSection, Tip } from "@/components/page/page";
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

import { Refusal, Setting, SettingsGroup, SETTINGS_BUTTON, useJumpTarget } from "./settings-layout";

/**
 * Your AI: the AI Auni thinks with on the owner's own login, as its mark and name, ticked while
 * it's ready; under it the one thing the owner sets here, the model new takes start on. Then any
 * other AI the owner can make ready from here as first run does, and, with more than one, which
 * Auni asks first.
 *
 *              ( (C)✓ )
 *            Claude Code
 *   [ Model              Claude Opus ⇅ ]
 */
export function AiPane() {
  const me = useMe();
  const brains = useBrains();
  const preferred = useSetPreferredBrain();
  const rows = brains.data?.rows ?? [];
  const machine = brains.data?.machine ?? me.reach.machine;
  const { ref } = useJumpTarget<HTMLElement>("setting-brains");
  // Ready now, with nothing under way: what the top shows. The rest each want a step.
  const ready = rows.flatMap((item) =>
    !item.task && item.row.state === "ready" ? [{ ...item, row: item.row }] : [],
  );
  const rest = rows.filter((item) => item.task || item.row.state !== "ready");
  const thinking = ready.map(({ row }) => row.name).join(" and ");
  const login = ready.map(({ row }) => row.signedInAs ?? row.login).join(", ");
  const says =
    ready.length > 0
      ? `Auni thinks with ${thinking}, on ${login}. Auni never reads or keeps your login.`
      : `Auni needs Claude or ChatGPT, on your own login on ${machine}.`;
  // The model is set where one AI thinks and offers a choice of them.
  const [only] = ready.length === 1 ? ready : [];

  return (
    <>
      {brains.data?.blocked ? <Refusal>{brains.data.blocked}</Refusal> : null}
      <SettingsSection
        ref={ref}
        id="setting-brains"
        tabIndex={-1}
        aria-label="Your AI"
        className="gap-6 outline-none"
      >
        {brains.isPending && rows.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-10 text-caption text-ink-2">
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            Looking for Claude and Codex on {machine}
          </div>
        ) : (
          <Thinker ready={ready.map(({ row }) => row)} says={says} />
        )}
        {only && only.row.models.length > 1 ? (
          <SettingsGroup label="Model">
            <Model brain={only.row.id} models={only.row.models} />
          </SettingsGroup>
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
 * The AI Auni thinks with, in the middle at the pane's top: its mark (its logo, or the AI's own
 * glyph where it has none), ticked while it's ready, and its name; with none ready, the empty
 * place one goes. Its login is one hover away.
 */
function Thinker({
  ready,
  says,
}: {
  readonly ready: readonly { readonly id: string; readonly name: string }[];
  readonly says: string;
}) {
  const [first] = ready;
  return (
    <Tip tip={says}>
      <figure className="flex flex-col items-center gap-3 pt-2 pb-1 text-center">
        <span className="relative flex">
          {first && hasMark(first.id) ? (
            <span className="flex -space-x-3">
              {ready.map((brain) =>
                hasMark(brain.id) ? <AppMark key={brain.id} id={brain.id} size={56} /> : null,
              )}
            </span>
          ) : (
            <span
              aria-hidden
              className={
                first
                  ? "grid size-14 place-items-center rounded-full bg-wash text-ink [&>svg]:size-6"
                  : "grid size-14 place-items-center rounded-full bg-wash/60 text-ink-3 [&>svg]:size-6"
              }
            >
              <Sparkles strokeWidth={1.75} />
            </span>
          )}
          {first ? (
            // Ready: a tick on its mark, in ink, where words would say so.
            <span
              aria-hidden
              className="absolute -end-1 -bottom-1 grid size-5 place-items-center rounded-full bg-ink text-paper ring-2 ring-sheet"
            >
              <Check className="size-3" strokeWidth={3} />
            </span>
          ) : null}
        </span>
        <figcaption className="flex flex-col items-center">
          <span className="text-body font-medium text-ink sm:text-ui">
            {first ? ready.map(({ name }) => name).join(" and ") : "No AI yet"}
          </span>
          {first ? null : <span className="text-body text-ink-2 sm:text-ui">Not set up</span>}
          <span className="sr-only">
            {first ? ", ready" : ""}. {says}
          </span>
        </figcaption>
      </figure>
    </Tip>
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
    <Setting
      id="setting-model"
      inline
      label="Model"
      tip="New takes start on it; a chat's own picker can change it there"
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={update.isPending}
          aria-label={`Model: ${current.name}`}
          className={SETTINGS_BUTTON}
        >
          {current.name}
          <ChevronsUpDown aria-hidden className="text-ink-2" />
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
    </Setting>
  );
}
