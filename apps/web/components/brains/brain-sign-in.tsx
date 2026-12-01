"use client";

import type { SignInView } from "@auni/shared";
import { ArrowUpRight, Check, Copy, LockKeyhole } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Tip } from "@/components/page/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { typeIntoSignIn } from "@/lib/data/brains";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { signInPage } from "./sign-in-page";

/**
 * A CLI's own sign-in, as the two things the owner does with it, one under the other: what goes
 * between its page and the CLI, and the page to open (on any device). Codex shows a code to enter
 * on its page: the code, in a field of its own that copies it at a tap, and the page, whose
 * button copies it too on its way, so pasting it there is all that's left. Claude Code's page
 * gives a code back, which the owner pastes into its prompt here (`PromptReply`). Until the CLI
 * says where its page is, its place holds still. First run draws the same parts on its own
 * stage, the page's button at a phone's foot.
 *
 *     [          AUNI-DEMO          ⧉ ]     the code, copied by a tap, for a page opened elsewhere
 *     (    Open sign-in page  ->      )     the main action, which copies the code on its way
 */
export function BrainSignIn({
  view,
  name,
  machine,
}: {
  readonly view: SignInView | null;
  readonly name: string;
  readonly machine: string;
}) {
  const clipboard = useClipboardCopy();
  if (view === null) return <OpeningSignIn />;
  if (view.kind === "code")
    return (
      <div className="flex flex-col gap-3">
        <SignInCode
          code={view.code}
          copied={clipboard.copiedValue === view.code}
          onCopy={() => clipboard.copy(view.code)}
        />
        <OpenSignInPage url={view.url} onOpen={() => clipboard.copy(view.code)} />
      </div>
    );
  const page = signInPage(view.output);
  return (
    <div className="flex flex-col gap-3">
      {page ? <OpenSignInPage url={page} /> : <OpeningSignIn />}
      <PromptReply view={view} name={name} machine={machine} />
    </div>
  );
}

/** Where the page's button will be, held while the CLI starts: the same pill, not yet ready. */
export function OpeningSignIn() {
  return (
    <span
      aria-busy
      className={buttonVariants({
        variant: "secondary",
        size: "lg",
        className: "pointer-events-none w-full text-ink-2",
      })}
    >
      Opening sign-in
    </span>
  );
}

/**
 * The page to sign in on, as the one ink pill: named for where it goes, the AI itself ("Open
 * Codex", with its mark) where there's no row beside it to say whose (`name`, `mark`), else "Open
 * sign-in page". It opens in a new tab, as its arrow says.
 */
export function OpenSignInPage({
  url,
  name,
  mark,
  onOpen,
}: {
  readonly url: string;
  readonly name?: string;
  readonly mark?: ReactNode;
  readonly onOpen?: () => void;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={onOpen}
      className={buttonVariants({ size: "lg", className: "w-full" })}
    >
      {mark}
      {name ? `Open ${name}` : "Open sign-in page"}
      <ArrowUpRight aria-hidden />
    </a>
  );
}

/**
 * Codex's device code, as a field that is itself the copy: the code in its middle, on the
 * page's one axis, and a tap anywhere on it copies it. A quiet copy glyph at its end says so, and
 * turns into a tick once it has (the page's pill copies it too, on its way). Large enough to read
 * across a room: Geist Mono at the system's 20/28, at the mono's own spacing.
 *
 *   [            AUNI-DEMO          ⧉ ]
 */
export function SignInCode({
  code,
  copied,
  onCopy,
}: {
  readonly code: string;
  readonly copied: boolean;
  readonly onCopy: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onCopy}
      className="relative flex h-14 w-full items-center justify-center rounded-field bg-well px-12 transition-colors duration-150 ease-standard hover:bg-ink/8 focus-ring"
    >
      <span className="sr-only">Copy the code </span>
      <code className="min-w-0 truncate font-mono text-title font-medium tracking-normal text-ink">
        {code}
      </code>
      <span className="absolute inset-y-0 end-4 flex items-center">
        {copied ? (
          <Check aria-hidden className="size-4.5 text-ink" />
        ) : (
          <Copy aria-hidden className="size-4 text-ink-3" />
        )}
      </span>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}

/**
 * A CLI's own sign-in prompt (Claude Code's): the code its page gives back, pasted here. What is
 * pasted lives in this component alone, goes only to core's private field for this sign-in, and
 * on to the CLI's prompt; the CLI prints no echo of it, so it shows nowhere. What the CLI printed
 * is there to read, folded, for when it says something else.
 */
export function PromptReply({
  view,
  name,
  machine,
}: {
  readonly view: Extract<SignInView, { kind: "terminal" }>;
  readonly name: string;
  readonly machine: string;
}) {
  const [line, setLine] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = () => {
    if (!line.trim() || sending) return;
    setSending(true);
    setError(null);
    typeIntoSignIn(view.field, line)
      .then(() => setLine(""))
      .catch(() => setError(`Couldn't send the code to ${name}. Try again.`))
      .finally(() => setSending(false));
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex h-14 items-center gap-3 rounded-field bg-well ps-4 pe-1.5 focus-field sm:h-12"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Tip tip={`Only ${name} on ${machine} sees it`}>
          <span tabIndex={0} className="grid flex-none place-items-center rounded-full focus-ring">
            <LockKeyhole aria-hidden className="size-4 text-ink-2" />
            <span className="sr-only">Private</span>
          </span>
        </Tip>
        <input
          type="password"
          value={line}
          aria-label={`Code from ${name} sign-in`}
          placeholder="Paste the code"
          disabled={sending}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          onChange={(event) => setLine(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent font-mono text-body text-ink outline-none placeholder:font-sans placeholder:text-ink-2 sm:text-ui"
        />
        <Button type="submit" size="sm" disabled={!line.trim() || sending}>
          Send
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-center text-ui text-danger">
          {error}
        </p>
      ) : null}
      <details className="group text-center text-caption text-ink-2">
        <summary className="mx-auto w-fit cursor-pointer list-none rounded-full px-2 py-1 hover:text-ink focus-ring [&::-webkit-details-marker]:hidden">
          What {name} printed
        </summary>
        {/* A few lines of it, fading at the foot and scrolling for the rest, so a long link it
            printed never pushes the sign-in out of view. */}
        <pre className="mt-2 max-h-[84px] overflow-y-auto rounded-field bg-wash px-3 pt-2.5 pb-4 text-left font-mono text-caption whitespace-pre-wrap wrap-anywhere text-ink [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
          <span className="text-ink-3">$ {view.command}</span>
          {"\n"}
          {view.output}
        </pre>
      </details>
    </div>
  );
}
