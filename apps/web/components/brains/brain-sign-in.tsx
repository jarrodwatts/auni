"use client";

import type { SignInView } from "@auni/shared";
import { ArrowUpRight, Check, Copy, LockKeyhole } from "lucide-react";
import { useState } from "react";

import { Tip } from "@/components/page/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { typeIntoSignIn } from "@/lib/data/brains";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { signInPage } from "./sign-in-page";

/**
 * A CLI's own sign-in, as the two things the owner does with it, one under the other: a page to
 * open (on any device), and what goes between it and the CLI. Codex shows a code to enter on its
 * page: the code, big enough to read across a room, and the page, whose button copies the code
 * on its way so pasting it there is all that's left. Claude Code's
 * page gives a code back, which the owner pastes into its prompt here (`PromptSignIn`). Until the
 * CLI says where its page is, its place holds still.
 *
 *     +---------------------------+
 *     |      AUNI-DEMO  [c]       |      the code, copied by a tap, for a page opened elsewhere
 *     +---------------------------+
 *     (    Open example.com  ->    )     the main action, which copies the code on its way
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
  if (view === null) return <Opening />;
  return view.kind === "code" ? (
    <CodeSignIn view={view} />
  ) : (
    <PromptSignIn view={view} name={name} machine={machine} />
  );
}

/** Where the page's button will be, held while the CLI starts: the same pill, not yet ready. */
function Opening() {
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

/** A page's host, as a person checks where a button takes them: "auth.openai.com". */
function host(url: string): string {
  return new URL(url).host;
}

/**
 * Codex's device sign-in: the code to enter, and its page. Open copies the code as it goes, so
 * pasting it there is all that's left; a tap on the code copies it again, for a page opened on
 * another device.
 */
function CodeSignIn({ view }: { readonly view: Extract<SignInView, { kind: "code" }> }) {
  const clipboard = useClipboardCopy();
  const copied = clipboard.copiedValue === view.code;
  return (
    <div className="flex flex-col gap-3">
      {/* The code and its copy, one centred group: a tap anywhere on the stage copies it. */}
      <button
        type="button"
        onClick={() => clipboard.copy(view.code)}
        className="flex h-18 items-center justify-center gap-3 rounded-field bg-well px-4 transition-colors duration-150 ease-standard hover:bg-ink/8 focus-ring"
      >
        <span className="sr-only">Code to enter: </span>
        <code className="font-mono text-title font-medium tracking-[0.08em] text-ink">
          {view.code}
        </code>
        {copied ? (
          <Check aria-hidden className="size-4 text-ink" />
        ) : (
          <Copy aria-hidden className="size-4 text-ink-3" />
        )}
        <span className="sr-only">{copied ? "Copied" : "Copy"}</span>
      </button>
      <a
        href={view.url}
        target="_blank"
        rel="noreferrer"
        onClick={() => clipboard.copy(view.code)}
        className={buttonVariants({ size: "lg", className: "w-full" })}
      >
        Open {host(view.url)}
        <ArrowUpRight aria-hidden />
      </a>
    </div>
  );
}

/**
 * A CLI's own sign-in prompt (Claude Code's): open the page it printed, then paste the code that
 * page gives back. What is pasted lives in this component alone, goes only to core's private
 * field for this sign-in, and on to the CLI's prompt; the CLI prints no echo of it, so it shows
 * nowhere. What the CLI printed is there to read, folded, for when it says something else.
 */
function PromptSignIn({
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
  const page = signInPage(view.output);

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
      {page ? (
        <a
          href={page}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ size: "lg", className: "w-full" })}
        >
          Open {host(page)}
          <ArrowUpRight aria-hidden />
        </a>
      ) : (
        <Opening />
      )}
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
