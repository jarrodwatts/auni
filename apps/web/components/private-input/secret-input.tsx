"use client";

import { Check, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useId, useState, type ReactNode, type Ref } from "react";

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
 * (`format`, checked here and nowhere else, or `checked` by whoever read it) and the eye that
 * shows it, 44px to tap. No paragraph under it: where it goes is one tap away, on `SecretNote`
 * under it or, given `lock`, on a lock inside it.
 *
 *   +-------------------------------------------+
 *   | (logo)  ••••••••••••••••••       🔒 ✓  👁  |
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
  lock,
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
  /** Where what's typed goes, in core's words: a lock inside the field says it on a tap. */
  readonly lock?: string;
  /** For whoever puts the cursor in it. */
  readonly inputRef?: Ref<HTMLInputElement>;
  readonly className?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const matches = checked || (format !== undefined && format.test(value.trim()));
  return (
    <label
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
            "h-full min-w-0 flex-1 bg-transparent font-mono text-body text-ink outline-none placeholder:font-sans placeholder:text-ink-2 disabled:text-ink-2 sm:text-ui",
            inline && "focus-ring-inset",
          )}
        />
        {lock ? <FieldLock says={lock} /> : null}
        {matches ? (
          <span className="grid size-5 flex-none place-items-center rounded-full bg-ink text-paper">
            <Check aria-hidden className="size-3" strokeWidth={3} />
            <span className="sr-only">Looks right</span>
          </span>
        ) : null}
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
      </span>
    </label>
  );
}

/** Where a secret goes, when core hasn't said it in words of its own. */
export const STAYS = "Saved only on this computer. Your AI never sees it.";

/** The lock inside a secret's field: "Stays on this computer", with core's words one tap away. */
function FieldLock({ says }: { readonly says: string }) {
  return (
    <Tip tip={says}>
      <span
        tabIndex={0}
        aria-label="Stays on this computer"
        className="auni-touch-target relative grid size-6 flex-none place-items-center rounded-full text-ink-3 transition-colors hover:text-ink focus-ring"
      >
        <LockKeyhole aria-hidden className="size-4" />
      </span>
    </Tip>
  );
}

/**
 * Where what is typed goes, once, under a secret's field: a lock and "Stays on this computer",
 * with core's own words for it one tap away.
 */
export function SecretNote({ says }: { readonly says?: string }) {
  return (
    <Tip tip={says ?? STAYS}>
      <span
        tabIndex={0}
        className="mx-auto flex w-fit items-center gap-1.5 rounded-full text-caption text-ink-2 focus-ring"
      >
        <LockKeyhole aria-hidden className="size-3.5 flex-none" />
        Stays on this computer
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
