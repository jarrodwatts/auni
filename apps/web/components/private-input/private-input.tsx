"use client";

import { APP_LISTINGS, type PrivateCheckWire, type PrivateFieldWire } from "@auni/shared";
import { LoaderCircle } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { acceptPrivate, askedInputs, checkPrivate } from "@/lib/data/private";
import { cn } from "@/lib/utils";

import { FieldButton } from "./field-button";
import { KEY_SHAPE, SecretInput, SecretNote, secretRefusal } from "./secret-input";

type Stage =
  | { readonly kind: "typing"; readonly error?: string }
  | { readonly kind: "checking" }
  | { readonly kind: "checked"; readonly check: PrivateCheckWire; readonly error?: string }
  | { readonly kind: "accepting"; readonly check: PrivateCheckWire | null };

/** A field's own name without its app's, which a head over it says: "Elfa API key" is "API key". */
function unnamed(label: string, app: string | undefined): string {
  const name = APP_LISTINGS.find(({ id }) => id === app)?.name;
  const rest = name && label.startsWith(`${name} `) ? label.slice(name.length + 1) : label;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The quiet button beside the main one while nothing is checked yet: "Decline", "Cancel". */
interface Secondary {
  readonly label: string;
  readonly busy?: boolean;
  readonly onClick: () => void;
  /**
   * Under the main button, as quiet words, the main one the whole width: as a money sheet's
   * Decline sits under its hold. A lone pasted key's main button is in the field itself (see
   * PrivateInput), so the words sit under the field.
   */
  readonly under?: boolean;
}

/**
 * A field core declared for a secret the owner types, such as wallet keys or an app's key. What's
 * typed lives only in this component's state and goes only to core's `/private/:id`: never into
 * a form a browser could submit to the address bar, never saved as a draft or offered to
 * autofill, and gone once it's taken in or this leaves the screen. A field that `confirms` first
 * has core say what the values would do (the addresses keys sign for), and takes them in only on
 * Confirm; any other is taken in on its one button. A lone key with its way out `under` it (a
 * docked key card) is one field and those words: the field's end is Paste while it's empty and
 * its main button once a key is in, a quiet pill that turns ink when what's pasted has a key's
 * shape, beside the app's logo and a tick.
 *
 *   [ API key                      (Paste) ]        [ (E) ▬ ▬ ▬ ▬ ▬ ▬    ✓ 👁 (Save) ]
 *                 Decline                                      Decline
 */
export function PrivateInput({
  field,
  words,
  secondary,
  named = false,
  headed = false,
  inputRef,
  onDone,
}: {
  readonly field: PrivateFieldWire;
  /** Its buttons, and what its preview is: "Check these keys", "These keys sign for", "Bring them in". */
  readonly words: { readonly check: string; readonly preview: string; readonly confirm: string };
  readonly secondary?: Secondary;
  /** The field's name is shown above it, so a lone input carries no label of its own. */
  readonly named?: boolean;
  /**
   * A head over it already shows whose it is (a docked key's sheet, its logo and ask): the field
   * holds only what is typed and its eye, with no logo and no line under it (a masked field
   * already says it is private), and waits with what it takes, without the app's name the head
   * says: "API key", never a second "Paste".
   */
  readonly headed?: boolean;
  /** The first input, for whoever puts the cursor in it. */
  readonly inputRef?: Ref<HTMLInputElement>;
  readonly onDone: (said: string | null) => void;
}) {
  const inputs = askedInputs(field);
  const blank = () => Object.fromEntries(inputs.map(({ name }) => [name, ""]));
  const [values, setValues] = useState<Record<string, string>>(blank);
  const [stage, setStage] = useState<Stage>({ kind: "typing" });
  const typed = Object.values(values).some((value) => value.trim() !== "");
  const locked = stage.kind !== "typing";

  const accept = async (checked: PrivateCheckWire | null) => {
    setStage({ kind: "accepting", check: checked });
    try {
      const said = await acceptPrivate(field.id, values);
      setValues(blank());
      onDone(said);
    } catch (error) {
      setStage(
        checked
          ? { kind: "checked", check: checked, error: secretRefusal(error) }
          : { kind: "typing", error: secretRefusal(error) },
      );
    }
  };

  const next = async () => {
    if (!typed || locked) return;
    if (!field.confirms) return void accept(null);
    setStage({ kind: "checking" });
    try {
      setStage({ kind: "checked", check: await checkPrivate(field.id, values) });
    } catch (error) {
      setStage({ kind: "typing", error: secretRefusal(error) });
    }
  };

  const checked = stage.kind === "checked" || stage.kind === "accepting" ? stage.check : null;
  // One key taken in as it is, its way out under it: its main button is the field's own end.
  const slotted = secondary?.under === true && !field.confirms && inputs.length === 1;
  const first = (
    <FieldButton
      tone="primary"
      busy={stage.kind === "checking" || (stage.kind === "accepting" && !checked)}
      busyLabel={field.confirms ? words.check : words.confirm}
      disabled={!typed}
      onClick={() => void next()}
      className={secondary ? undefined : "w-full"}
    >
      {field.confirms ? words.check : words.confirm}
    </FieldButton>
  );

  return (
    <div className="flex flex-col gap-3">
      {inputs.map((input, index) => {
        const value = values[input.name] ?? "";
        // An app's key, as Apps takes it: its name inside, Paste at its end, and once what's
        // pasted has a key's shape the app's logo and a tick (a wallet's keys are checked by core).
        const shaped = !field.confirms && KEY_SHAPE.test(value.trim());
        return (
          <SecretInput
            key={input.name}
            label={input.label}
            value={value}
            placeholder={headed ? unnamed(input.label, field.app) : input.placeholder}
            disabled={locked}
            labelHidden={named && inputs.length === 1}
            paste
            {...(field.confirms ? {} : { format: KEY_SHAPE })}
            {...(headed
              ? shaped
                ? { mark: <AppMark id={field.app} size={24} /> }
                : {}
              : { mark: <AppMark id={field.app} size={24} /> })}
            {...(index === 0 && inputRef ? { inputRef } : {})}
            {...(slotted
              ? {
                  action: (
                    <SlotButton
                      ready={shaped}
                      busy={stage.kind === "accepting"}
                      busyLabel={words.confirm}
                      onClick={() => void next()}
                    >
                      {words.confirm}
                    </SlotButton>
                  ),
                }
              : {})}
            onChange={(next) => setValues((before) => ({ ...before, [input.name]: next }))}
            onEnter={() => void next()}
          />
        );
      })}

      {headed ? null : <SecretNote says={field.goes} />}

      {checked ? (
        <div className="rounded-field bg-wash px-4 py-3 text-left text-caption">
          <p className="text-ink-2">{words.preview}</p>
          <p className="mt-1 font-mono text-ui break-all text-ink">{checked.preview}</p>
          {checked.notes.map((note) => (
            <p key={note} className="mt-1 text-caption text-ink-2">
              {note}
            </p>
          ))}
        </div>
      ) : null}

      {"error" in stage && stage.error ? (
        <p role="alert" className="text-left text-caption text-danger">
          {stage.error}
        </p>
      ) : null}

      {checked ? (
        <div className="grid auto-cols-fr grid-flow-col gap-2.5">
          <FieldButton
            tone="quiet"
            disabled={stage.kind === "accepting"}
            onClick={() => setStage({ kind: "typing" })}
          >
            Change
          </FieldButton>
          <FieldButton
            tone="primary"
            busy={stage.kind === "accepting"}
            busyLabel={words.confirm}
            onClick={() => void accept(checked)}
          >
            {words.confirm}
          </FieldButton>
        </div>
      ) : secondary?.under ? (
        <div className="flex flex-col items-center gap-1">
          {slotted ? null : (
            <FieldButton
              tone="primary"
              busy={stage.kind === "checking" || (stage.kind === "accepting" && !checked)}
              busyLabel={field.confirms ? words.check : words.confirm}
              disabled={!typed}
              onClick={() => void next()}
              className="w-full"
            >
              {field.confirms ? words.check : words.confirm}
            </FieldButton>
          )}
          <button
            type="button"
            aria-busy={secondary.busy || undefined}
            disabled={locked || secondary.busy}
            onClick={secondary.onClick}
            className="auni-touch-target h-11 rounded-full px-4 text-body font-medium text-ink-2 transition-colors hover:text-ink focus-ring disabled:opacity-40"
          >
            {secondary.label}
          </button>
        </div>
      ) : secondary ? (
        <div className="grid auto-cols-fr grid-flow-col gap-2.5">
          <FieldButton
            tone="quiet"
            busy={secondary.busy ?? false}
            busyLabel={secondary.label}
            disabled={locked || secondary.busy}
            onClick={secondary.onClick}
          >
            {secondary.label}
          </FieldButton>
          {first}
        </div>
      ) : (
        first
      )}
    </div>
  );
}

/**
 * A field's own main button at its end (where Paste was): a 32px pill of 14/20 500 words, 44px
 * to touch. Quiet (the paper pill Paste is) while what's in the field doesn't look like a key yet,
 * still pressable, since an app's key may have a shape of its own; ink, the one main action, once
 * it does. Busy, it keeps its width and shows a spinner in place of its words.
 */
function SlotButton({
  ready,
  busy,
  busyLabel,
  onClick,
  children,
}: {
  readonly ready: boolean;
  readonly busy: boolean;
  readonly busyLabel: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={onClick}
      className={cn(
        "auni-touch-target relative me-1 flex h-8 flex-none items-center rounded-full px-3.5 text-ui font-medium transition-colors duration-150 ease-standard focus-ring disabled:cursor-default",
        ready || busy ? "bg-ink text-paper hover:bg-ink/88" : "bg-paper text-ink hover:bg-hover",
      )}
    >
      <span className={cn(busy && "invisible")}>{children}</span>
      {busy ? (
        <>
          <LoaderCircle
            aria-hidden
            className="absolute inset-0 m-auto size-4 animate-spin motion-reduce:animate-none"
          />
          <span className="sr-only">{busyLabel}</span>
        </>
      ) : null}
    </button>
  );
}
