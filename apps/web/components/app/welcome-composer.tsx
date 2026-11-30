"use client";

import type { ModelSelectionWire } from "@auni/shared";
import { useLayoutEffect, useState } from "react";

import { ASK_FIRST, type Spending } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { ModelPicker } from "@/components/app/model-picker";
import { storedDraft } from "@/components/app/composer-drafts";
import { keptStartSpending } from "@/components/app/start-ids";
import { StartStrip } from "@/components/app/start-strip";
import { useStartConversation } from "@/components/app/use-start-conversation";
import type { MascotReadingTarget } from "@/components/brand/interactive-mascot";
import { useMe, useUpdateMe } from "@/components/personalization/use-me";

/** A take as an owner would say one: what the box is for, said by example. */
export const NEW_TAKE_PLACEHOLDER = "AI power demand keeps climbing";

/**
 * A new take's box: the words, the AI that will answer them, and under it the row that says where
 * Auni runs, the cash it can use and what it may spend on its own. All of it goes with the first
 * message, which starts the take's chat.
 */
export function WelcomeComposer({
  firstRun = false,
  onCaretActivity,
}: {
  readonly firstRun?: boolean;
  readonly onCaretActivity?: (target: MascotReadingTarget) => void;
}) {
  const me = useMe();
  const updateMe = useUpdateMe();
  const { busy, error, start } = useStartConversation();
  const [modelSelection, setModelSelection] = useState<ModelSelectionWire | null>(
    () => me.defaultModelSelection ?? null,
  );
  // Every new take starts on Ask first: Auto is chosen for this take, in this box, each time.
  const [spending, setSpending] = useState<Spending>(ASK_FIRST);
  // Words given back by a start that was never answered come back with what they were sent
  // with: sent again, they open the chat that start may have made, so the box shows it. Like the
  // draft (composer-drafts.ts), it is read from this tab's storage once on mount, after SSR, and
  // before the box's own effects adopt the draft and clear what is kept of it.
  useLayoutEffect(() => {
    const kept = keptStartSpending(storedDraft("new"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see above
    if (kept) setSpending(kept);
  }, []);

  const handleModelChange = (next: ModelSelectionWire) => {
    setModelSelection(next);
    // Picking a model on a new take also remembers it as the default for the next.
    updateMe.mutate({ default_model_selection: next });
  };

  return (
    <div className="w-full" data-slot="welcome-composer">
      <Composer
        busy={busy}
        draftKey="new"
        autoFocus
        label="Your take"
        onCaretActivity={onCaretActivity}
        controls={
          <ModelPicker
            shortcut
            value={modelSelection}
            onChange={handleModelChange}
            disabled={busy}
          />
        }
        below={
          <StartStrip
            firstRun={firstRun}
            spending={spending}
            onSpendingChange={setSpending}
            disabled={busy}
          />
        }
        onSubmit={(message) => start(message, undefined, { modelSelection, spending })}
        placeholder={NEW_TAKE_PLACEHOLDER}
        sendLabel="Start this take"
      />
      {error ? (
        <p role="alert" className="px-3 pt-3 text-caption text-negative">
          {error}
        </p>
      ) : null}
    </div>
  );
}
