"use client";

import { LoaderCircle, Sparkles } from "lucide-react";

import { AppMark } from "@/components/apps/app-mark";
import { BrainRow } from "@/components/brains/brain-row";
import { hasMark } from "@/components/integrations/integration-mark";
import { SettingsSection, Tip } from "@/components/page/page";
import { useMe } from "@/components/personalization/use-me";
import { ChoicePills } from "@/components/ui/choice-pills";
import { CoreApiError } from "@/lib/core";
import { useBrains, useSetPreferredBrain } from "@/lib/data/brains";

import { Refusal, SceneDisc, Setting, SettingsGroup, useJumpTarget } from "./settings-layout";

/**
 * Your AI: the AI Auni thinks with on the owner's own login, ready; then any other the owner can
 * make ready from here as first run does, and, with more than one, which Auni asks first.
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
 * The AI Auni thinks with, in the middle at the pane's top: its logo where it has one, its name,
 * and Ready; with none ready, the empty place one goes, and Not set up. Its login is one hover
 * away.
 */
function Thinker({
  ready,
  says,
}: {
  readonly ready: readonly { readonly id: string; readonly name: string }[];
  readonly says: string;
}) {
  return (
    <Tip tip={says}>
      <figure className="-mt-2 flex flex-col items-center pb-2 text-center">
        {/* A logo only where the AI has one of its own: a stand-in mark would name nothing. */}
        {ready.some(({ id }) => hasMark(id)) ? (
          <span className="mb-3 flex -space-x-2">
            {ready.map((brain) =>
              hasMark(brain.id) ? (
                <AppMark key={brain.id} id={brain.id} name={brain.name} size={56} />
              ) : null,
            )}
          </span>
        ) : ready.length === 0 ? (
          <span className="mb-3">
            <SceneDisc on={false}>
              <Sparkles aria-hidden strokeWidth={1.75} />
            </SceneDisc>
          </span>
        ) : null}
        <figcaption className="flex flex-col items-center">
          <span className="text-title text-ink">
            {ready.length > 0 ? ready.map(({ name }) => name).join(" and ") : "No AI yet"}
          </span>
          <span className="text-body text-ink-2 sm:text-ui">
            {ready.length > 0 ? "Ready" : "Not set up"}
          </span>
          <span className="sr-only">. {says}</span>
        </figcaption>
      </figure>
    </Tip>
  );
}
