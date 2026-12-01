"use client";

import type { ModelSelectionWire } from "@auni/shared";
import { useLayoutEffect, useState } from "react";

import { ASK_FIRST, AutonomyPicker, type Spending } from "@/components/app/autonomy-picker";
import { Composer } from "@/components/app/composer";
import { ModelPicker } from "@/components/app/model-picker";
import { storedDraft } from "@/components/app/composer-drafts";
import { keptStartSpending } from "@/components/app/start-ids";
import { useStartConversation } from "@/components/app/use-start-conversation";
import type { AuniLookTarget } from "@/components/brand/auni";
import { useMe, useUpdateMe } from "@/components/personalization/use-me";

/** The start of a take, as the owner would say one: the question above it asks for the rest. */
export const NEW_TAKE_PLACEHOLDER = "I think…";

/**
 * A new take's box, the same one-line box a chat has and first run's: the words and Send at rest,
 * and, once the owner is in it, what the take may spend on its own and the AI that will answer
 * them beside Send (`data-reveal`, composer.css), Auto always once chosen. Both go with the first
 * message, which starts the take's chat. Their sheets hang from the box's end, under it where
 * there's room (a computer's middle) and over it at a phone's foot.
 */
export function WelcomeComposer({
  onCaretActivity,
}: {
  readonly onCaretActivity?: (target: AuniLookTarget) => void;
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
          <>
            <span data-reveal="" className="items-center">
              <AutonomyPicker
                shortcut
                box="under"
                disabled={busy}
                actMode={spending.actMode}
                budgetUsd={spending.budgetUsd}
                onChange={(next) =>
                  setSpending({
                    actMode: next.actMode,
                    budgetUsd: next.budgetUsd ?? spending.budgetUsd,
                  })
                }
              />
            </span>
            <span data-reveal="" className="items-center">
              <ModelPicker
                shortcut
                box="under"
                value={modelSelection}
                onChange={handleModelChange}
                disabled={busy}
              />
            </span>
          </>
        }
        onSubmit={(message) => start(message, undefined, { modelSelection, spending })}
        placeholder={NEW_TAKE_PLACEHOLDER}
        sendLabel="Start this take"
      />
      {error ? (
        // On the hero's one axis: centred under the box.
        <p role="alert" className="px-3 pt-3 text-center text-caption text-balance text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
