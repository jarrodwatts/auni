"use client";

import { ArrowUpRight, Check, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useId, useState, type ReactNode, type Ref } from "react";

import { useAuniReporter } from "@/components/brand/director";
import { Tip } from "@/components/page/page";
import { CoreApiError } from "@/lib/core";
import { cn } from "@/lib/utils";

/**
 * One input for a secret the owner types or pastes (a wallet key, an app's API key). It is never
 * part of a form a browser could submit to the address bar, never saved as a draft or offered to
 * autofill or a password manager, and hidden until the owner asks to see it. Whoever holds its
 * value keeps it in component state alone and sends it only to core's `/private/:id`.
 *
 * Halo's secret field: a wash field, 56px on a phone and 48 at sm, radius 16, with the service's
 * logo at its start (`mark`), and at its end a tick once what's pasted has the service's shape
 * (`format`, checked here and nowhere else, or `checked` by whoever read it) and, once something
 * is typed, the eye that shows it, 44px to tap. Hidden, what's typed shows as a block for every
 * four characters, as a key shows in groups of four, never a row of dots. A field whose secret
 * is pasted, not typed, offers Paste in the eye's place until it holds one (`paste`). A field
 * that is a form of its own ends, once something is in it, on its own button after the eye
 * (`action`: a key card's Save, where Paste was). No paragraph under it: where it goes is one
 * tap away on `SecretNote`. While focus is in it, Auni (in whatever place the field is in) turns
 * its head away: it never watches a secret go in.
 *
 *   +-------------------------------------------+
 *   | (logo)  Paste your private key   (Paste)  |
 *   | (logo)  ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬ ▬     ✓  👁  |
 *   | (logo)  ▬ ▬ ▬ ▬ ▬ ▬ ▬   ✓  👁  ( Save )  |   with an action
 *   +-------------------------------------------+
 */
export function SecretInput({
  label,
  value,
  onChange,
  onEnter,
  placeholder,
  disabled = false,
  inline = false,
  labelHidden = false,
  mark,
  format,
  checked = false,
  paste = false,
  action,
  inputRef,
  className,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onEnter?: () => void;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  /** One row of a block of several: its label beside it, on the block's own wash. */
  readonly inline?: boolean;
  /** Its label is said just above it already (a card's title), so only a screen reader hears it. */
  readonly labelHidden?: boolean;
  /** The service's logo, at the field's start: whose secret this is, shown, not told. */
  readonly mark?: ReactNode;
  /** The shape the service's secret has: a tick shows once what's typed has it. */
  readonly format?: RegExp;
  /** Whoever holds it read what's typed and it's right (core checked a wallet's keys): a tick. */
  readonly checked?: boolean;
  /** Its secret comes pasted: a Paste button at its end while it's empty. */
  readonly paste?: boolean;
  /** Its own button, at its very end once something is in it: the form it is takes it from there. */
  readonly action?: ReactNode;
  /** For whoever puts the cursor in it. */
  readonly inputRef?: Ref<HTMLInputElement>;
  readonly className?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const report = useAuniReporter();
  const matches = checked || (format !== undefined && format.test(value.trim()));
  const masked = !visible && value.length > 0;
  // What's on the clipboard, read at the owner's tap; where the browser won't say, the field
  // takes their own paste instead. Either way focus ends in the field (Paste goes once it's
  // filled), so leaving it is a blur like any other.
  const pasteIn = () => {
    const field = document.getElementById(id);
    navigator.clipboard
      .readText()
      .then((text) => {
        if (text.trim()) onChange(text.trim());
      })
      .catch(() => undefined)
      .finally(() => field?.focus());
  };
  return (
    <label
      // Its input, Paste or the eye: the secret is in hand until focus leaves all three.
      onFocus={() => report({ kind: "secret" })}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) report(null);
      }}
      className={cn(
        "flex min-w-0 text-left",
        inline ? "h-12 items-center gap-3 pl-4" : "flex-col gap-2",
        className,
      )}
    >
      <span
        className={cn(
          "text-caption font-medium text-ink-2",
          inline && "w-[124px] flex-none truncate text-ink",
          labelHidden && "sr-only",
        )}
      >
        {label}
      </span>
      {/* Its height is its own: in the column a whole field is, `flex-1` would size it to its
          contents (2026-12-02 council: a 36px field that read as a pill). */}
      <span
        className={cn(
          "relative flex min-w-0 items-center gap-3",
          inline ? "flex-1" : "h-14 rounded-field bg-well ps-4 pe-1.5 focus-field sm:h-12",
        )}
      >
        {mark ? (
          <span aria-hidden className="flex flex-none">
            {mark}
          </span>
        ) : null}
        <span className="relative flex h-full min-w-0 flex-1">
          <input
            ref={inputRef}
            id={id}
            type={visible ? "text" : "password"}
            value={value}
            placeholder={placeholder}
            disabled={disabled}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore
            data-lpignore="true"
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onEnter?.();
            }}
            className={cn(
              "h-full w-full min-w-0 bg-transparent font-mono text-body text-ink outline-none placeholder:font-sans placeholder:text-ink-2 disabled:text-ink-2 sm:text-ui",
              inline && "focus-ring-inset",
              // Hidden, the blocks over it are what shows: its own dots and caret are not drawn.
              masked && "text-transparent caret-transparent",
            )}
          />
          {masked ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 flex flex-wrap gap-x-1 overflow-hidden"
            >
              {/* Each block a whole line tall: one that doesn't fit wraps out of sight, so
                  the field ends on a whole block, never half of one. */}
              {Array.from({ length: Math.ceil(value.length / 4) }, (_, block) => (
                <span key={block} className="flex h-full flex-none items-center">
                  <span className="h-1.5 w-3 rounded-full bg-ink-3" />
                </span>
              ))}
            </span>
          ) : null}
        </span>
        {/* A tick on its own, ink, the size of the eye's glyph: a filled disc outweighed the
            eye beside it and read as a second control (2026-12-02 council, round 2). */}
        {matches ? (
          <span className="flex flex-none text-ink">
            <Check aria-hidden className="size-4.5" strokeWidth={2.5} />
            <span className="sr-only">Looks right</span>
          </span>
        ) : null}
        {/* Nothing typed, nothing to show: the eye comes with the first character, into a
            place kept for it so the field never shifts. */}
        {value ? (
          <button
            type="button"
            aria-label={visible ? `Hide ${label}` : `Show ${label}`}
            aria-controls={id}
            onClick={() => setVisible((shown) => !shown)}
            className="grid size-11 flex-none place-items-center rounded-full text-ink-3 transition-colors hover:bg-hover hover:text-ink focus-ring-inset sm:size-10"
          >
            {visible ? (
              <EyeOff aria-hidden className="size-4.5" />
            ) : (
              <Eye aria-hidden className="size-4.5" />
            )}
          </button>
        ) : null}
        {value && action ? (
          action
        ) : value ? null : paste && !disabled ? (
          <button
            type="button"
            onClick={pasteIn}
            className="auni-touch-target relative me-1 flex h-8 flex-none items-center rounded-full bg-paper px-3.5 text-ui font-medium text-ink transition-colors hover:bg-hover focus-ring"
          >
            Paste
          </button>
        ) : (
          <span aria-hidden className="size-11 flex-none sm:size-10" />
        )}
      </span>
    </label>
  );
}

/**
 * What a pasted key looks like: one unbroken run of a key's characters, long enough to be one.
 * An app says no shape of its own for its keys, so this is the shape every key has; a sentence,
 * a half-copied key or a stray word doesn't take the tick.
 */
export const KEY_SHAPE = /^[\w.:+/=-]{16,}$/u;

/**
 * Where to get an app's key, said one way wherever a key is asked for (a chat's card, the app's
 * sheet): "Get a key", "Get keys" for several, a cobalt link out with its arrow.
 */
export function GetKey({
  href,
  many = false,
  className,
}: {
  readonly href: string;
  readonly many?: boolean;
  readonly className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "auni-touch-target relative inline-flex flex-none items-center gap-1 rounded-full text-ui font-medium text-auni hover:underline focus-ring",
        className,
      )}
    >
      {many ? "Get keys" : "Get a key"}
      <ArrowUpRight aria-hidden className="size-3.5" strokeWidth={2.4} />
    </a>
  );
}

/**
 * Where what is typed goes, once, under a secret's field: a lock and "Stays on this computer"
 * (the machine Auni runs on, by name, when the owner reaches it from another), with core's own
 * words for it one tap away.
 */
export function SecretNote({
  says,
  where = "this computer",
  className,
}: {
  readonly says?: string;
  readonly where?: string;
  readonly className?: string;
}) {
  return (
    <Tip tip={says ?? "Saved only on this computer. Your AI never sees it."}>
      <span
        tabIndex={0}
        className={cn(
          "mx-auto flex w-fit items-center gap-1.5 rounded-full text-caption text-ink-2 focus-ring",
          className,
        )}
      >
        <LockKeyhole aria-hidden className="size-3.5 flex-none" />
        Stays on {where}
      </span>
    </Tip>
  );
}

/** Why the values weren't taken, in core's fixed words, which never repeat them. */
export function secretRefusal(error: unknown): string {
  if (error instanceof CoreApiError && error.code === "refused" && error.detail)
    return error.detail;
  return "That didn't reach Auni, so nothing changed. Try again.";
}
